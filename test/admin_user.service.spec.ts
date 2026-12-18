
import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from '@jest/globals';

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import { AdminUserService } from '../src/admin_user/admin_user.service.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';

describe('AdminUserService', () => {
  let service: AdminUserService;

  const repo = {
    create: jest.fn<
      (data: Partial<AdminUser>) => AdminUser
    >(),

    save: jest.fn<
      (entity: AdminUser) => Promise<AdminUser>
    >(),

    find: jest.fn<
      (options?: {
        select?: Record<string, boolean>;
      }) => Promise<AdminUser[]>
    >(),

    findOneBy: jest.fn<
      (criteria: { id: number }) => Promise<AdminUser | null>
    >(),

    findOne: jest.fn<
      (options: {
        where: { id: number };
        select?: Record<string, boolean>;
        relations?: { appointments: boolean };
      }) => Promise<AdminUser | null>
    >(),

    delete: jest.fn<
      (id: number) => Promise<{ affected?: number | null }>
    >(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminUserService,
        {
          provide: getRepositoryToken(AdminUser),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<AdminUserService>(AdminUserService);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // --------------------------------------------------
  // Базовые тесты
  // --------------------------------------------------

  it('создаёт менеджера', async () => {
    repo.create.mockImplementation((data) =>
      Object.assign(new AdminUser(), data),
    );

    repo.save.mockImplementation(async (entity) =>
      Object.assign(entity, { id: 1 }),
    );

    const result = await service.create({
      firstname: 'Анна',
      lastname: 'Иванова',
      email: 'anna@example.com',
      password: 'StrongPass123',
    });

    expect(result.success).toBe(true);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('не принимает пустое имя', async () => {
    await expect(
      service.create({
        firstname: '',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password: 'StrongPass123',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('возвращает 404 если менеджер не найден', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      service.findOne(1),
    ).rejects.toThrow(NotFoundException);
  });

  it('удаляет менеджера без загрузки связанных приёмов', async () => {
    repo.delete.mockResolvedValue({ affected: 1 });

    const result = await service.remove(1);

    expect(result.success).toBe(true);
    expect(repo.delete).toHaveBeenCalledWith(1);
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('возвращает 404 при удалении несуществующего менеджера', async () => {
    repo.delete.mockResolvedValue({ affected: 0 });

    await expect(
      service.remove(999),
    ).rejects.toThrow(NotFoundException);
  });

  // --------------------------------------------------
  // CREATE
  // --------------------------------------------------

  describe('create', () => {
    it('выбрасывает 400, если фамилия содержит цифры', async () => {
      const data = {
        firstname: 'Анна',
        lastname: 'Иванова1',
        email: 'anna@example.com',
        password: 'StrongPass123',
      };

      await expect(
        service.create(data),
      ).rejects.toThrow('Фамилия должно содержать только буквы');

      expect(repo.create).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('выбрасывает 400, если имя не строка', async () => {
      const invalidData = {
        firstname: 123,
        lastname: 'Иванова',
        email: 'anna@example.com',
        password: 'StrongPass123',
      } as any;

      await expect(
        service.create(invalidData),
      ).rejects.toThrow('Имя должно содержать только буквы');

      expect(repo.create).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('разрешает пробел и дефис в имени', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const result = await service.create({
        firstname: 'Анна-Мария',
        lastname: 'Иванова Петрова',
        email: 'anna@example.com',
        password: 'StrongPass123',
      });

      expect(result.success).toBe(true);
      expect(result.data.firstname).toBe('Анна-Мария');
      expect(result.data.lastname).toBe('Иванова Петрова');

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          firstname: 'Анна-Мария',
          lastname: 'Иванова Петрова',
        }),
      );

      expect(repo.save).toHaveBeenCalledTimes(1);
    });

    it('обрезает пробелы в имени и фамилии', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const result = await service.create({
        firstname: '  Анна  ',
        lastname: '  Иванова  ',
        email: 'anna@example.com',
        password: 'StrongPass123',
      });

      expect(result.success).toBe(true);
      expect(result.data.firstname).toBe('Анна');
      expect(result.data.lastname).toBe('Иванова');

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          firstname: 'Анна',
          lastname: 'Иванова',
        }),
      );
    });

    it('приводит email к нижнему регистру и обрезает пробелы', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const result = await service.create({
        firstname: 'Анна',
        lastname: 'Иванова',
        email: ' ANNA@Example.COM ',
        password: 'StrongPass123',
      });

      expect(result.success).toBe(true);

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'anna@example.com',
        }),
      );
    });

    it('выбрасывает 400, если email некорректный', async () => {
      const invalidData = {
        firstname: 'Иван',
        lastname: 'Иванова',
        email: 'anna@example',
        password: 'StrongPass123',
      };

      await expect(
        service.create(invalidData),
      ).rejects.toThrow('Укажите корректную электронную почту');

      expect(repo.create).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('выбрасывает 400, если email длиннее 320 символов', async () => {
      const email = 'a'.repeat(320) + '@example.com';

      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email,
          password: 'StrongPass123',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('выбрасывает 400, если пароль короче 8 или длиннее 128 символов', async () => {
      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: '1234567',
        }),
      ).rejects.toThrow(
        'Пароль должен содержать от 8 до 128 символов',
      );

      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: 'a'.repeat(129),
        }),
      ).rejects.toThrow(
        'Пароль должен содержать от 8 до 128 символов',
      );

      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const minResult = await service.create({
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password: '12345678',
      });

      expect(minResult.success).toBe(true);

      const maxResult = await service.create({
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password: 'a'.repeat(128),
      });

      expect(maxResult.success).toBe(true);
    });

    it('выбрасывает 400, если пароль не строка', async () => {
      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: 12345678 as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('сохраняет хэш пароля, а не сам пароль', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const password = 'StrongPass123';

      await service.create({
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password,
      });

      const createData = repo.create.mock.calls[0][0];

      expect(createData.password_hash).toBeDefined();
      expect(createData.password_hash).not.toBe(password);

      const passwordHash = createData.password_hash as string;
      const [salt, hash] = passwordHash.split(':');

      expect(salt).toBeDefined();
      expect(hash).toMatch(/^[a-f0-9]{128}$/);
      expect(passwordHash).toContain(':');
      expect(passwordHash).not.toContain(password);
    });

    it('не возвращает password_hash в ответе', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const result = await service.create({
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password: 'StrongPass123',
      });

      expect(result.success).toBe(true);
      expect(result.data).not.toHaveProperty('password_hash');

      expect(result.data).toEqual({
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
      });
    });

    it('выбрасывает 409, если email уже занят', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockRejectedValue({
        code: '23505',
      });

      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: 'StrongPass123',
        }),
      ).rejects.toThrow(ConflictException);

      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: 'StrongPass123',
        }),
      ).rejects.toThrow(
        'Менеджер с такой почтой уже зарегистрирован',
      );
    });

    it('выбрасывает 500 при другой ошибке БД', async () => {
      repo.create.mockImplementation((data) =>
        Object.assign(new AdminUser(), data),
      );

      repo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: 'StrongPass123',
        }),
      ).rejects.toThrow(InternalServerErrorException);

      await expect(
        service.create({
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password: 'StrongPass123',
        }),
      ).rejects.toThrow('Не удалось создать менеджера');
    });
  });

  // --------------------------------------------------
  // FIND ALL
  // --------------------------------------------------

  describe('findAll', () => {
    it('возвращает список менеджеров без password_hash', async () => {
      const managers = [
        Object.assign(new AdminUser(), {
          id: 1,
          firstname: 'Анна',
          lastname: 'Иванова',
          email: 'anna@example.com',
          password_hash: 'secret_hash',
        }),
        Object.assign(new AdminUser(), {
          id: 2,
          firstname: 'Мария',
          lastname: 'Петрова',
          email: 'maria@example.com',
          password_hash: 'another_hash',
        }),
      ];

      repo.find.mockResolvedValue(managers);

      const result = await service.findAll();

      expect(repo.find).toHaveBeenCalledWith({
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
        },
      });

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(result.data[0].id).toBe(1);
      expect(result.data[1].id).toBe(2);

      expect(result.data[0]).not.toHaveProperty('password_hash');
      expect(result.data[1]).not.toHaveProperty('password_hash');
    });

    it('выбрасывает 500 при ошибке БД', async () => {
      repo.find.mockRejectedValue(new Error('db'));

      await expect(
        service.findAll(),
      ).rejects.toThrow(InternalServerErrorException);

      await expect(
        service.findAll(),
      ).rejects.toThrow('Не удалось получить список менеджеров');
    });
  });

  // --------------------------------------------------
  // FIND ONE
  // --------------------------------------------------

  describe('findOne', () => {
    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(BadRequestException);

        expect(repo.findOne).not.toHaveBeenCalled();
      },
    );

    it('возвращает менеджера по ID без password_hash', async () => {
      const manager = Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password_hash: 'secret_hash',
      });

      repo.findOne.mockResolvedValue(manager);

      const result = await service.findOne(1);

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
        },
      });

      expect(result.success).toBe(true);
      expect(result.data).not.toHaveProperty('password_hash');
    });
  });

  // --------------------------------------------------
  // UPDATE
  // --------------------------------------------------

  describe('update', () => {
    it.each([0, -1, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.update(id, { firstname: 'Мария' }),
        ).rejects.toThrow(BadRequestException);

        expect(repo.findOneBy).not.toHaveBeenCalled();
      },
    );

    it('выбрасывает 404, если менеджер не найден', async () => {
      repo.findOneBy.mockResolvedValue(null);

      await expect(
        service.update(1, { firstname: 'Мария' }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.update(1, { firstname: 'Мария' }),
      ).rejects.toThrow('Менеджер не найден');

      expect(repo.save).not.toHaveBeenCalled();
    });

    it('обновляет только переданные поля', async () => {
      const manager = Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password_hash: 'secret_hash',
      });

      repo.findOneBy.mockResolvedValue(manager);
      repo.save.mockImplementation(async (entity) => entity);

      const result = await service.update(1, {
        firstname: '  Мария  ',
      });

      expect(result.success).toBe(true);
      expect(result.data.firstname).toBe('Мария');
      expect(result.data.lastname).toBe('Иванова');

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          firstname: 'Мария',
          lastname: 'Иванова',
        }),
      );
    });

    it('выбрасывает 400, если новое имя некорректно', async () => {
      const manager = Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password_hash: 'secret_hash',
      });

      repo.findOneBy.mockResolvedValue(manager);

      await expect(
        service.update(1, {
          lastname: 'Иванова1',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(repo.save).not.toHaveBeenCalled();
    });

    it('не меняет email и пароль через update', async () => {
      const manager = Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password_hash: 'old_hash',
      });

      repo.findOneBy.mockResolvedValue(manager);
      repo.save.mockImplementation(async (entity) => entity);

      await service.update(1, {
        email: 'new@example.com',
        password: 'NewPassword123',
      } as any);

      expect(repo.save).toHaveBeenCalledTimes(1);

      const savedData = repo.save.mock.calls[0][0];

      expect(savedData.email).toBe('anna@example.com');
      expect(savedData.password_hash).toBe('old_hash');
      expect(savedData).not.toHaveProperty('password');
    });

    it('не возвращает password_hash в ответе', async () => {
      const manager = Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password_hash: 'secret_hash',
      });

      repo.findOneBy.mockResolvedValue(manager);

      repo.save.mockImplementation(async (entity) =>
        Object.assign(entity, { id: 1 }),
      );

      const result = await service.update(1, {
        firstname: 'Мария',
      });

      expect(result.success).toBe(true);

      expect(result.data).toEqual({
        id: 1,
        firstname: 'Мария',
        lastname: 'Иванова',
        email: 'anna@example.com',
      });

      expect(result.data).not.toHaveProperty('password_hash');
    });

    it('выбрасывает 500 при ошибке сохранения', async () => {
      const manager = Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
        password_hash: 'secret_hash',
      });

      repo.findOneBy.mockResolvedValue(manager);
      repo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.update(1, {
          firstname: 'Мария',
        }),
      ).rejects.toThrow('Не удалось обновить данные менеджера');
    });
  });

  // --------------------------------------------------
  // REMOVE
  // --------------------------------------------------

  describe('remove', () => {
    it.each([0, -1, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(repo.delete).not.toHaveBeenCalled();
      },
    );

    it('выбрасывает 500 при нарушении внешнего ключа', async () => {
      repo.delete.mockRejectedValue({
        code: '23503',
      });

      await expect(
        service.remove(1),
      ).rejects.toThrow(InternalServerErrorException);

      await expect(
        service.remove(1),
      ).rejects.toThrow(
        'Не удалось удалить менеджера. Проверьте внешний ключ appointment.updated_by: он должен иметь ON DELETE SET NULL',
      );
    });

    it('выбрасывает 500 при другой ошибке БД', async () => {
      repo.delete.mockRejectedValue(new Error('db'));

      await expect(
        service.remove(1),
      ).rejects.toThrow(InternalServerErrorException);

      await expect(
        service.remove(1),
      ).rejects.toThrow('Не удалось удалить менеджера');
    });
  });
});
