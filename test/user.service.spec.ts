
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UsersService } from '../src/users/users.service.js';
import { User } from '../src/users/user.entity.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;

  const createUser = (data: Partial<User> = {}): User =>
    Object.assign(new User(), {
      id: 1,
      firstname: 'Иван',
      lastname: 'Иванов',
      age: 25,
      policy: '123456789012',
      created_at: new Date(),
      appointments: [],
      ...data,
    });

  const mockUserRepo = {
    save: jest.fn<(...args: unknown[]) => Promise<User>>(),
    findOneBy: jest.fn<(...args: unknown[]) => Promise<User | null>>(),
    find: jest.fn<() => Promise<User[]>>(),
    delete: jest.fn<() => Promise<{ affected: number | null }>>(),
    create: jest.fn<(...args: unknown[]) => User>(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбросить 400, если полис не из 12 цифр', async () => {
      const invalidData = {
        firstname: 'Иван',
        lastname: 'Иванов',
        age: 25,
        policy: '123',
      };

      await expect(service.create(invalidData))
        .rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если возраст отрицательный', async () => {
      const invalidData = {
        firstname: 'Иван',
        lastname: 'Иванов',
        age: -5,
        policy: '123456789012',
      };

      await expect(service.create(invalidData))
        .rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если имя содержит цифры', async () => {
      const invalidData = {
        firstname: 'Иван123',
        lastname: 'Иванов',
        age: 25,
        policy: '123456789012',
      };

      await expect(service.create(invalidData))
        .rejects.toThrow(BadRequestException);
    });

    it('должен успешно создать пользователя', async () => {
      const validData = {
        firstname: 'Иван',
        lastname: 'Иванов',
        age: 25,
        policy: '123456789012',
      };

      mockUserRepo.create.mockReturnValue(createUser(validData));
      mockUserRepo.save.mockResolvedValue(createUser(validData));

      const result = await service.create(validData);

      expect(result.success).toBe(true);
      expect(mockUserRepo.save).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('должен выбросить 400, если ID не число', async () => {
      await expect(service.findOne(NaN))
        .rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пользователь не найден', async () => {
      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(service.findOne(1))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('должен выбросить 404, если удаляемого пользователя нет', async () => {
      mockUserRepo.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove(1))
        .rejects.toThrow(NotFoundException);
    });
  });
});
