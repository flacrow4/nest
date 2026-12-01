
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ScheduleService } from '../src/schedule/schedule.service.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { BadRequestException, ConflictException } from '@nestjs/common';

describe('ScheduleService', () => {
  let service: ScheduleService;

  const createSchedule = (data: Partial<Schedule> = {}): Schedule =>
    Object.assign(new Schedule(), {
      id: 1,
      doctor_id: 1,
      work_schedule: new Date('2026-01-01T10:00:00.000Z'),
      doctor: null,
      ...data,
    });

  const mockScheduleRepo = {
    save: jest.fn<(...args: unknown[]) => Promise<Schedule>>(),
    findOne: jest.fn<(...args: unknown[]) => Promise<Schedule | null>>(),
    find: jest.fn<() => Promise<Schedule[]>>(),
    create: jest.fn<(...args: unknown[]) => Schedule>(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        {
          provide: getRepositoryToken(Schedule),
          useValue: mockScheduleRepo,
        },
      ],
    }).compile();

    service = module.get<ScheduleService>(ScheduleService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбросить 400, если не передан doctor_id', async () => {
      await expect(
        service.create({ work_schedule: '2026-01-01' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409 Conflict, если у врача уже есть график на это время', async () => {
      const data = {
        doctor_id: 1,
        work_schedule: '2026-01-01T10:00:00.000Z',
      };

      mockScheduleRepo.findOne.mockResolvedValue(createSchedule());

      await expect(service.create(data))
        .rejects.toThrow(ConflictException);
    });

    it('должен успешно создать график', async () => {
      const data = {
        doctor_id: 1,
        work_schedule: '2026-01-01T10:00:00.000Z',
      };

      mockScheduleRepo.findOne.mockResolvedValue(null);
      mockScheduleRepo.create.mockReturnValue(
        createSchedule({
          doctor_id: data.doctor_id,
          work_schedule: new Date(data.work_schedule),
        }),
      );
      mockScheduleRepo.save.mockResolvedValue(
        createSchedule({
          doctor_id: data.doctor_id,
          work_schedule: new Date(data.work_schedule),
        }),
      );

      const result = await service.create(data);

      expect(result.success).toBe(true);
      expect(mockScheduleRepo.save).toHaveBeenCalled();
    });
  });
});
