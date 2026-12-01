
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DoctorService } from '../src/doctor/doctor.service.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('DoctorService', () => {
  let service: DoctorService;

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

  const mockDoctorRepo = {
    save: jest.fn<(...args: unknown[]) => Promise<Doctor>>(),
    findOneBy: jest.fn<(...args: unknown[]) => Promise<Doctor | null>>(),
    find: jest.fn<() => Promise<Doctor[]>>(),
    delete: jest.fn<() => Promise<{ affected: number | null }>>(),
    create: jest.fn<(...args: unknown[]) => Doctor>(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DoctorService,
        {
          provide: getRepositoryToken(Doctor),
          useValue: mockDoctorRepo,
        },
      ],
    }).compile();

    service = module.get<DoctorService>(DoctorService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбросить 400, если в кабинете буквы', async () => {
      const invalidData = {
        firstname: 'Иван',
        lastname: 'Иванов',
        specialization: 'Терапевт',
        cabinet: '101A',
      };

      await expect(service.create(invalidData))
        .rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если кабинет отрицательный', async () => {
      const invalidData = {
        firstname: 'Иван',
        lastname: 'Иванов',
        specialization: 'Терапевт',
        cabinet: '-5',
      };

      await expect(service.create(invalidData))
        .rejects.toThrow(BadRequestException);
    });

    it('должен успешно создать врача', async () => {
      const validData = {
        firstname: 'Иван',
        lastname: 'Иванов',
        specialization: 'Терапевт',
        cabinet: '101',
      };

      mockDoctorRepo.create.mockReturnValue(createDoctor(validData));
      mockDoctorRepo.save.mockResolvedValue(createDoctor(validData));

      const result = await service.create(validData);

      expect(result.success).toBe(true);
      expect(mockDoctorRepo.save).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(1))
        .rejects.toThrow(NotFoundException);
    });
  });
});
