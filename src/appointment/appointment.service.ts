import { HttpException, Injectable, BadRequestException, NotFoundException, ConflictException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not, FindOptionsWhere } from 'typeorm';
import { Appointment } from './appointment.entity.js';
import { Doctor } from '../doctor/doctor.entity.js';
import { User } from '../users/user.entity.js';
import { Schedule } from '../schedule/schedule.entity.js';
import { AdminUser } from '../admin_user/admin_user.entity.js';

@Injectable()
export class AppointmentService {
  constructor(
    @InjectRepository(Appointment) public repo: Repository<Appointment>,
    @InjectRepository(Doctor) private doctorRepo: Repository<Doctor>,
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(Schedule) private scheduleRepo: Repository<Schedule>,
    @InjectRepository(AdminUser) private adminUserRepo: Repository<AdminUser>,
  ) {}

  async create(data: any) {
    try {
      const doctor_id = Number(data?.doctor_id);
      const client_id = Number(data?.client_id);
      const admin_user_id = Number(data?.admin_user_id);
      const visitDate = new Date(data?.visit_at);
      if (!Number.isInteger(doctor_id) || doctor_id < 1 || !Number.isInteger(client_id) || client_id < 1 ||
        !Number.isInteger(admin_user_id) || admin_user_id < 1 || !data?.visit_at || Number.isNaN(visitDate.getTime())) {
        throw new BadRequestException('Необходимо указать корректные doctor_id, client_id, admin_user_id и visit_at');
      }
      const status = data.status ?? 'booked';
      if (!['booked', 'completed', 'cancelled'].includes(status)) throw new BadRequestException('Недопустимый статус записи');

      const [doctor, patient, manager] = await Promise.all([
        this.doctorRepo.findOneBy({ id: doctor_id }),
        this.userRepo.findOneBy({ id: client_id }),
        this.adminUserRepo.findOneBy({ id: admin_user_id }),
      ]);
      if (!doctor) throw new NotFoundException('Врач не найден');
      if (!patient) throw new NotFoundException('Пациент не найден');
      if (!manager) throw new NotFoundException('Менеджер не найден');

      const schedule = await this.scheduleRepo.findOne({ where: { doctor_id, work_schedule: visitDate } });
      if (!schedule) throw new BadRequestException('Выбранное время отсутствует в графике врача');

      const doctorBusy = await this.repo.findOne({ where: { doctor_id, visit_at: visitDate, status: Not('cancelled') } });
      if (doctorBusy) throw new ConflictException('Врач уже занят в выбранное время');
      const patientBusy = await this.repo.findOne({ where: { client_id, visit_at: visitDate, status: Not('cancelled') } });
      if (patientBusy) throw new ConflictException('У пациента уже есть запись на это время');

      const doctorsInCabinet = await this.doctorRepo.findBy({ cabinet: doctor.cabinet });
      const doctorIds = doctorsInCabinet.map((d) => d.id);
      if (doctorIds.length) {
        const cabinetBusy = await this.repo.findOne({ where: { doctor_id: In(doctorIds), visit_at: visitDate, status: Not('cancelled') } });
        if (cabinetBusy) throw new ConflictException('Кабинет занят другим врачом в выбранное время');
      }

      try {
        const appointment = this.repo.create({
          doctor_id, client_id, admin_user_id, visit_at: visitDate, status,
          contact_status: data.contact_status ?? 'pending',
          client_confirmed: data.client_confirmed ?? null,
          reschedule_reason: data.reschedule_reason ?? null,
          manager_note: data.manager_note ?? null,
        });
        return { success: true, data: await this.repo.save(appointment) };
      } catch (error) {
        if (error instanceof ConflictException) throw error;
        // PostgreSQL unique constraints are the final protection against concurrent double-booking.
        if ((error as { code?: string })?.code === '23505') throw new ConflictException('Врач или пациент уже занят в выбранное время');
        throw new InternalServerErrorException('Не удалось сохранить запись');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции create');
    }
  }

  async findAll(filters: { doctor_id?: string; client_id?: string; admin_user_id?: string; date?: string } = {}) {
    try {
      const where: FindOptionsWhere<Appointment> = {};
      for (const key of ['doctor_id', 'client_id', 'admin_user_id'] as const) {
        const value = filters[key];
        if (value !== undefined) {
          const id = Number(value);
          if (!Number.isInteger(id) || id < 1) throw new BadRequestException(`Некорректный фильтр ${key}`);
          Object.assign(where, { [key]: id });
        }
      }
      if (filters.date !== undefined) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(filters.date) || Number.isNaN(Date.parse(`${filters.date}T00:00:00`))) {
          throw new BadRequestException('date должен быть в формате YYYY-MM-DD');
        }
        const from = new Date(`${filters.date}T00:00:00`);
        const to = new Date(from.getTime() + 86400000);
        return { success: true, data: await this.repo.createQueryBuilder('a')
            .leftJoinAndSelect('a.doctor', 'doctor').leftJoinAndSelect('a.patient', 'patient')
            .leftJoinAndSelect('a.manager', 'manager')
            .where(where).andWhere('a.visit_at >= :from AND a.visit_at < :to', { from, to })
            .orderBy('a.visit_at', 'ASC').getMany() };
      }
      return { success: true, data: await this.repo.find({
          where, relations: { doctor: true, patient: true, manager: true }, order: { visit_at: 'ASC' },
        }) };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findAll');
    }
  }

  async findOne(id: number) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const appointment = await this.repo.findOne({ where: { id }, relations: { doctor: true, patient: true, manager: true } });
      if (!appointment) throw new NotFoundException('Запись не найдена');
      return { success: true, data: appointment };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findOne');
    }
  }

  async update(id: number, data: any) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const appointment = await this.repo.findOneBy({ id });
      if (!appointment) throw new NotFoundException('Запись не найдена');
      if (data.status !== undefined) {
        if (!['booked', 'completed', 'cancelled'].includes(data.status)) throw new BadRequestException('Статус должен быть booked, completed или cancelled');
        appointment.status = data.status;
      }
      try { return { success: true, data: await this.repo.save(appointment) }; }
      catch { throw new InternalServerErrorException('Не удалось обновить запись'); }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции update');
    }
  }

  async updateManagerDetails(id: number, data: {
    admin_user_id?: number; contact_status?: 'pending' | 'contacted' | 'no_answer';
    client_confirmed?: boolean | null; visit_at?: string | Date;
    reschedule_reason?: string | null; manager_note?: string | null;
  }) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const appointment = await this.repo.findOne({ where: { id }, relations: { doctor: true, patient: true, manager: true } });
      if (!appointment) throw new NotFoundException('Запись не найдена');

      if (data.admin_user_id !== undefined) {
        if (!Number.isInteger(data.admin_user_id) || data.admin_user_id < 1) throw new BadRequestException('Некорректный admin_user_id');
        const manager = await this.adminUserRepo.findOneBy({ id: data.admin_user_id });
        if (!manager) throw new NotFoundException('Менеджер не найден');
        appointment.admin_user_id = manager.id;
      }
      if (data.contact_status !== undefined) {
        if (!['pending', 'contacted', 'no_answer'].includes(data.contact_status)) throw new BadRequestException('contact_status должен быть pending, contacted или no_answer');
        appointment.contact_status = data.contact_status;
      }
      if (data.client_confirmed !== undefined) {
        if (data.client_confirmed !== null && typeof data.client_confirmed !== 'boolean') throw new BadRequestException('client_confirmed должен быть true, false или null');
        appointment.client_confirmed = data.client_confirmed;
        if (data.client_confirmed === false) appointment.status = 'cancelled';
      }
      if (data.visit_at !== undefined) {
        const newVisitAt = new Date(data.visit_at);
        if (Number.isNaN(newVisitAt.getTime())) throw new BadRequestException('Некорректная дата visit_at');
        const schedule = await this.scheduleRepo.findOne({ where: { doctor_id: appointment.doctor_id, work_schedule: newVisitAt } });
        if (!schedule) throw new BadRequestException('Врач не работает в выбранное время');
        const doctorBusy = await this.repo.findOne({ where: { doctor_id: appointment.doctor_id, visit_at: newVisitAt, id: Not(id), status: Not('cancelled') } });
        if (doctorBusy) throw new ConflictException('Врач уже занят в выбранное время');
        const patientBusy = await this.repo.findOne({ where: { client_id: appointment.client_id, visit_at: newVisitAt, id: Not(id), status: Not('cancelled') } });
        if (patientBusy) throw new ConflictException('Пациент уже записан на это время');
        appointment.visit_at = newVisitAt;
      }
      if (data.reschedule_reason !== undefined) appointment.reschedule_reason = data.reschedule_reason;
      if (data.manager_note !== undefined) appointment.manager_note = data.manager_note;
      try { return { success: true, data: await this.repo.save(appointment) }; }
      catch (error) {
        if ((error as { code?: string })?.code === '23505') throw new ConflictException('Врач или пациент уже занят в выбранное время');
        throw new InternalServerErrorException('Не удалось сохранить результат обработки заявки');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции updateManagerDetails');
    }
  }

  async remove(id: number) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const result = await this.repo.delete(id);
      if (!result.affected) throw new NotFoundException('Запись не найдена');
      return { success: true, data: { message: 'Запись удалена' } };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции remove');
    }
  }
}