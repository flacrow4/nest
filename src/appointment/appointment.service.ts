
import {
  HttpException,
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import {
  Repository,
  In,
  Not,
  FindOptionsWhere,
} from 'typeorm';

import { Appointment } from './appointment.entity.js';
import { AppointmentStatus } from './appointment-status.enum.js';

import { Doctor } from '../doctor/doctor.entity.js';
import { User } from '../users/user.entity.js';
import { Schedule } from '../schedule/schedule.entity.js';
import { AdminUser } from '../admin_user/admin_user.entity.js';

interface CreateAppointmentData {
  doctor_id: number;
  client_id: number;
  updated_by: number;
  visit_at: string | Date;
  status?: AppointmentStatus;
  comment?: string | null;
}

interface UpdateAppointmentData {
  status?: AppointmentStatus;
  visit_at?: string | Date;
  updated_by?: number;
  comment?: string | null;
}

interface AppointmentFilters {
  doctor_id?: string;
  client_id?: string;
  updated_by?: string;
  date?: string;
}

@Injectable()
export class AppointmentService {
  constructor(
    @InjectRepository(Appointment)
    public repo: Repository<Appointment>,

    @InjectRepository(Doctor)
    private doctorRepo: Repository<Doctor>,

    @InjectRepository(User)
    private userRepo: Repository<User>,

    @InjectRepository(Schedule)
    private scheduleRepo: Repository<Schedule>,

    @InjectRepository(AdminUser)
    private adminUserRepo: Repository<AdminUser>,
  ) {}

  private readonly allowedStatuses = Object.values(AppointmentStatus);

  private validateId(id: number, field: string): void {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException(
        `${field} должен быть положительным числом`,
      );
    }
  }

  private validateStatus(status: string): void {
    if (!this.allowedStatuses.includes(status as AppointmentStatus)) {
      throw new BadRequestException(
        `Недопустимый статус. Допустимые значения: ${this.allowedStatuses.join(', ')}`,
      );
    }
  }

  private parseVisitDate(value: string | Date): Date {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Некорректная дата visit_at');
    }

    return date;
  }

  private async checkAvailableSlot(
    doctorId: number,
    clientId: number,
    visitDate: Date,
    excludedAppointmentId?: number,
  ): Promise<void> {
    const schedule = await this.scheduleRepo.findOne({
      where: {
        doctor_id: doctorId,
        work_schedule: visitDate,
      },
    });

    if (!schedule) {
      throw new BadRequestException(
        'Выбранное время отсутствует в расписании врача',
      );
    }

    const doctorBusy = await this.repo.findOne({
      where: {
        doctor_id: doctorId,
        visit_at: visitDate,
        status: Not(AppointmentStatus.CANCELLED),
        ...(excludedAppointmentId !== undefined
          ? { id: Not(excludedAppointmentId) }
          : {}),
      },
    });

    if (doctorBusy) {
      throw new ConflictException(
        'Врач уже занят в выбранное время',
      );
    }

    const patientBusy = await this.repo.findOne({
      where: {
        client_id: clientId,
        visit_at: visitDate,
        status: Not(AppointmentStatus.CANCELLED),
        ...(excludedAppointmentId !== undefined
          ? { id: Not(excludedAppointmentId) }
          : {}),
      },
    });

    if (patientBusy) {
      throw new ConflictException(
        'У пациента уже есть запись на это время',
      );
    }

    const doctor = await this.doctorRepo.findOneBy({
      id: doctorId,
    });

    if (!doctor) {
      throw new NotFoundException('Врач не найден');
    }

    const doctorsInCabinet = await this.doctorRepo.findBy({
      cabinet: doctor.cabinet,
    });

    const doctorIds = doctorsInCabinet.map(
      (item) => item.id,
    );

    if (doctorIds.length > 0) {
      const cabinetBusy = await this.repo.findOne({
        where: {
          doctor_id: In(doctorIds),
          visit_at: visitDate,
          status: Not(AppointmentStatus.CANCELLED),
          ...(excludedAppointmentId !== undefined
            ? { id: Not(excludedAppointmentId) }
            : {}),
        },
      });

      if (cabinetBusy) {
        throw new ConflictException(
          'Кабинет занят в выбранное время',
        );
      }
    }
  }

  async create(data: CreateAppointmentData) {
    try {
      const doctorId = Number(data?.doctor_id);
      const clientId = Number(data?.client_id);
      const managerId = Number(data?.updated_by);

      this.validateId(doctorId, 'doctor_id');
      this.validateId(clientId, 'client_id');
      this.validateId(managerId, 'updated_by');

      if (!data?.visit_at) {
        throw new BadRequestException(
          'Необходимо указать дату и время приёма',
        );
      }

      const visitDate = this.parseVisitDate(data.visit_at);

      const status = data.status ?? AppointmentStatus.BOOKED;
      this.validateStatus(status);

      const [doctor, patient, manager] = await Promise.all([
        this.doctorRepo.findOneBy({ id: doctorId }),
        this.userRepo.findOneBy({ id: clientId }),
        this.adminUserRepo.findOneBy({ id: managerId }),
      ]);

      if (!doctor) {
        throw new NotFoundException('Врач не найден');
      }

      if (!patient) {
        throw new NotFoundException('Пациент не найден');
      }

      if (!manager) {
        throw new NotFoundException('Менеджер не найден');
      }

      if (status !== AppointmentStatus.CANCELLED) {
        await this.checkAvailableSlot(
          doctorId,
          clientId,
          visitDate,
        );
      }

      const appointment = this.repo.create({
        doctor_id: doctorId,
        client_id: clientId,
        updated_by: managerId,
        visit_at: visitDate,
        status,
        comment: data.comment ?? null,
      });

      const saved = await this.repo.save(appointment);

      return {
        success: true,
        data: saved,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Врач или пациент уже записан на это время',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось создать запись',
      );
    }
  }

  async findAll(filters: AppointmentFilters = {}) {
    try {
      const where: FindOptionsWhere<Appointment> = {};

      const filterFields = [
        'doctor_id',
        'client_id',
        'updated_by',
      ] as const;

      for (const key of filterFields) {
        const value = filters[key];

        if (value !== undefined) {
          const id = Number(value);

          this.validateId(id, key);

          Object.assign(where, {
            [key]: id,
          });
        }
      }

      if (filters.date !== undefined) {
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(filters.date)
          || Number.isNaN(
            Date.parse(`${filters.date}T00:00:00`),
          )
        ) {
          throw new BadRequestException(
            'Дата должна быть в формате YYYY-MM-DD',
          );
        }

        const from = new Date(
          `${filters.date}T00:00:00`,
        );

        const to = new Date(
          from.getTime() + 24 * 60 * 60 * 1000,
        );

        const data = await this.repo
          .createQueryBuilder('appointment')
          .leftJoinAndSelect(
            'appointment.doctor',
            'doctor',
          )
          .leftJoinAndSelect(
            'appointment.patient',
            'patient',
          )
          .leftJoinAndSelect(
            'appointment.updatedBy',
            'updatedBy',
          )
          .where(where)
          .andWhere(
            'appointment.visit_at >= :from AND appointment.visit_at < :to',
            { from, to },
          )
          .orderBy('appointment.visit_at', 'ASC')
          .getMany();

        return {
          success: true,
          data,
        };
      }

      const data = await this.repo.find({
        where,
        relations: {
          doctor: true,
          patient: true,
          updatedBy: true,
        },
        order: {
          visit_at: 'ASC',
        },
      });

      return {
        success: true,
        data,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Не удалось получить список записей',
      );
    }
  }

  async findOne(id: number) {
    try {
      this.validateId(id, 'ID');

      const appointment = await this.repo.findOne({
        where: { id },
        relations: {
          doctor: true,
          patient: true,
          updatedBy: true,
        },
      });

      if (!appointment) {
        throw new NotFoundException(
          'Запись не найдена',
        );
      }

      return {
        success: true,
        data: appointment,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Не удалось получить запись',
      );
    }
  }

  async update(
    id: number,
    data: UpdateAppointmentData,
  ) {
    try {
      this.validateId(id, 'ID');

      const appointment = await this.repo.findOneBy({
        id,
      });

      if (!appointment) {
        throw new NotFoundException(
          'Запись не найдена',
        );
      }

      if (data.status !== undefined) {
        this.validateStatus(data.status);
        appointment.status = data.status;
      }

      if (data.comment !== undefined) {
        appointment.comment = data.comment;
      }

      if (data.updated_by !== undefined) {
        const managerId = Number(data.updated_by);

        this.validateId(managerId, 'updated_by');

        const manager = await this.adminUserRepo.findOneBy({
          id: managerId,
        });

        if (!manager) {
          throw new NotFoundException(
            'Менеджер не найден',
          );
        }

        appointment.updated_by = managerId;
      }

      const saved = await this.repo.save(appointment);

      return {
        success: true,
        data: saved,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Не удалось обновить запись',
      );
    }
  }

  async updateManagerDetails(
    id: number,
    data: UpdateAppointmentData,
  ) {
    try {
      this.validateId(id, 'ID');

      const appointment = await this.repo.findOne({
        where: { id },
        relations: {
          doctor: true,
          patient: true,
          updatedBy: true,
        },
      });

      if (!appointment) {
        throw new NotFoundException(
          'Запись не найдена',
        );
      }

      if (data.updated_by !== undefined) {
        const managerId = Number(data.updated_by);

        this.validateId(managerId, 'updated_by');

        const manager = await this.adminUserRepo.findOneBy({
          id: managerId,
        });

        if (!manager) {
          throw new NotFoundException(
            'Менеджер не найден',
          );
        }

        appointment.updated_by = managerId;
      }

      if (data.status !== undefined) {
        this.validateStatus(data.status);
        appointment.status = data.status;
      }

      if (data.comment !== undefined) {
        appointment.comment = data.comment;
      }

      if (data.visit_at !== undefined) {
        const newVisitDate = this.parseVisitDate(
          data.visit_at,
        );

        if (
          appointment.status !== AppointmentStatus.CANCELLED
        ) {
          await this.checkAvailableSlot(
            appointment.doctor_id,
            appointment.client_id,
            newVisitDate,
            id,
          );
        }

        appointment.visit_at = newVisitDate;

        if (
          appointment.status !== AppointmentStatus.CANCELLED
        ) {
          appointment.status =
            AppointmentStatus.RESCHEDULED;
        }
      }

      const saved = await this.repo.save(appointment);

      return {
        success: true,
        data: saved,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Врач или пациент уже занят в выбранное время',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось сохранить изменения записи',
      );
    }
  }

  async remove(id: number) {
    try {
      this.validateId(id, 'ID');

      const result = await this.repo.delete(id);

      if (!result.affected) {
        throw new NotFoundException(
          'Запись не найдена',
        );
      }

      return {
        success: true,
        data: {
          message: 'Запись удалена',
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Не удалось удалить запись',
      );
    }
  }
}
