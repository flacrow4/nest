import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppointmentService } from './appointment.service';
import { Appointment } from './appointment.entity';
import { Doctor } from '../doctor/doctor.entity';
import { User } from '../users/user.entity';
import { Schedule } from '../schedule/schedule.entity';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';

describe('AppointmentService', () => {
  let service: AppointmentService;

  const mockAppointmentRepo = { save: jest.fn(), findOne: jest.fn(), create: jest.fn() };
  const mockDoctorRepo = { findOneBy: jest.fn(), findBy: jest.fn() };
  const mockUserRepo = { findOneBy: jest.fn() };
  const mockScheduleRepo = { findOne: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentService,
        { provide: getRepositoryToken(Appointment), useValue: mockAppointmentRepo },
        { provide: getRepositoryToken(Doctor), useValue: mockDoctorRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(Schedule), useValue: mockScheduleRepo },
      ],
    }).compile();

    service = module.get<AppointmentService>(AppointmentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('должен выбросить NotFoundException, если врач не найден', async () => {
    mockDoctorRepo.findOneBy.mockResolvedValue(null);
    await expect(service.create({ doctor_id: 1, client_id: 1, visit_at: '2026-01-01' }))
      .rejects.toThrow(NotFoundException);
  });

  it('должен выбросить BadRequestException, если нет visit_at', async () => {
    await expect(service.create({ doctor_id: 1, client_id: 1 }))
      .rejects.toThrow(BadRequestException);
  });

  it('должен успешно создать запись', async () => {
    mockDoctorRepo.findOneBy.mockResolvedValue({ id: 1, cabinet: '101' });
    mockUserRepo.findOneBy.mockResolvedValue({ id: 1 });
    mockScheduleRepo.findOne.mockResolvedValue({ id: 1 });
    mockAppointmentRepo.findOne.mockResolvedValue(null);
    mockDoctorRepo.findBy.mockResolvedValue([]);

    mockAppointmentRepo.create.mockReturnValue({ id: 1 });
    mockAppointmentRepo.save.mockResolvedValue({ id: 1, status: 'booked' });

    const result = await service.create({ doctor_id: 1, client_id: 1, visit_at: '2026-01-01', status: 'booked' });
    expect(result.success).toBe(true);
  });
});