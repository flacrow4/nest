
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { DeleteResult } from 'typeorm';
import { In, Not } from 'typeorm';

import { ScheduleService } from '../src/schedule/schedule.service.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { AppointmentStatus } from '../src/appointment/appointment-status.enum.js';

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';

const mockAppointmentRepo = {
  findOne: jest.fn<(options: any) => Promise<Appointment | null>>(),
};

const mockDoctorRepo = {
  findOneBy: jest.fn<(criteria: any) => Promise<Doctor | null>>(),
};

const mockQueryBuilder = {
  where: jest.fn<(condition: string, parameters?: any) => any>(),
  orderBy: jest.fn<(sort: string, order: 'ASC' | 'DESC') => any>(),
  getMany: jest.fn<() => Promise<Schedule[]>>(),
};

const mockScheduleRepo = {
  save: jest.fn<(schedule: Schedule) => Promise<Schedule>>(),
  findOne: jest.fn<(options: any) => Promise<Schedule | null>>(),
  find: jest.fn<(options?: any) => Promise<Schedule[]>>(),
  delete: jest.fn<(id: number) => Promise<DeleteResult>>(),
  create: jest.fn<(data: Partial<Schedule>) => Schedule>(),
  createQueryBuilder: jest.fn<(alias: string) => typeof mockQueryBuilder>(),
};

const createDoctor = (): Doctor =>
  Object.assign(new Doctor(), { id: 1 });

const createSchedule = (
  overrides: Partial<Schedule> = {},
): Schedule =>
  Object.assign(new Schedule(), {
    id: 1,
    doctor_id: 1,
    work_schedule: new Date('2026-01-01T10:00:00.000Z'),
    ...overrides,
  });

const createAppointment = (): Appointment =>
  Object.assign(new Appointment(), {
    id: 1,
    doctor_id: 1,
    status: AppointmentStatus.CONFIRMED,
    visit_at: new Date('2026-01-01T10:00:00.000Z'),
  });

describe('ScheduleService', () => {
  let service: ScheduleService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        {
          provide: getRepositoryToken(Schedule),
          useValue: mockScheduleRepo,
        },
        {
          provide: getRepositoryToken(Appointment),
          useValue: mockAppointmentRepo,
        },
        {
          provide: getRepositoryToken(Doctor),
          useValue: mockDoctorRepo,
        },
      ],
    }).compile();

    service = module.get<ScheduleService>(ScheduleService);

    mockDoctorRepo.findOneBy.mockResolvedValue(createDoctor());
    mockAppointmentRepo.findOne.mockResolvedValue(null);

    mockScheduleRepo.findOne.mockResolvedValue(null);
    mockScheduleRepo.find.mockResolvedValue([]);
    mockScheduleRepo.save.mockImplementation(async (schedule) => schedule);

    mockScheduleRepo.create.mockImplementation((data) =>
      Object.assign(new Schedule(), data),
    );

    mockQueryBuilder.where.mockReturnValue(mockQueryBuilder);
    mockQueryBuilder.orderBy.mockReturnValue(mockQueryBuilder);
    mockQueryBuilder.getMany.mockResolvedValue([]);

    mockScheduleRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбросить BadRequestException, если не передан doctor_id', async () => {
      await expect(
        service.create({
          work_schedule: '2026-01-01',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить ConflictException, если у врача уже есть график на это время', async () => {
      const data = {
        doctor_id: 1,
        work_schedule: '2026-01-01T10:00:00.000Z',
      };

      mockScheduleRepo.findOne.mockResolvedValue(createSchedule());

      await expect(
        service.create(data),
      ).rejects.toThrow(ConflictException);

      expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    });

    it('должен успешно создать график', async () => {
      const data = {
        doctor_id: 1,
        work_schedule: '2026-01-01T10:00:00.000Z',
      };

      const savedSchedule = createSchedule({
        work_schedule: new Date(data.work_schedule),
      });

      mockScheduleRepo.save.mockResolvedValue(savedSchedule);

      const result = await service.create(data);

      expect(result).toEqual({
        success: true,
        data: savedSchedule,
      });

      expect(mockScheduleRepo.create).toHaveBeenCalledWith({
        doctor_id: 1,
        work_schedule: new Date(data.work_schedule),
      });

      expect(mockScheduleRepo.save).toHaveBeenCalled();
    });

    it('должен выбросить BadRequestException, если work_schedule не передан', async () => {
      await expect(
        service.create({ doctor_id: 1 }),
      ).rejects.toThrow(
        'Укажите корректные дату и время work_schedule',
      );

      expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить BadRequestException, если work_schedule некорректен', async () => {
      await expect(
        service.create({
          doctor_id: 1,
          work_schedule: 'не дата',
        }),
      ).rejects.toThrow(
        'Укажите корректные дату и время work_schedule',
      );

      expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create({
          doctor_id: 1,
          work_schedule: '2026-01-01T10:00:00.000Z',
        }),
      ).rejects.toThrow('Врач не найден');

      expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить InternalServerErrorException при ошибке сохранения', async () => {
      mockScheduleRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.create({
          doctor_id: 1,
          work_schedule: '2026-01-01T10:00:00.000Z',
        }),
      ).rejects.toThrow('Не удалось создать слот расписания');
    });

    it('должен преобразовывать doctor_id из строки в число', async () => {
      await service.create({
        doctor_id: '1',
        work_schedule: '2026-01-01T10:00:00.000Z',
      });

      expect(mockDoctorRepo.findOneBy).toHaveBeenCalledWith({
        id: 1,
      });

      expect(mockScheduleRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          doctor_id: 1,
        }),
      );
    });

    it('должен отклонять некорректный doctor_id', async () => {
      await expect(
        service.create({
          doctor_id: 0,
          work_schedule: '2026-01-01T10:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockDoctorRepo.findOneBy).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('должен вернуть слоты с врачом, отсортированные по времени', async () => {
      const schedules = [
        createSchedule(),
        createSchedule({ id: 2 }),
      ];

      mockScheduleRepo.find.mockResolvedValue(schedules);

      const result = await service.findAll();

      expect(result).toEqual({
        success: true,
        data: schedules,
      });

      expect(mockScheduleRepo.find).toHaveBeenCalledWith({
        relations: {
          doctor: true,
        },
        order: {
          work_schedule: 'ASC',
        },
      });
    });

    it('должен выбросить InternalServerErrorException при ошибке БД', async () => {
      mockScheduleRepo.find.mockRejectedValue(new Error('db'));

      await expect(
        service.findAll(),
      ).rejects.toThrow('Не удалось получить графики');
    });
  });

  describe('findAvailable', () => {
    it.each(['abc', '0', '-1'])(
      'должен выбросить BadRequestException, если doctor_id некорректен: %s',
      async (doctorId) => {
        await expect(
          service.findAvailable(doctorId, '2026-12-10'),
        ).rejects.toThrow('Некорректный doctor_id');

        expect(mockScheduleRepo.createQueryBuilder).not.toHaveBeenCalled();
      },
    );

    it.each(['10.12.2026', '2026-1-1', undefined])(
      'должен выбросить BadRequestException, если date некорректен: %s',
      async (date) => {
        await expect(
          service.findAvailable('1', date as any),
        ).rejects.toThrow(
          'date должен быть в формате YYYY-MM-DD',
        );

        expect(mockScheduleRepo.createQueryBuilder).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить NotFoundException, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.findAvailable('1', '2026-12-10'),
      ).rejects.toThrow('Врач не найден');

      expect(mockScheduleRepo.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('должен искать слоты только внутри указанных суток', async () => {
      await service.findAvailable('1', '2026-12-10');

      expect(mockScheduleRepo.createQueryBuilder).toHaveBeenCalledWith('s');

      const whereCall = mockQueryBuilder.where.mock.calls[0];

      expect(whereCall?.[0]).toBe(
        's.doctor_id = :doctor_id AND s.work_schedule >= :from AND s.work_schedule < :to',
      );

      const parameters = whereCall?.[1];

      expect(parameters.doctor_id).toBe(1);
      expect(parameters.from.getTime()).toBe(
        new Date('2026-12-10T00:00:00').getTime(),
      );

      expect(parameters.to.getTime() - parameters.from.getTime()).toBe(
        86400000,
      );

      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        's.work_schedule',
        'ASC',
      );
    });

    it('должен исключить слоты, на которые есть активная запись', async () => {
      const firstSlot = createSchedule({
        id: 1,
        work_schedule: new Date('2026-12-10T09:00:00.000Z'),
      });

      const secondSlot = createSchedule({
        id: 2,
        work_schedule: new Date('2026-12-10T10:00:00.000Z'),
      });

      const thirdSlot = createSchedule({
        id: 3,
        work_schedule: new Date('2026-12-10T11:00:00.000Z'),
      });

      mockQueryBuilder.getMany.mockResolvedValue([
        firstSlot,
        secondSlot,
        thirdSlot,
      ]);

      mockAppointmentRepo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(createAppointment())
        .mockResolvedValueOnce(null);

      const result = await service.findAvailable(
        '1',
        '2026-12-10',
      );

      expect(result).toEqual({
        success: true,
        data: [firstSlot, thirdSlot],
      });

      expect(mockAppointmentRepo.findOne).toHaveBeenCalledTimes(3);
    });

    it('должен считать свободными слоты с отменённой или отклонённой записью', async () => {
      const slot = createSchedule();

      mockQueryBuilder.getMany.mockResolvedValue([slot]);

      await service.findAvailable('1', '2026-12-10');

      expect(mockAppointmentRepo.findOne).toHaveBeenCalledTimes(1);

      const options = mockAppointmentRepo.findOne.mock.calls[0]?.[0];

      expect(options.where.doctor_id).toBe(1);
      expect(options.where.visit_at).toEqual(slot.work_schedule);

      const status = options.where.status as any;

      expect(status).toBeInstanceOf(Not);
      expect(status._type).toBe('not');

      expect(status._value).toBeInstanceOf(In);
      expect(status._value._type).toBe('in');

      expect(status._value._value).toEqual([
        AppointmentStatus.CANCELLED,
        AppointmentStatus.DECLINED,
      ]);
    });

    it('должен вернуть пустой массив, если слотов нет', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      const result = await service.findAvailable(
        '1',
        '2026-12-10',
      );

      expect(result).toEqual({
        success: true,
        data: [],
      });

      expect(mockAppointmentRepo.findOne).not.toHaveBeenCalled();
    });

    it('должен выбросить InternalServerErrorException при ошибке БД', async () => {
      mockQueryBuilder.getMany.mockRejectedValue(new Error('db'));

      await expect(
        service.findAvailable('1', '2026-12-10'),
      ).rejects.toThrow(
        'Внутренняя ошибка при выполнении операции findAvailable',
      );
    });
  });

  describe('remove', () => {
    it.each([0, -1, NaN, 1.5])(
      'должен выбросить BadRequestException, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(mockScheduleRepo.delete).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить NotFoundException, если слот не найден', async () => {
      mockScheduleRepo.delete.mockResolvedValue({
        raw: [],
        affected: 0,
      });

      await expect(
        service.remove(1),
      ).rejects.toThrow('Слот расписания не найден');

      expect(mockScheduleRepo.delete).toHaveBeenCalledWith(1);
    });

    it('должен удалить слот', async () => {
      mockScheduleRepo.delete.mockResolvedValue({
        raw: [],
        affected: 1,
      });

      const result = await service.remove(1);

      expect(result).toEqual({
        success: true,
        data: {
          message: 'Слот удалён',
        },
      });

      expect(mockScheduleRepo.delete).toHaveBeenCalledWith(1);
    });

    it('должен выбросить InternalServerErrorException при ошибке БД', async () => {
      mockScheduleRepo.delete.mockRejectedValue(new Error('db'));

      await expect(
        service.remove(1),
      ).rejects.toThrow(
        'Внутренняя ошибка при выполнении операции remove',
      );
    });
  });
});
