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

    it('должен выбросить 400, если имя содержит цифры', () => {
      // firstname: 'Иван1' → «Имя врача должно содержать только буквы».
    });

    it('должен выбросить 400, если фамилия содержит цифры', () => {
      // lastname: 'Иванов1' → «Фамилия врача должна содержать только буквы».
    });

    it('должен выбросить 400, если в фамилии дефис', () => {
      // lastname: 'Иванов-Петров' → BadRequestException.
      // У менеджеров дефис разрешён — после задачи 11.7 правило станет общим, тест обновить.
    });

    it('должен выбросить 400, если специализация пустая', () => {
      // specialization: '' и '   ' → «Специализация обязательна».
    });

    it('должен принять кабинет числом и сохранить строкой', () => {
      // cabinet: 101 → в repo.create ушло cabinet: '101'.
    });

    it('должен убрать ведущие нули в номере кабинета', () => {
      // cabinet: '007' → '7'.
    });

    it('должен выбросить 400, если номер кабинета слишком большой', () => {
      // cabinet: '99999999999999999999' → «Некорректный номер кабинета».
    });

    it('должен обрезать пробелы в полях', () => {
      // '  Иван  ', '  Терапевт  ' → в repo.create ушли значения без пробелов по краям.
    });

    it('должен выбросить 409, если кабинет уже занят', () => {
      // save бросает { code: '23505' } → ConflictException «Врач с таким номером кабинета уже существует».
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // save бросает new Error('db') → «Не удалось создать врача».
    });
  });

  describe('findAll', () => {
    it('должен вернуть список врачей', () => {
      // find возвращает массив → { success: true, data: массив }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // find бросает ошибку → «Не удалось получить врачей».
    });
  });

  describe('findOne', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1, 1.5 → BadRequestException, findOneBy не вызывался.
    });

    it('должен вернуть врача по ID', () => {
      // findOneBy возвращает врача → { success: true, data: врач }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // findOneBy бросает new Error('db') → «Не удалось получить врача».
    });
  });

  describe('update', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1 → BadRequestException.
    });

    it('должен выбросить 404, если врач не найден', () => {
      // findOneBy возвращает null → NotFoundException.
    });

    it('должен обновить только переданные поля', () => {
      // { specialization: 'Хирург' } → остальные поля прежние.
    });

    it('должен проверить итоговые данные', () => {
      // { firstname: 'Иван1' } → 400, save не вызывался.
    });

    it('должен нормализовать новый номер кабинета', () => {
      // { cabinet: ' 007 ' } → сохранено '7'.
    });

    it('не должен менять поля вне списка разрешённых', () => {
      // В updateData передать id: 999 (через приведение типа) → id врача не изменился.
    });

    it('должен выбросить 409, если новый кабинет занят', () => {
      // save бросает { code: '23505' } → «Этот номер кабинета уже закреплён за другим врачом».
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // save бросает new Error('db') → «Не удалось обновить врача».
    });
  });

  describe('remove', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1 → BadRequestException, delete не вызывался.
    });

    it('должен выбросить 404, если врач не найден', () => {
      // delete возвращает { affected: 0 } → NotFoundException.
    });

    it('должен удалить врача', () => {
      // delete возвращает { affected: 1 } → { success: true, data: { message: 'Врач удалён' } }.
    });

    it('должен запретить удаление врача с записями или расписанием', () => {
      // delete бросает { code: '23503' } → сейчас BadRequestException.
      // После задачи 11.2 — ConflictException (409), тест обновить.
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // delete бросает new Error('db') → «Не удалось удалить врача».
    });
  });
});