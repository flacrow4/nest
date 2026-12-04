import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppointmentService } from '../src/appointment/appointment.service.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { User } from '../src/users/user.entity.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

const mockAppointmentRepo = {
  save: jest.fn<(appointment: Appointment) => Promise<Appointment>>(),
  findOne: jest.fn<() => Promise<Appointment | null>>(),
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<Appointment | null>>(),
  create: jest.fn<(data: Partial<Appointment>) => Appointment>(),
  delete: jest.fn(),
};
const mockDoctorRepo = {
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<Doctor | null>>(),
  findBy: jest.fn<() => Promise<Doctor[]>>(),
};
const mockUserRepo = {
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<User | null>>(),
};
const mockScheduleRepo = {
  findOne: jest.fn<() => Promise<Schedule | null>>(),
};
const mockAdminUserRepo = {
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<AdminUser | null>>(),
};

describe('AppointmentService', () => {
  let service: AppointmentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentService,
        { provide: getRepositoryToken(Appointment), useValue: mockAppointmentRepo },
        { provide: getRepositoryToken(Doctor), useValue: mockDoctorRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(Schedule), useValue: mockScheduleRepo },
        { provide: getRepositoryToken(AdminUser), useValue: mockAdminUserRepo },
      ],
    }).compile();
    service = module.get<AppointmentService>(AppointmentService);
    mockAdminUserRepo.findOneBy.mockResolvedValue(Object.assign(new AdminUser(), { id: 1 }));

  });

  afterEach(() => { jest.clearAllMocks(); });

  describe('create', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);
      await expect(service.create({ doctor_id: 1, client_id: 1, admin_user_id: 1, visit_at: '2026-01-01' })).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если нет visit_at', async () => {
      await expect(service.create({ doctor_id: 1, client_id: 1 })).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пациент не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(Object.assign(new Doctor(), { id: 1 }));
      mockUserRepo.findOneBy.mockResolvedValue(null);
      await expect(service.create({ doctor_id: 1, client_id: 1, admin_user_id: 1, visit_at: '2026-01-01' })).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если врач не работает в это время', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(Object.assign(new Doctor(), { id: 1, cabinet: '101' }));
      mockUserRepo.findOneBy.mockResolvedValue(Object.assign(new User(), { id: 1 }));
      mockScheduleRepo.findOne.mockResolvedValue(null);
      await expect(service.create({ doctor_id: 1, client_id: 1, admin_user_id: 1, visit_at: '2026-01-01' })).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409, если врач занят', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(Object.assign(new Doctor(), { id: 1, cabinet: '101' }));
      mockUserRepo.findOneBy.mockResolvedValue(Object.assign(new User(), { id: 1 }));
      mockScheduleRepo.findOne.mockResolvedValue(Object.assign(new Schedule(), { id: 1 }));
      mockAppointmentRepo.findOne.mockResolvedValueOnce(Object.assign(new Appointment(), { id: 99 }));
      await expect(service.create({ doctor_id: 1, client_id: 1, admin_user_id: 1, visit_at: '2026-01-01' })).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать запись', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(Object.assign(new Doctor(), { id: 1, cabinet: '101' }));
      mockUserRepo.findOneBy.mockResolvedValue(Object.assign(new User(), { id: 1 }));
      mockScheduleRepo.findOne.mockResolvedValue(Object.assign(new Schedule(), { id: 1 }));
      mockAppointmentRepo.findOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);
      mockAppointmentRepo.create.mockReturnValue(Object.assign(new Appointment(), { id: 1 }));
      mockAppointmentRepo.save.mockResolvedValue(Object.assign(new Appointment(), { id: 1, status: 'booked' }));

      const result = await service.create({ doctor_id: 1, client_id: 1, admin_user_id: 1, visit_at: '2026-01-01', status: 'booked' });
      expect(result.success).toBe(true);
    });
  });

  describe('findOne', () => {
    it('должен выбросить 400, если ID некорректен', async () => {
      await expect(service.findOne(Number.NaN)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если запись не найдена', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });
});