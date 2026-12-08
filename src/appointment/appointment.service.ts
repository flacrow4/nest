
import {
  HttpException,
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not, FindOptionsWhere } from 'typeorm';

import { Appointment } from './appointment.entity.js';
import { AppointmentStatus } from './appointment-status.enum.js';

import { Doctor } from '../doctor/doctor.entity.js';
import { User } from '../users/user.entity.js';
import { Schedule } from '../schedule/schedule.entity.js';
import { AdminUser } from '../admin_user/admin_user.entity.js';

const inactiveStatuses = [
  AppointmentStatus.CANCELLED,
  AppointmentStatus.DECLINED,
];

const allStatuses = Object.values(AppointmentStatus);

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

  private async checkSlot(
    doctorId: number,
    clientId: number,
    visitAt: Date,
    excludeId?: number,
  ): Promise<void> {
    const schedule = await this.scheduleRepo.findOne({
      where: {
        doctor_id: doctorId,
        work_schedule: visitAt,
      },
    });

    if (!schedule) {
      throw new BadRequestException(
        'Выбранное время отсутствует в графике врача',
      );
    }

    const doctorQuery = this.repo
      .createQueryBuilder('appointment')
      .where('appointment.doctor_id = :doctorId', { doctorId })
      .andWhere('appointment.visit_at = :visitAt', { visitAt })
      .andWhere('appointment.status NOT IN (:...inactiveStatuses)', {
        inactiveStatuses,
      });

    if (excludeId !== undefined) {
      doctorQuery.andWhere('appointment.id != :excludeId', {
        excludeId,
      });
    }

    if (await doctorQuery.getOne()) {
      throw new ConflictException('Врач уже занят в выбранное время');
    }

    const patientQuery = this.repo
      .createQueryBuilder('appointment')
      .where('appointment.client_id = :clientId', { clientId })
      .andWhere('appointment.visit_at = :visitAt', { visitAt })
      .andWhere('appointment.status NOT IN (:...inactiveStatuses)', {
        inactiveStatuses,
      });

    if (excludeId !== undefined) {
      patientQuery.andWhere('appointment.id != :excludeId', {
        excludeId,
      });
    }

    if (await patientQuery.getOne()) {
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

    const doctorIds = doctorsInCabinet.map((item) => item.id);

    if (doctorIds.length > 0) {
      const cabinetQuery = this.repo
        .createQueryBuilder('appointment')
        .where('appointment.doctor_id IN (:...doctorIds)', {
          doctorIds,
        })
        .andWhere('appointment.visit_at = :visitAt', {
          visitAt,
        })
        .andWhere('appointment.status NOT IN (:...inactiveStatuses)', {
          inactiveStatuses,
        });

      if (excludeId !== undefined) {
        cabinetQuery.andWhere('appointment.id != :excludeId', {
          excludeId,
        });
      }

      if (await cabinetQuery.getOne()) {
        throw new ConflictException(
          'Кабинет занят другим врачом в выбранное время',
        );
      }
    }
  }

  async create(
    data: {
      doctor_id: number;
      client_id: number;
      visit_at: string | Date;
      comment?: string | null;
    },
    managerId: number,
  ) {
    try {
      const doctorId = Number(data?.doctor_id);
      const clientId = Number(data?.client_id);
      const visitAt = new Date(data?.visit_at);

      if (
        !Number.isInteger(doctorId) ||
        doctorId < 1 ||
        !Number.isInteger(clientId) ||
        clientId < 1 ||
        !data?.visit_at ||
        Number.isNaN(visitAt.getTime())
      ) {
        throw new BadRequestException(
          'Необходимо указать корректные doctor_id, client_id и visit_at',
        );
      }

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

      await this.checkSlot(doctorId, clientId, visitAt);

      const appointment = this.repo.create({
        doctor_id: doctorId,
        client_id: clientId,
        visit_at: visitAt,
        status: AppointmentStatus.PENDING,
        updated_by: managerId,
        comment: data.comment ?? null,
      });

      return {
        success: true,
        data: await this.repo.save(appointment),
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
        'Не удалось создать запись',
      );
    }
  }

  async findAll(
    filters: {
      doctor_id?: string;
      client_id?: string;
      updated_by?: string;
      date?: string;
      status?: string;
    } = {},
  ) {
    try {
      const where: FindOptionsWhere<Appointment> = {};

      for (const key of [
        'doctor_id',
        'client_id',
        'updated_by',
      ] as const) {
        const value = filters[key];

        if (value !== undefined) {
          const id = Number(value);

          if (!Number.isInteger(id) || id < 1) {
            throw new BadRequestException(
              `Некорректный фильтр ${key}`,
            );
          }

          Object.assign(where, { [key]: id });
        }
      }

      if (filters.status !== undefined) {
        if (!allStatuses.includes(filters.status as AppointmentStatus)) {
          throw new BadRequestException('Недопустимый статус записи');
        }

        where.status = filters.status as AppointmentStatus;
      }

      const query = this.repo
        .createQueryBuilder('a')
        .leftJoinAndSelect('a.doctor', 'doctor')
        .leftJoinAndSelect('a.patient', 'patient')
        .leftJoinAndSelect('a.updatedBy', 'updatedBy')
        .where(where)
        .orderBy('a.visit_at', 'ASC');

      if (filters.date !== undefined) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(filters.date)) {
          throw new BadRequestException(
            'date должен быть в формате YYYY-MM-DD',
          );
        }

        const from = new Date(`${filters.date}T00:00:00`);
        const to = new Date(from.getTime() + 86400000);

        query.andWhere(
          'a.visit_at >= :from AND a.visit_at < :to',
          { from, to },
        );
      }

      return {
        success: true,
        data: await query.getMany(),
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
      if (!Number.isInteger(id) || id < 1) {
        throw new BadRequestException(
          'ID должен быть положительным числом',
        );
      }

      const appointment = await this.repo.findOne({
        where: { id },
        relations: {
          doctor: true,
          patient: true,
          updatedBy: true,
        },
      });

      if (!appointment) {
        throw new NotFoundException('Запись не найдена');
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
    data: {
      status?: AppointmentStatus;
      comment?: string | null;
    },
    managerId: number,
  ) {
    try {
      if (!Number.isInteger(id) || id < 1) {
        throw new BadRequestException(
          'ID должен быть положительным числом',
        );
      }

      const appointment = await this.repo.findOneBy({ id });

      if (!appointment) {
        throw new NotFoundException('Запись не найдена');
      }

      if (data.status !== undefined) {
        if (!allStatuses.includes(data.status)) {
          throw new BadRequestException(
            'Недопустимый статус записи',
          );
        }

        appointment.status = data.status;
      }

      if (data.comment !== undefined) {
        if (
          data.comment !== null &&
          typeof data.comment !== 'string'
        ) {
          throw new BadRequestException(
            'comment должен быть строкой или null',
          );
        }

        appointment.comment = data.comment;
      }

      appointment.updated_by = managerId;

      return {
        success: true,
        data: await this.repo.save(appointment),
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
    data: {
      status?: AppointmentStatus;
      visit_at?: string | Date;
      comment?: string | null;
    },
    managerId: number,
  ) {
    try {
      if (!Number.isInteger(id) || id < 1) {
        throw new BadRequestException(
          'ID должен быть положительным числом',
        );
      }

      const appointment = await this.repo.findOne({
        where: { id },
        relations: { doctor: true },
      });

      if (!appointment) {
        throw new NotFoundException('Запись не найдена');
      }

      if (data.status !== undefined) {
        if (!allStatuses.includes(data.status)) {
          throw new BadRequestException(
            'Недопустимый статус записи',
          );
        }

        appointment.status = data.status;
      }

      if (data.visit_at !== undefined) {
        const newVisitAt = new Date(data.visit_at);

        if (Number.isNaN(newVisitAt.getTime())) {
          throw new BadRequestException(
            'Некорректная дата visit_at',
          );
        }

        await this.checkSlot(
          appointment.doctor_id,
          appointment.client_id,
          newVisitAt,
          appointment.id,
        );

        appointment.visit_at = newVisitAt;

        if (data.status === undefined) {
          appointment.status = AppointmentStatus.RESCHEDULED;
        }
      }

      if (data.comment !== undefined) {
        appointment.comment = data.comment;
      }

      appointment.updated_by = managerId;

      return {
        success: true,
        data: await this.repo.save(appointment),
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
        'Не удалось сохранить результат обработки заявки',
      );
    }
  }

  async remove(id: number) {
    try {
      if (!Number.isInteger(id) || id < 1) {
        throw new BadRequestException(
          'ID должен быть положительным числом',
        );
      }

      const result = await this.repo.delete(id);

      if (!result.affected) {
        throw new NotFoundException('Запись не найдена');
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
