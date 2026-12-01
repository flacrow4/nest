
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { AppointmentService } from '../src/appointment/appointment.service.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { User } from '../src/users/user.entity.js';
import { Schedule } from '../src/schedule/schedule.entity.js';

import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

describe('AppointmentService', () => {
  let service: AppointmentService;

  const createDoctor = (data: Partial<Doctor> = {}): Doctor =>
    Object.assign(new Doctor(), {
      id: 1,
      firstname: 'Иван',
      lastname: 'Иванов',
      specialization: 'Терапевт',
      cabinet: '101',
      schedules: [],
      appointments: [],
      ...data,
    });

  const createUser = (data: Partial<User> = {}): User =>
    Object.assign(new User(), {
      id: 1,
      firstname: 'Петр',
      lastname: 'Петров',
      age: 30,
      policy: '123456789012',
      created_at: new Date(),
      appointments: [],
      ...data,
    });

  const createSchedule = (data: Partial<Schedule> = {}): Schedule =>
    Object.assign(new Schedule(), {
      id: 1,
      doctor_id: 1,
      work_schedule: new Date('2026-01-01T10:00:00.000Z'),
      doctor: null,
      ...data,
    });

  const createAppointment = (
    data: Partial<Appointment> = {},
  ): Appointment =>
    Object.assign(new Appointment(), {
      id: 1,
      doctor_id: 1,
      client_id: 1,
      visit_at: new Date('2026-01-01T10:00:00.000Z'),
      status: 'booked',
      doctor: null,
      patient: null,
      ...data,
    });

  const mockAppointmentRepo = {
    save: jest.fn<(...args: unknown[]) => Promise<Appointment>>(),
    findOne: jest.fn<(...args: unknown[]) => Promise<Appointment | null>>(),
    findOneBy: jest.fn<(...args: unknown[]) => Promise<Appointment | null>>(),
    create: jest.fn<(...args: unknown[]) => Appointment>(),
    delete: jest.fn<() => Promise<{ affected: number | null }>>(),
  };

  const mockDoctorRepo = {
    findOneBy: jest.fn<(...args: unknown[]) => Promise<Doctor | null>>(),
    findBy: jest.fn<(...args: unknown[]) => Promise<Doctor[]>>(),
  };

  const mockUserRepo = {
    findOneBy: jest.fn<(...args: unknown[]) => Promise<User | null>>(),
  };

  const mockScheduleRepo = {
    findOne: jest.fn<(...args: unknown[]) => Promise<Schedule | null>>(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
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
      ],
    }).compile();

    service = module.get<AppointmentService>(AppointmentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create({
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если нет visit_at', async () => {
      await expect(
        service.create({
          doctor_id: 1,
          client_id: 1,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пациент не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(createDoctor());
      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create({
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если врач не работает в это время', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(createDoctor());
      mockUserRepo.findOneBy.mockResolvedValue(createUser());
      mockScheduleRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create({
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409, если врач занят', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(createDoctor());
      mockUserRepo.findOneBy.mockResolvedValue(createUser());
      mockScheduleRepo.findOne.mockResolvedValue(createSchedule());

      mockAppointmentRepo.findOne.mockResolvedValue(
        createAppointment({ id: 99 }),
      );

      await expect(
        service.create({
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать запись', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(createDoctor());
      mockUserRepo.findOneBy.mockResolvedValue(createUser());
      mockScheduleRepo.findOne.mockResolvedValue(createSchedule());

      mockAppointmentRepo.findOne.mockResolvedValue(null);

      mockDoctorRepo.findBy.mockResolvedValue([
        createDoctor(),
      ]);

      mockAppointmentRepo.create.mockReturnValue(
        createAppointment(),
      );

      mockAppointmentRepo.save.mockResolvedValue(
        createAppointment(),
      );

      const result = await service.create({
        doctor_id: 1,
        client_id: 1,
        visit_at: '2026-01-01',
        status: 'booked',
      });

      expect(result.success).toBe(true);
      expect(mockAppointmentRepo.save).toHaveBeenCalled();
    });
  });

  describe('findOne, update, remove', () => {
    it('findOne: некорректный id -> 400', async () => {
      await expect(service.findOne(NaN))
        .rejects.toThrow(BadRequestException);
    });

    it('findOne: записи нет -> 404', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne(1))
        .rejects.toThrow(NotFoundException);
    });
  });
});
