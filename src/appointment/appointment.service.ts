import { Injectable, BadRequestException, NotFoundException, ConflictException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not } from 'typeorm';
import { Appointment } from './appointment.entity.js';
import { Doctor } from '../doctor/doctor.entity.js'; // <--- Импорт из doctor
import { User } from '../users/user.entity.js'; // <--- Импорт из users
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
    const { doctor_id, client_id, visit_at } = data;

    if (!doctor_id || !client_id || !visit_at) {
      throw new BadRequestException('Необходимо передать doctor_id, client_id и visit_at');
    }

    const visitDate = new Date(visit_at);

    const doctor = await this.doctorRepo.findOneBy({ id: doctor_id });
    if (!doctor) throw new NotFoundException('Врач не найден');

    const patient = await this.userRepo.findOneBy({ id: client_id });
    if (!patient) throw new NotFoundException('Пациент не найден');

    const schedule = await this.scheduleRepo.findOne({
      where: { doctor_id, work_schedule: visitDate }
    });
    if (!schedule) {
      throw new BadRequestException('Врач не работает в это время (нет графика в schedule)');
    }

    const doctorBusy = await this.repo.findOne({ where: { doctor_id, visit_at: visitDate } });
    if (doctorBusy) throw new ConflictException('Врач уже занят в это время');

    const patientBusy = await this.repo.findOne({ where: { client_id, visit_at: visitDate } });
    if (patientBusy) throw new ConflictException('Пациент уже записан в это время');

    const doctorsInCabinet = await this.doctorRepo.findBy({ cabinet: doctor.cabinet });
    const doctorIdsInCabinet = doctorsInCabinet.map(d => d.id);

    if (doctorIdsInCabinet.length > 0) {
      const cabinetBusy = await this.repo.findOne({ where: { doctor_id: In(doctorIdsInCabinet), visit_at: visitDate } });
      if (cabinetBusy) throw new ConflictException('Кабинет занят другим врачом');
    }

    try {
      return { success: true, data: await this.repo.save(this.repo.create(data)) };
    } catch {
      throw new InternalServerErrorException('Не удалось сохранить запись');
    }
  }

  async findAll() {
    try {
      return { success: true, data: await this.repo.find({ relations: { doctor: true, patient: true, manager: true } }) };
    } catch {
      throw new InternalServerErrorException('Не удалось получить записи');
    }
  }

  async findOne(id: number) {
    if (isNaN(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    try {
      const appointment = await this.repo.findOne({ where: { id }, relations: { doctor: true, patient: true, manager: true } });
      if (!appointment) throw new NotFoundException('Запись не найдена');
      return { success: true, data: appointment };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Сбой сервера при поиске');
    }
  }

  async update(id: number, updateData: any) {
    if (isNaN(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    try {
      const appointment = await this.repo.findOneBy({ id });
      if (!appointment) throw new NotFoundException('Запись не найдена');
      Object.assign(appointment, updateData);
      return { success: true, data: await this.repo.save(appointment) };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Не удалось обновить запись');
    }
  }

  async updateManagerDetails(id: number, data: {
    admin_user_id?: number | null;
    contact_status?: 'pending' | 'contacted' | 'no_answer';
    client_confirmed?: boolean | null;
    visit_at?: string | Date;
    reschedule_reason?: string | null;
    manager_note?: string | null;
  }) {
    if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    const appointment = await this.repo.findOne({ where: { id }, relations: { doctor: true, patient: true, manager: true } });
    if (!appointment) throw new NotFoundException('Запись не найдена');

    if (data.admin_user_id !== undefined && data.admin_user_id !== null) {
      if (!Number.isInteger(data.admin_user_id) || data.admin_user_id < 1) throw new BadRequestException('Некорректный admin_user_id');
      const manager = await this.adminUserRepo.findOneBy({ id: data.admin_user_id });
      if (!manager) throw new NotFoundException('Менеджер не найден');
      appointment.admin_user_id = manager.id;
    } else if (data.admin_user_id === null) {
      appointment.admin_user_id = null;
    }

    if (data.contact_status !== undefined) {
      if (!['pending', 'contacted', 'no_answer'].includes(data.contact_status)) throw new BadRequestException('contact_status должен быть pending, contacted или no_answer');
      appointment.contact_status = data.contact_status;
    }
    if (data.client_confirmed !== undefined) {
      if (data.client_confirmed !== null && typeof data.client_confirmed !== 'boolean') throw new BadRequestException('client_confirmed должен быть true, false или null');
      appointment.client_confirmed = data.client_confirmed;
    }
    if (data.visit_at !== undefined) {
      const newVisitAt = new Date(data.visit_at);
      if (Number.isNaN(newVisitAt.getTime())) throw new BadRequestException('Некорректная дата visit_at');

      const schedule = await this.scheduleRepo.findOne({
        where: { doctor_id: appointment.doctor_id, work_schedule: newVisitAt },
      });
      if (!schedule) throw new BadRequestException('Врач не работает в выбранное время');

      const doctorBusy = await this.repo.findOne({
        where: { doctor_id: appointment.doctor_id, visit_at: newVisitAt, id: Not(id) },
      });
      if (doctorBusy) throw new ConflictException('Врач уже занят в выбранное время');

      const patientBusy = await this.repo.findOne({
        where: { client_id: appointment.client_id, visit_at: newVisitAt, id: Not(id) },
      });
      if (patientBusy) throw new ConflictException('Пациент уже записан на это время');

      const doctorsInCabinet = await this.doctorRepo.findBy({ cabinet: appointment.doctor.cabinet });
      const doctorIdsInCabinet = doctorsInCabinet.map((doctor) => doctor.id);
      if (doctorIdsInCabinet.length > 0) {
        const cabinetBusy = await this.repo.findOne({
          where: { doctor_id: In(doctorIdsInCabinet), visit_at: newVisitAt, id: Not(id) },
        });
        if (cabinetBusy) throw new ConflictException('Кабинет занят другим врачом в выбранное время');
      }

      appointment.visit_at = newVisitAt;
    }
    if (data.reschedule_reason !== undefined) appointment.reschedule_reason = data.reschedule_reason;
    if (data.manager_note !== undefined) appointment.manager_note = data.manager_note;

    try {
      return { success: true, data: await this.repo.save(appointment) };
    } catch {
      throw new InternalServerErrorException('Не удалось сохранить результат обработки заявки');
    }
  }

  async remove(id: number) {
    if (isNaN(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    try {
      const result = await this.repo.delete(id);
      if (result.affected === 0) throw new NotFoundException('Запись не найдена');
      return { success: true, data: { message: 'Запись удалена' } };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Не удалось удалить запись');
    }
  }
}