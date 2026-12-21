
import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { DeleteResult } from 'typeorm';

import { UsersService } from '../src/users/users.service.js';
import { User } from '../src/users/user.entity.js';
import {
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';

const mockUserRepo = {
  save: jest.fn<(user: User) => Promise<User>>(),
  findOneBy: jest.fn<(criteria: { id: number }) => Promise<User | null>>(),
  find: jest.fn<() => Promise<User[]>>(),
  delete: jest.fn<(id: number) => Promise<DeleteResult>>(),
  create: jest.fn<(data: Partial<User>) => User>(),
};

const validData = {
  firstname: 'Иван',
  lastname: 'Иванов',
  age: 25,
  phone: '+79123456789',
  policy: '123456789012',
};

const createUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 1,
    firstname: 'Иван',
    lastname: 'Иванов',
    age: 25,
    phone: '+79123456789',
    policy: '123456789012',
    ...overrides,
  }) as User;

describe('UsersService', () => {
  let service: UsersService;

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

    mockUserRepo.create.mockImplementation((data) =>
      Object.assign(new User(), data),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбрасывать BadRequestException, если полис не состоит из 12 цифр', async () => {
      await expect(
        service.create({ ...validData, policy: '123' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбрасывать BadRequestException, если возраст отрицательный', async () => {
      await expect(
        service.create({ ...validData, age: -1 }),
      ).rejects.toThrow(BadRequestException);

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбрасывать BadRequestException, если имя содержит цифры', async () => {
      await expect(
        service.create({ ...validData, firstname: 'Иван1' }),
      ).rejects.toThrow(
        'Имя должно содержать только буквы',
      );

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен успешно создавать пользователя', async () => {
      const user = createUser();

      mockUserRepo.save.mockResolvedValue(user);

      const result = await service.create({ ...validData });

      expect(result).toEqual({
        success: true,
        data: user,
      });
      expect(mockUserRepo.create).toHaveBeenCalled();
      expect(mockUserRepo.save).toHaveBeenCalled();
    });

    it('должен выбрасывать BadRequestException, если фамилия содержит цифры', async () => {
      await expect(
        service.create({ ...validData, lastname: 'Иванов1' }),
      ).rejects.toThrow(
        'Фамилия должна содержать только буквы',
      );

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбрасывать BadRequestException, если фамилия содержит дефис', async () => {
      await expect(
        service.create({ ...validData, lastname: 'Иванов-Петров' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбрасывать BadRequestException, если возраст больше 150', async () => {
      await expect(
        service.create({ ...validData, age: 151 }),
      ).rejects.toThrow(
        'Возраст должен быть в диапазоне от 0 до 150',
      );

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it.each(['25.5', ' 25', 'abc'])(
      'должен выбрасывать BadRequestException для некорректного возраста: %s',
      async (age) => {
        await expect(
          service.create({ ...validData, age }),
        ).rejects.toThrow(
          'Возраст должен состоять только из цифр (без знаков и пробелов)',
        );

        expect(mockUserRepo.save).not.toHaveBeenCalled();
      },
    );

    it('должен принимать возраст в виде строки и преобразовывать его в число', async () => {
      mockUserRepo.save.mockImplementation(async (user) => user);

      await service.create({ ...validData, age: '25' } as any);

      expect(mockUserRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ age: 25 }),
      );
    });

    it('должен разрешать создание пользователя без телефона', async () => {
      mockUserRepo.save.mockImplementation(async (user) => user);

      const dataWithoutPhone = { ...validData };
      delete (dataWithoutPhone as Partial<typeof validData>).phone;

      const result = await service.create(dataWithoutPhone);

      expect(result.success).toBe(true);
      expect(mockUserRepo.save).toHaveBeenCalled();
    });

    it('должен разрешать создание пользователя с phone равным null', async () => {
      mockUserRepo.save.mockImplementation(async (user) => user);

      const result = await service.create({
        ...validData,
        phone: null,
      });

      expect(result.success).toBe(true);
      expect(mockUserRepo.save).toHaveBeenCalled();
    });

    it.each(['123', 'abc1234567', 123456789])(
      'должен выбрасывать BadRequestException для некорректного телефона: %s',
      async (phone) => {
        await expect(
          service.create({ ...validData, phone }),
        ).rejects.toThrow(BadRequestException);

        expect(mockUserRepo.save).not.toHaveBeenCalled();
      },
    );

    it('должен нормализовать телефон перед сохранением', async () => {
      mockUserRepo.save.mockImplementation(async (user) => user);

      await service.create({
        ...validData,
        phone: '+7 (912) 345-67-89',
      });

      expect(mockUserRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: '+79123456789',
        }),
      );
    });

    it('должен выбрасывать BadRequestException, если полис содержит буквы', async () => {
      await expect(
        service.create({
          ...validData,
          policy: '12345678901a',
        }),
      ).rejects.toThrow(
        'Полис ОМС должен состоять ровно из 12 цифр',
      );

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбрасывать BadRequestException при дублировании полиса или телефона', async () => {
      mockUserRepo.save.mockRejectedValue({ code: '23505' });

      await expect(
        service.create({ ...validData }),
      ).rejects.toThrow(
        'Пользователь с таким полисом или номером телефона уже существует',
      );
    });

    it('должен выбрасывать InternalServerErrorException при ошибке базы данных', async () => {
      mockUserRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.create({ ...validData }),
      ).rejects.toThrow(
        'Не удалось сохранить пользователя из-за сбоя сервера',
      );
    });

    it.each([0, 150])(
      'должен разрешать создание пользователя с возрастом %i',
      async (age) => {
        mockUserRepo.save.mockImplementation(async (user) => user);

        const result = await service.create({
          ...validData,
          age,
        });

        expect(result.success).toBe(true);
        expect(mockUserRepo.save).toHaveBeenCalled();
      },
    );
  });

  describe('findAll', () => {
    it('должен возвращать список пользователей', async () => {
      const users = [createUser(), createUser({ id: 2 })];

      mockUserRepo.find.mockResolvedValue(users);

      const result = await service.findAll();

      expect(result).toEqual({
        success: true,
        data: users,
      });
      expect(mockUserRepo.find).toHaveBeenCalled();
    });

    it('должен выбрасывать InternalServerErrorException при ошибке базы данных', async () => {
      mockUserRepo.find.mockRejectedValue(new Error('db'));

      await expect(service.findAll()).rejects.toThrow(
        'Не удалось получить список пользователей',
      );
    });
  });

  describe('findOne', () => {
    it('должен выбрасывать BadRequestException, если ID равен NaN', async () => {
      await expect(
        service.findOne(NaN),
      ).rejects.toThrow(BadRequestException);

      expect(mockUserRepo.findOneBy).not.toHaveBeenCalled();
    });

    it('должен выбрасывать NotFoundException, если пользователь не найден', async () => {
      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow(
        'Пользователь с таким ID не найден',
      );

      expect(mockUserRepo.findOneBy).toHaveBeenCalledWith({ id: 1 });
    });

    it.each([0, -1])(
      'должен выбрасывать BadRequestException, если ID равен %i',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(
          'ID должен быть положительным числом',
        );

        expect(mockUserRepo.findOneBy).not.toHaveBeenCalled();
      },
    );

    it('должен возвращать пользователя по ID', async () => {
      const user = createUser();

      mockUserRepo.findOneBy.mockResolvedValue(user);

      const result = await service.findOne(1);

      expect(result).toEqual({
        success: true,
        data: user,
      });
      expect(mockUserRepo.findOneBy).toHaveBeenCalledWith({ id: 1 });
    });
  });

  describe('update', () => {
    it.each([NaN, 0, -1])(
      'должен выбрасывать BadRequestException для некорректного ID: %s',
      async (id) => {
        await expect(
          service.update(id, { age: 30 }),
        ).rejects.toThrow(BadRequestException);

        expect(mockUserRepo.findOneBy).not.toHaveBeenCalled();
      },
    );

    it('должен выбрасывать NotFoundException, если пользователь не найден', async () => {
      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.update(1, { age: 30 }),
      ).rejects.toThrow('Пользователь не найден');

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен обновлять только переданные поля', async () => {
      const user = createUser();

      mockUserRepo.findOneBy.mockResolvedValue(user);
      mockUserRepo.save.mockImplementation(async (savedUser) => savedUser);

      const result = await service.update(1, { age: '30' });

      expect(mockUserRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          firstname: 'Иван',
          lastname: 'Иванов',
          age: 30,
          phone: '+79123456789',
          policy: '123456789012',
        }),
      );

      expect(result.success).toBe(true);
      expect(result.data.age).toBe(30);
    });

    it('должен проверять объединённые данные перед обновлением', async () => {
      const user = createUser();

      mockUserRepo.findOneBy.mockResolvedValue(user);

      await expect(
        service.update(1, { policy: '123' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockUserRepo.save).not.toHaveBeenCalled();
    });

    it('должен нормализовать телефон при обновлении', async () => {
      const user = createUser();

      mockUserRepo.findOneBy.mockResolvedValue(user);
      mockUserRepo.save.mockImplementation(async (savedUser) => savedUser);

      await service.update(1, {
        phone: '+7 (912) 345-67-89',
      });

      expect(mockUserRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: '+79123456789',
        }),
      );
    });

    it('должен выбрасывать BadRequestException при дублировании полиса или телефона', async () => {
      const user = createUser();

      mockUserRepo.findOneBy.mockResolvedValue(user);
      mockUserRepo.save.mockRejectedValue({ code: '23505' });

      await expect(
        service.update(1, { age: 30 }),
      ).rejects.toThrow(
        'Пользователь с таким полисом или номером телефона уже существует',
      );
    });

    it('должен выбрасывать InternalServerErrorException при ошибке базы данных', async () => {
      const user = createUser();

      mockUserRepo.findOneBy.mockResolvedValue(user);
      mockUserRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.update(1, { age: 30 }),
      ).rejects.toThrow(
        'Не удалось обновить пользователя из-за сбоя сервера',
      );
    });
  });

  describe('remove', () => {
    it('должен выбрасывать NotFoundException, если пользователь не найден', async () => {
      mockUserRepo.delete.mockResolvedValue({
        raw: [],
        affected: 0,
      });

      await expect(
        service.remove(1),
      ).rejects.toThrow('Пользователь не найден');
    });

    it.each([NaN, 0, -1])(
      'должен выбрасывать BadRequestException для некорректного ID: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(mockUserRepo.delete).not.toHaveBeenCalled();
      },
    );

    it('должен успешно удалять пользователя', async () => {
      mockUserRepo.delete.mockResolvedValue({
        raw: [],
        affected: 1,
      });

      const result = await service.remove(1);

      expect(result).toEqual({
        success: true,
        data: {
          message: 'Пользователь удален',
        },
      });

      expect(mockUserRepo.delete).toHaveBeenCalledWith(1);
    });

    it('должен выбрасывать BadRequestException, если пользователь связан с записями на приём', async () => {
      mockUserRepo.delete.mockRejectedValue({ code: '23503' });

      await expect(
        service.remove(1),
      ).rejects.toThrow(
        'Нельзя удалить пациента: у него есть записи на приём',
      );
    });

    it('должен выбрасывать InternalServerErrorException при другой ошибке базы данных', async () => {
      mockUserRepo.delete.mockRejectedValue(new Error('db'));

      await expect(
        service.remove(1),
      ).rejects.toThrow(
        'Не удалось удалить пользователя из-за сбоя сервера',
      );
    });
  });
});
