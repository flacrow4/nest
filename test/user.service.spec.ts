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
  });

  describe('findOne', () => {
    it('должен выбросить 400, если ID не число', async () => {
      await expect(service.findOne(Number.NaN)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пользователь не найден', async () => {
      mockUserRepo.findOneBy.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('должен выбросить 404, если удаляемого пользователя нет', async () => {
      mockUserRepo.delete.mockResolvedValue({ raw: [], affected: 0 });
      await expect(service.remove(1)).rejects.toThrow(NotFoundException);
    });
  });
});