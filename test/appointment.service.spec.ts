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
  InternalServerErrorException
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

const validDto = {
  doctor_id: 1,
  client_id: 1,
  visit_at: '2026-01-01',
};

const mockQueryGetMany = jest.fn<
  () => Promise<Appointment[]>
>();

const queryBuilder = {
  where: jest.fn(),
  andWhere: jest.fn(),
  leftJoinAndSelect: jest.fn(),
  orderBy: jest.fn(),
  getOne: mockQueryGetOne,
  getMany: mockQueryGetMany,
};

queryBuilder.where.mockReturnValue(queryBuilder);
queryBuilder.andWhere.mockReturnValue(queryBuilder);
queryBuilder.where.mockReturnValue(queryBuilder);
queryBuilder.andWhere.mockReturnValue(queryBuilder);
queryBuilder.leftJoinAndSelect.mockReturnValue(queryBuilder);
queryBuilder.orderBy.mockReturnValue(queryBuilder);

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

  delete: jest.fn<
    (id: number) => Promise<{ affected?: number }>
  >(),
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
    queryBuilder.leftJoinAndSelect.mockReset();
    queryBuilder.orderBy.mockReset();
    queryBuilder.getMany.mockReset();
    queryBuilder.leftJoinAndSelect.mockReturnValue(queryBuilder);
    queryBuilder.orderBy.mockReturnValue(queryBuilder);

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
          { doctor_id: 1, client_id: 1, visit_at: '2026-01-01' },
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если нет visit_at', async () => {
      await expect(
        service.create(
          { doctor_id: 1, client_id: 1 } as {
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
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create(
          { doctor_id: 1, client_id: 1, visit_at: '2026-01-01' },
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если врач не работает в это время', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create(
          { doctor_id: 1, client_id: 1, visit_at: '2026-01-01' },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409, если врач занят', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValueOnce(
        Object.assign(new Appointment(), { id: 99 }),
      );

      await expect(
        service.create(
          { doctor_id: 1, client_id: 1, visit_at: '2026-01-01' },
          1,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать запись', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockImplementation(
        (data) => Object.assign(new Appointment(), data),
      );
      mockAppointmentRepo.save.mockImplementation(
        async (appointment) =>
          Object.assign(appointment, { id: 1 }),
      );

      const result = await service.create(
        { doctor_id: 1, client_id: 1, visit_at: '2026-01-01' },
        1,
      );

      expect(result.success).toBe(true);
      expect(result.data.id).toBe(1);
      expect(result.data.status).toBe(AppointmentStatus.PENDING);
      expect(mockAppointmentRepo.save).toHaveBeenCalledTimes(1);
    });

    it('должен выбросить 400, если visit_at не дата', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );

      await expect(
        service.create(
          { doctor_id: 1, client_id: 1, visit_at: 'не дата' },
          1,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(mockAppointmentRepo.create).not.toHaveBeenCalled();
      expect(mockAppointmentRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить 409, если у пациента уже есть запись на это время', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );

      mockQueryGetOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(
          Object.assign(new Appointment(), { id: 99 }),
        );

      await expect(
        service.create(validDto, 1),
      ).rejects.toThrow(ConflictException);
    });

    it('должен выбросить 409, если кабинет занят другим врачом', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(
          Object.assign(new Appointment(), { id: 99 }),
        );
      mockDoctorRepo.findBy.mockResolvedValue([
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
        Object.assign(new Doctor(), { id: 2, cabinet: '101' }),
      ]);

      await expect(
        service.create(validDto, 1),
      ).rejects.toThrow(ConflictException);
    });

    it('не должен считать занятым слот с отменённой или отклонённой записью', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockImplementation(
        (data) => Object.assign(new Appointment(), data),
      );
      mockAppointmentRepo.save.mockImplementation(
        async (appointment) =>
          Object.assign(appointment, { id: 1 }),
      );

      await service.create(validDto, 1);

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'appointment.status NOT IN (:...inactiveStatuses)',
        {
          inactiveStatuses: [
            AppointmentStatus.CANCELLED,
            AppointmentStatus.DECLINED,
          ],
        },
      );
    });

    it('должен поставить updated_by из managerId и comment null по умолчанию', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockImplementation(
        (data) => Object.assign(new Appointment(), data),
      );
      mockAppointmentRepo.save.mockImplementation(
        async (appointment) =>
          Object.assign(appointment, { id: 1 }),
      );

      await service.create(validDto, 7);

      expect(mockAppointmentRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          updated_by: 7,
          comment: null,
          status: AppointmentStatus.PENDING,
        }),
      );
    });

    it('должен игнорировать status и updated_by из тела запроса', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockImplementation(
        (data) => Object.assign(new Appointment(), data),
      );
      mockAppointmentRepo.save.mockImplementation(
        async (appointment) =>
          Object.assign(appointment, { id: 1 }),
      );

      await service.create(
        { ...validDto, status: 'confirmed', updated_by: 999 } as any,
        7,
      );

      expect(mockAppointmentRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          status: AppointmentStatus.PENDING,
          updated_by: 7,
        }),
      );
    });

    it('должен выбросить 409, если БД вернула конфликт уникальности', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockImplementation(
        (data) => Object.assign(new Appointment(), data),
      );
      mockAppointmentRepo.save.mockRejectedValue({ code: '23505' });

      await expect(
        service.create(validDto, 1),
      ).rejects.toThrow('Врач или пациент уже занят в выбранное время');

      expect(mockAppointmentRepo.save).toHaveBeenCalledTimes(1);
    });

    it('выбрасывает 500 при другой ошибке БД', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), { id: 1 }),
      );
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockImplementation(
        (data) => Object.assign(new Appointment(), data),
      );
      mockAppointmentRepo.save.mockRejectedValue({ message: 'db' });

      await expect(
        service.create(validDto, 1),
      ).rejects.toThrow(InternalServerErrorException);

      expect(mockAppointmentRepo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('findAll', () => {
    it('должен вернуть все записи с врачом, пациентом и менеджером, по времени', async () => {
      const appointments = [
        Object.assign(new Appointment(), { id: 1 }),
      ];
      queryBuilder.getMany.mockResolvedValue(appointments);

      const result = await service.findAll({});

      expect(queryBuilder.leftJoinAndSelect).toHaveBeenCalledTimes(3);
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'a.visit_at',
        'ASC',
      );
      expect(result).toEqual({ success: true, data: appointments });
    });

    it('должен привести фильтры doctor_id, client_id, updated_by к числу', async () => {
      queryBuilder.getMany.mockResolvedValue([]);

      await service.findAll({
        doctor_id: '1',
        client_id: '2',
        updated_by: '3',
      } as any);

      expect(queryBuilder.where).toHaveBeenCalledWith({
        doctor_id: 1,
        client_id: 2,
        updated_by: 3,
      });
    });

    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(BadRequestException);

        expect(mockAppointmentRepo.delete).not.toHaveBeenCalled();
      },
    );

    it('должен фильтровать по статусу', async () => {
      queryBuilder.getMany.mockResolvedValue([]);

      await service.findAll({ status: 'confirmed' } as any);

      expect(queryBuilder.where).toHaveBeenCalledWith(
        expect.objectContaining({
          status: AppointmentStatus.CONFIRMED,
        }),
      );
    });

    it('должен выбросить 400, если статус недопустимый', async () => {
      await expect(
        service.findAll({ status: 'booked' } as any),
      ).rejects.toThrow('Недопустимый статус записи');
    });

    it('должен фильтровать по дате внутри суток', async () => {
      queryBuilder.getMany.mockResolvedValue([]);

      await service.findAll({ date: '2026-12-10' } as any);

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('a.visit_at'),
        expect.objectContaining({
          from: new Date('2026-12-10T00:00:00'),
          to: new Date('2026-12-11T00:00:00'),
        }),
      );
    });

    it('должен выбросить 400, если дата не в формате YYYY-MM-DD', async () => {
      await expect(
        service.findAll({ date: '10.12.2026' } as any),
      ).rejects.toThrow('date должен быть в формате YYYY-MM-DD');
    });

    it('выбрасывает 500 при другой ошибке БД', async () => {
      queryBuilder.getMany.mockRejectedValue(new Error('db'));

      await expect(
        service.findAll({}),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('update', () => {
    it.each([0, -1, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(mockAppointmentRepo.delete).not.toHaveBeenCalled();
      },
    );

    it('возвращает 404 если менеджер не найден', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен изменить статус', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        status: AppointmentStatus.PENDING,
      });
      mockAppointmentRepo.findOneBy.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.update(
        1,
        { status: AppointmentStatus.CONFIRMED } as any,
        7,
      );

      expect(mockAppointmentRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: AppointmentStatus.CONFIRMED,
        }),
      );
    });

    it('должен выбросить 400, если статус недопустимый', async () => {
      mockAppointmentRepo.findOneBy.mockResolvedValue(
        Object.assign(new Appointment(), { id: 1 }),
      );

      await expect(
        service.update(1, { status: 'booked' } as any, 7),
      ).rejects.toThrow('Недопустимый статус записи');

      expect(mockAppointmentRepo.save).not.toHaveBeenCalled();
    });

    it('должен изменить комментарий или очистить его через null', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        comment: 'старый',
      });
      mockAppointmentRepo.findOneBy.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.update(1, { comment: 'перезвонить' } as any, 7);
      expect(appointment.comment).toBe('перезвонить');

      await service.update(1, { comment: null } as any, 7);
      expect(appointment.comment).toBeNull();
    });

    it('должен выбросить 400, если comment не строка и не null', async () => {
      mockAppointmentRepo.findOneBy.mockResolvedValue(
        Object.assign(new Appointment(), { id: 1 }),
      );

      await expect(
        service.update(1, { comment: 123 } as any, 7),
      ).rejects.toThrow('comment должен быть строкой или null');
    });

    it('должен записать в updated_by id менеджера', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
      });
      mockAppointmentRepo.findOneBy.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.update(1, {} as any, 7);

      expect(appointment.updated_by).toBe(7);
    });

    it('не должен менять visit_at, doctor_id и client_id', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
        doctor_id: 1,
        client_id: 2,
      });
      mockAppointmentRepo.findOneBy.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.update(
        1,
        {
          visit_at: '2027-01-01T10:00:00Z',
          doctor_id: 99,
        } as any,
        7,
      );

      expect(appointment.visit_at).toEqual(
        new Date('2026-01-01T10:00:00Z'),
      );
      expect(appointment.doctor_id).toBe(1);
    });

    it('должен выбросить 500 при ошибке сохранения', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
      });
      mockAppointmentRepo.findOneBy.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.update(1, {} as any, 7),
      ).rejects.toThrow('Не удалось обновить запись');
    });
  });

  describe('updateManagerDetails', () => {
    beforeEach(() => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      );
      mockDoctorRepo.findBy.mockResolvedValue([
        Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
      ]);
    });

    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.updateManagerDetails(id, {} as any, 1),
        ).rejects.toThrow(BadRequestException);

        expect(mockAppointmentRepo.findOne).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить 404, если запись не найдена', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.updateManagerDetails(1, {} as any, 7),
      ).rejects.toThrow('Запись не найдена');
    });

    it('должен выбросить 400, если статус недопустимый', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(
        Object.assign(new Appointment(), { id: 1 }),
      );

      await expect(
        service.updateManagerDetails(
          1,
          { status: 'booked' } as any,
          7,
        ),
      ).rejects.toThrow('Недопустимый статус записи');
    });

    it('должен выбросить 400, если visit_at не дата', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(
        Object.assign(new Appointment(), { id: 1 }),
      );

      await expect(
        service.updateManagerDetails(
          1,
          { visit_at: 'не дата' } as any,
          7,
        ),
      ).rejects.toThrow('Некорректная дата visit_at');
    });

    it('должен перенести запись и поставить статус RESCHEDULED', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.updateManagerDetails(
        1,
        { visit_at: '2026-06-01T10:00:00Z' } as any,
        7,
      );

      expect(appointment.visit_at).toEqual(
        new Date('2026-06-01T10:00:00Z'),
      );
      expect(appointment.status).toBe(
        AppointmentStatus.RESCHEDULED,
      );
    });

    it('должен сохранить переданный статус при переносе', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.updateManagerDetails(
        1,
        {
          visit_at: '2026-06-01T10:00:00Z',
          status: AppointmentStatus.CONFIRMED,
        } as any,
        7,
      );

      expect(appointment.status).toBe(
        AppointmentStatus.CONFIRMED,
      );
    });

    it('не должен считать конфликтом саму переносимую запись', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 42,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.updateManagerDetails(
        42,
        { visit_at: '2026-06-01T10:00:00Z' } as any,
        7,
      );

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'appointment.id != :excludeId',
        { excludeId: 42 },
      );
    });

    it('должен выбросить 400, если нового времени нет в графике врача', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockScheduleRepo.findOne.mockResolvedValue(null);

      await expect(
        service.updateManagerDetails(
          1,
          { visit_at: '2026-06-01T10:00:00Z' } as any,
          7,
        ),
      ).rejects.toThrow(
        'Выбранное время отсутствует в графике врача',
      );
    });

    it('должен выбросить 409, если новое время занято', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(
        Object.assign(new Appointment(), { id: 99 }),
      );

      await expect(
        service.updateManagerDetails(
          1,
          { visit_at: '2026-06-01T10:00:00Z' } as any,
          7,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('не должен проверять слот, если время не меняется', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.updateManagerDetails(
        1,
        { status: AppointmentStatus.CONFIRMED } as any,
        7,
      );

      expect(mockScheduleRepo.findOne).not.toHaveBeenCalled();
    });

    it('должен обновить комментарий и updated_by', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockImplementation(
        async (a) => a,
      );

      await service.updateManagerDetails(
        1,
        { comment: 'перезвонить' } as any,
        7,
      );

      expect(appointment.comment).toBe('перезвонить');
      expect(appointment.updated_by).toBe(7);
    });

    it('должен выбросить 409, если БД вернула конфликт уникальности', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), { id: 1 }),
      );
      mockQueryGetOne.mockResolvedValue(null);
      mockAppointmentRepo.save.mockRejectedValue({
        code: '23505',
      });

      await expect(
        service.updateManagerDetails(
          1,
          { visit_at: '2026-06-01T10:00:00Z' } as any,
          7,
        ),
      ).rejects.toThrow(
        'Врач или пациент уже занят в выбранное время',
      );
    });

    it('выбрасывает 500 при другой ошибке БД', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        visit_at: new Date('2026-01-01T10:00:00Z'),
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);
      mockAppointmentRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.updateManagerDetails(
          1,
          { comment: 'x' } as any,
          7,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('remove', () => {
    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(mockAppointmentRepo.delete).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить 404, если запись не найдена', async () => {
      mockAppointmentRepo.delete.mockResolvedValue({ affected: 0 });

      await expect(
        service.remove(1),
      ).rejects.toThrow('Запись не найдена');
    });

    it('должен удалить запись', async () => {
      mockAppointmentRepo.delete.mockResolvedValue({ affected: 1 });

      const result = await service.remove(1);

      expect(result).toEqual({
        success: true,
        data: { message: 'Запись удалена' },
      });
    });

    it('выбрасывает 500 при другой ошибке БД', async () => {
      mockAppointmentRepo.delete.mockRejectedValue(
        new Error('db'),
      );

      await expect(
        service.remove(1),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('findOne', () => {
    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(BadRequestException);

        expect(mockAppointmentRepo.findOne).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить 404, если запись не найдена', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен вернуть запись по ID', async () => {
      const appointment = Object.assign(new Appointment(), {
        id: 1,
        doctor_id: 1,
        client_id: 1,
      });
      mockAppointmentRepo.findOne.mockResolvedValue(appointment);

      const result = await service.findOne(1);

      expect(result.success).toBe(true);
      expect(result.data.id).toBe(1);
    });
  });
});