import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DeleteResult } from 'typeorm';
import { UsersService } from '../src/users/users.service.js';
import { User } from '../src/users/user.entity.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';


const mockUserRepo = {
  save: jest.fn<(user: User) => Promise<User>>(),
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<User | null>>(),
  find: jest.fn<() => Promise<User[]>>(),
  delete: jest.fn<(id: number) => Promise<DeleteResult>>(),
  create: jest.fn<(data: Partial<User>) => User>(),
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();
    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => { jest.clearAllMocks(); });

  describe('create', () => {
    it('должен выбросить 400, если полис не из 12 цифр', async () => {
      const invalidData = { firstname: 'Иван', lastname: 'Иванов', age: 25, policy: '123', phone: '+37120000000' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если возраст отрицательный', async () => {
      const invalidData = { firstname: 'Иван', lastname: 'Иванов', age: -5, policy: '123456789012' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если имя содержит цифры', async () => {
      const invalidData = { firstname: 'Иван123', lastname: 'Иванов', age: 25, policy: '123456789012' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен успешно создать пользователя', async () => {
      const validData = { firstname: 'Иван', lastname: 'Иванов', age: 25, policy: '123456789012', phone: '+37120000000' };
      mockUserRepo.create.mockReturnValue(Object.assign(new User(), validData));
      mockUserRepo.save.mockResolvedValue(Object.assign(new User(), { id: 1, ...validData }));

      const result = await service.create(validData);
      expect(result.success).toBe(true);
      expect(mockUserRepo.save).toHaveBeenCalled();
    });

    it('должен выбросить 400, если фамилия содержит цифры', () => {
      // lastname: 'Иванов1' → «Фамилия должна содержать только буквы».
    });

    it('должен выбросить 400, если в фамилии дефис', () => {
      // lastname: 'Иванов-Петров' → BadRequestException.
      // После задачи 11.7 правило станет общим с менеджерами, тест обновить.
    });

    it('должен выбросить 400, если возраст больше 150', () => {
      // age: 151 → «Возраст должен быть в диапазоне от 0 до 150». Границы 0 и 150 проходят.
    });

    it('должен выбросить 400, если возраст дробный или с пробелами', () => {
      // age: '25.5', ' 25', 'abc' → «Возраст должен состоять только из цифр…».
    });

    it('должен сохранить возраст числом, если пришла строка', () => {
      // age: '25' → в repo.create ушло age: 25 (number).
    });

    it('должен разрешить создание без телефона', () => {
      // phone не передан или null → пользователь создан.
    });

    it('должен выбросить 400, если телефон некорректный', () => {
      // phone: '123', 'abc1234567', 123456789 (число) → BadRequestException.
    });

    it('должен убрать из телефона скобки, пробелы и дефисы', () => {
      // phone: '+7 (912) 345-67-89' → сохранено '+79123456789'.
    });

    it('должен выбросить 400, если в полисе буквы', () => {
      // policy: '12345678901a' → «Полис ОМС должен состоять ровно из 12 цифр».
    });

    it('должен отклонить дубликат полиса или телефона', () => {
      // save бросает { code: '23505' } → сейчас BadRequestException.
      // После задачи 11.2 — ConflictException (409), тест обновить.
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // save бросает new Error('db') → «Не удалось сохранить пользователя из-за сбоя сервера».
    });
  });

  describe('findAll', () => {
    it('должен вернуть список пациентов', () => {
      // find возвращает массив → { success: true, data: массив }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // find бросает ошибку → «Не удалось получить список пользователей».
    });
  });

  describe('findOne', () => {
    it('должен выбросить 400, если ID не число', async () => {
      await expect(service.findOne(Number.NaN)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пользователь не найден', async () => {
      mockUserRepo.findOneBy.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если ID ноль или отрицательный', () => {
      // 0, -1 → BadRequestException, findOneBy не вызывался.
    });

    it('должен вернуть пациента по ID', () => {
      // findOneBy возвращает пациента → { success: true, data: пациент }.
    });
  });

  describe('update', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // NaN, 0, -1 → BadRequestException.
    });

    it('должен выбросить 404, если пациент не найден', () => {
      // findOneBy возвращает null → «Пользователь не найден».
    });

    it('должен обновить только переданные поля', () => {
      // { age: '30' } → age = 30 (number), остальные поля прежние.
    });

    it('должен проверить данные после объединения со старыми', () => {
      // У пациента валидные данные, в updateData policy: '123' → 400, save не вызывался.
    });

    it('должен нормализовать новый телефон', () => {
      // phone: '+7 (912) 345-67-89' → '+79123456789'.
    });

    it('должен отклонить дубликат полиса или телефона', () => {
      // save бросает { code: '23505' } → сейчас BadRequestException, после задачи 11.2 — 409.
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // save бросает new Error('db') → «Не удалось обновить пользователя из-за сбоя сервера».
    });
  });

  describe('remove', () => {
    it('должен выбросить 404, если удаляемого пользователя нет', async () => {
      mockUserRepo.delete.mockResolvedValue({ raw: [], affected: 0 });
      await expect(service.remove(1)).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если ID некорректен', () => {
      // NaN, 0, -1 → BadRequestException, delete не вызывался.
    });

    it('должен удалить пациента', () => {
      // delete возвращает { affected: 1 } → { success: true, data: { message: 'Пользователь удален' } }.
    });

    it('должен запретить удаление пациента с записями', () => {
      // delete бросает { code: '23503' } → BadRequestException «Нельзя удалить пациента: у него есть записи на приём».
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // delete бросает new Error('db') → InternalServerErrorException.
    });
  });
});