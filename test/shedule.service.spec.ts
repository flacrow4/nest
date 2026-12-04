import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ScheduleService } from '../src/schedule/schedule.service.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { BadRequestException, ConflictException } from '@nestjs/common';

const mockAppointmentRepo = { findOne: jest.fn<() => Promise<Appointment | null>>() };
const mockDoctorRepo = { findOneBy: jest.fn<() => Promise<Doctor | null>>() };
const mockScheduleRepo = {
  save: jest.fn<(schedule: Schedule) => Promise<Schedule>>(),
  findOne: jest.fn<() => Promise<Schedule | null>>(),
  find: jest.fn<() => Promise<Schedule[]>>(),
  create: jest.fn<(data: Partial<Schedule>) => Schedule>(),
};

describe('ScheduleService', () => {
  let service: ScheduleService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        { provide: getRepositoryToken(Schedule), useValue: mockScheduleRepo },
        { provide: getRepositoryToken(Appointment), useValue: mockAppointmentRepo },
        { provide: getRepositoryToken(Doctor), useValue: mockDoctorRepo },
      ],
    }).compile();
    service = module.get<ScheduleService>(ScheduleService);
    mockDoctorRepo.findOneBy.mockResolvedValue(Object.assign(new Doctor(), { id: 1 }));
    mockAppointmentRepo.findOne.mockResolvedValue(null);
  });

  afterEach(() => { jest.clearAllMocks(); });

  describe('create', () => {
    it('должен выбросить 400, если не передан doctor_id', async () => {
      await expect(service.create({ work_schedule: '2026-01-01' })).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409 Conflict, если у врача уже есть график на это время', async () => {
      const data = { doctor_id: 1, work_schedule: '2026-01-01T10:00:00.000Z' };
      mockScheduleRepo.findOne.mockResolvedValue(Object.assign(new Schedule(), { id: 1 }));
      await expect(service.create(data)).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать график', async () => {
      const data = { doctor_id: 1, work_schedule: '2026-01-01T10:00:00.000Z' };
      mockScheduleRepo.findOne.mockResolvedValue(null);
      mockScheduleRepo.create.mockReturnValue(Object.assign(new Schedule(), { ...data, work_schedule: new Date(data.work_schedule) }));
      mockScheduleRepo.save.mockResolvedValue(Object.assign(new Schedule(), { id: 1, ...data, work_schedule: new Date(data.work_schedule) }));

      const result = await service.create(data);
      expect(result.success).toBe(true);
    });
  });
});