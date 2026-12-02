import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DeleteResult } from 'typeorm';
import { DoctorService } from '../src/doctor/doctor.service.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';

const mockDoctorRepo = {
  save: jest.fn<(doctor: Doctor) => Promise<Doctor>>(),
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<Doctor | null>>(),
  find: jest.fn<() => Promise<Doctor[]>>(),
  delete: jest.fn<(id: number) => Promise<DeleteResult>>(),
  create: jest.fn<(data: Partial<Doctor>) => Doctor>(),
};

describe('DoctorService', () => {
  let service: DoctorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DoctorService,
        { provide: getRepositoryToken(Doctor), useValue: mockDoctorRepo },
      ],
    }).compile();
    service = module.get<DoctorService>(DoctorService);
  });

  afterEach(() => { jest.clearAllMocks(); });

  describe('create', () => {
    it('должен выбросить 400, если в кабинете буквы', async () => {
      const invalidData = { firstname: 'Иван', lastname: 'Иванов', specialization: 'Терапевт', cabinet: '101A' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если кабинет отрицательный', async () => {
      const invalidData = { firstname: 'Иван', lastname: 'Иванов', specialization: 'Терапевт', cabinet: '-5' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен успешно создать врача', async () => {
      const validData = { firstname: 'Иван', lastname: 'Иванов', specialization: 'Терапевт', cabinet: '101' };
      const doctor = Object.assign(new Doctor(), validData);
      mockDoctorRepo.create.mockReturnValue(doctor);
      mockDoctorRepo.save.mockResolvedValue(Object.assign(new Doctor(), { id: 1, ...validData }));

      const result = await service.create(validData);
      expect(result.success).toBe(true);
    });
  });

  describe('findOne', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });
});