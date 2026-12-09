
import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { AppointmentService } from '../src/appointment/appointment.service.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { User } from '../src/users/user.entity.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';
import { AppointmentStatus } from '../src/appointment/appointment-status.enum.js';

const mockQueryGetOne = jest.fn<
  () => Promise<Appointment | null>
>();

const queryBuilder = {
  where: jest.fn(),
  andWhere: jest.fn(),
  getOne: mockQueryGetOne,
};

queryBuilder.where.mockReturnValue(queryBuilder);
queryBuilder.andWhere.mockReturnValue(queryBuilder);

const mockAppointmentRepo = {
  save: jest.fn<
    (appointment: Appointment) => Promise<Appointment>
  >(),

  findOne: jest.fn<
    (options: Record<string, unknown>) => Promise<Appointment | null>
  >(),

  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<Appointment | null>
  >(),

  create: jest.fn<
    (data: Partial<Appointment>) => Appointment
  >(),

  createQueryBuilder: jest.fn<
    () => typeof queryBuilder
  >(() => queryBuilder),

  delete: jest.fn(),
};

const mockDoctorRepo = {
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<Doctor | null>
  >(),

  findBy: jest.fn<
    (criteria: { cabinet: string }) => Promise<Doctor[]>
  >(),
};

const mockUserRepo = {
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<User | null>
  >(),
};

const mockScheduleRepo = {
  findOne: jest.fn<
    (options: Record<string, unknown>) => Promise<Schedule | null>
  >(),
};

const mockAdminUserRepo = {
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<AdminUser | null>
  >(),
};

describe('AppointmentService', () => {
  let service: AppointmentService;

  beforeEach(async () => {
    // Полностью сбрасываем состояние всех моков.
    mockQueryGetOne.mockReset();
    mockAppointmentRepo.save.mockReset();
    mockAppointmentRepo.findOne.mockReset();
    mockAppointmentRepo.findOneBy.mockReset();
    mockAppointmentRepo.create.mockReset();
    mockAppointmentRepo.createQueryBuilder.mockReset();
    mockAppointmentRepo.delete.mockReset();

    mockDoctorRepo.findOneBy.mockReset();
    mockDoctorRepo.findBy.mockReset();

    mockUserRepo.findOneBy.mockReset();
    mockScheduleRepo.findOne.mockReset();
    mockAdminUserRepo.findOneBy.mockReset();

    queryBuilder.where.mockReset();
    queryBuilder.andWhere.mockReset();

    queryBuilder.where.mockReturnValue(queryBuilder);
    queryBuilder.andWhere.mockReturnValue(queryBuilder);

    mockAppointmentRepo.createQueryBuilder.mockReturnValue(
      queryBuilder,
    );

    mockQueryGetOne.mockResolvedValue(null);
    mockDoctorRepo.findBy.mockResolvedValue([]);

    mockAdminUserRepo.findOneBy.mockResolvedValue(
      Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
      }),
    );

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          AppointmentService,
          {
            provide: getRepositoryToken(Appointment),
            useValue: mockAppointmentRepo,
          },
          {
            provide: getRepositoryToken(Doctor),
            useValue: mockDoctorRepo,
          },
          {
            provide: getRepositoryToken(User),
            useValue: mockUserRepo,
          },
          {
            provide: getRepositoryToken(Schedule),
            useValue: mockScheduleRepo,
          },
          {
            provide: getRepositoryToken(AdminUser),
            useValue: mockAdminUserRepo,
          },
        ],
      }).compile();

    service = module.get<AppointmentService>(
      AppointmentService,
    );
  });

  describe('create', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если нет visit_at', async () => {
      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
          } as {
            doctor_id: number;
            client_id: number;
            visit_at: string;
          },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пациент не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если врач не работает в это время', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), {
          id: 1,
        }),
      );

      mockScheduleRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409, если врач занят', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), {
          id: 1,
        }),
      );

      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), {
          id: 1,
        }),
      );

      mockQueryGetOne.mockResolvedValueOnce(
        Object.assign(new Appointment(), {
          id: 99,
        }),
      );

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать запись', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), {
          id: 1,
        }),
      );

      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), {
          id: 1,
        }),
      );

      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);

      mockAppointmentRepo.create.mockImplementation(
        (data) =>
          Object.assign(new Appointment(), data),
      );

      mockAppointmentRepo.save.mockImplementation(
        async (appointment) =>
          Object.assign(appointment, {
            id: 1,
          }),
      );

      const result = await service.create(
        {
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01',
        },
        1,
      );

      expect(result.success).toBe(true);
      expect(result.data.id).toBe(1);
      expect(result.data.status).toBe(
        AppointmentStatus.PENDING,
      );

      expect(mockAppointmentRepo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('findOne', () => {
    it('должен выбросить 400, если ID некорректен', async () => {
      await expect(
        service.findOne(Number.NaN),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если запись не найдена', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен вернуть запись по ID', async () => {
      const appointment = Object.assign(
        new Appointment(),
        {
          id: 1,
          doctor_id: 1,
          client_id: 1,
        },
      );

      mockAppointmentRepo.findOne.mockResolvedValue(
        appointment,
      );

      const result = await service.findOne(1);

      expect(result.success).toBe(true);
      expect(result.data.id).toBe(1);
    });
  });
});
