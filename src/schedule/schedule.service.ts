import { HttpException, Injectable, BadRequestException, ConflictException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not } from 'typeorm';
import { Schedule } from './schedule.entity.js';
import { Appointment } from '../appointment/appointment.entity.js';
import { Doctor } from '../doctor/doctor.entity.js';
import { AppointmentStatus } from '../appointment/appointment-status.enum.js';

@Injectable()
export class ScheduleService {
  constructor(
    @InjectRepository(Schedule) public repo: Repository<Schedule>,
    @InjectRepository(Appointment) private appointmentRepo: Repository<Appointment>,
    @InjectRepository(Doctor) private doctorRepo: Repository<Doctor>,
  ) {}

  async create(data: any) {
    try {
      const doctor_id = Number(data?.doctor_id);
      const date = new Date(data?.work_schedule);
      if (!Number.isInteger(doctor_id) || doctor_id < 1) throw new BadRequestException('ID врача должен быть положительным числом');
      if (!data?.work_schedule || Number.isNaN(date.getTime())) throw new BadRequestException('Укажите корректные дату и время work_schedule');
      if (!await this.doctorRepo.findOneBy({ id: doctor_id })) throw new NotFoundException('Врач не найден');
      if (await this.repo.findOne({ where: { doctor_id, work_schedule: date } })) throw new ConflictException('У врача уже есть слот на это время');
      try { return { success: true, data: await this.repo.save(this.repo.create({ doctor_id, work_schedule: date })) }; }
      catch { throw new InternalServerErrorException('Не удалось создать слот расписания'); }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции create');
    }
  }

  async findAll() {
    try {
      try { return { success: true, data: await this.repo.find({ relations: { doctor: true }, order: { work_schedule: 'ASC' } }) }; }
      catch { throw new InternalServerErrorException('Не удалось получить графики'); }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findAll');
    }
  }

  async findAvailable(doctorId: string, date: string) {
    try {
      const doctor_id = Number(doctorId);
      if (!Number.isInteger(doctor_id) || doctor_id < 1) throw new BadRequestException('Некорректный doctor_id');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new BadRequestException('date должен быть в формате YYYY-MM-DD');
      if (!await this.doctorRepo.findOneBy({ id: doctor_id })) throw new NotFoundException('Врач не найден');
      const from = new Date(`${date}T00:00:00`);
      const to = new Date(from.getTime() + 86400000);
      const slots = await this.repo.createQueryBuilder('s')
        .where('s.doctor_id = :doctor_id AND s.work_schedule >= :from AND s.work_schedule < :to', { doctor_id, from, to })
        .orderBy('s.work_schedule', 'ASC').getMany();
      const available = [];
      for (const slot of slots) {
        const busy = await this.appointmentRepo.findOne({
          where: {
            doctor_id,
            visit_at: slot.work_schedule,
            status: Not(
              In([
                AppointmentStatus.CANCELLED,
                AppointmentStatus.DECLINED,
              ]),
            ),
          },
        });
        if (!busy) available.push(slot);
      }
      return { success: true, data: available };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findAvailable');
    }
  }

  async remove(id: number) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const result = await this.repo.delete(id);
      if (!result.affected) throw new NotFoundException('Слот расписания не найден');
      return { success: true, data: { message: 'Слот удалён' } };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции remove');
    }
  }
}