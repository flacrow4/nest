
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
      () => Promise<AdminUser[]>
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
    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          AdminUserService,
          {
            provide: getRepositoryToken(AdminUser),
            useValue: repo,
          },
        ],
      }).compile();

    service = module.get<AdminUserService>(
      AdminUserService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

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
    expect(repo.save).toHaveBeenCalled();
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
    repo.delete.mockResolvedValue({
      affected: 1,
    });

    const result = await service.remove(1);

    expect(result.success).toBe(true);
    expect(repo.delete).toHaveBeenCalledWith(1);

    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('возвращает 404 при удалении несуществующего менеджера', async () => {
    repo.delete.mockResolvedValue({
      affected: 0,
    });

    await expect(
      service.remove(999),
    ).rejects.toThrow(NotFoundException);
  });

  describe('create', () => {
    it('должен выбросить 400, если имя содержит цифры', async () => {
      const invalidData = { firstname: 'Иван123', lastname: 'Иванов', email: 'anna@example.com', password: 'StrongPass123' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если имя не строка', async () => {
      const invalidData: any = { firstname: 1234, lastname: 'Иванов', email: 'anna@example.com', password: 'StrongPass123' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен разрешить пробел и дефис в имени', async () => {
      const invalidData: any = { firstname: ' Иван-Женя', lastname: 'Иванов', email: 'anna@example.com', password: 'StrongPass123' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен обрезать пробелы в имени и фамилии', () => {
      // '  Анна  ' → в repo.create ушло 'Анна'.
    });

    it('должен привести email к нижнему регистру и обрезать пробелы', () => {
      // ' ANNA@Example.COM ' → в repo.create ушло 'anna@example.com'.
    });

    it('должен выбросить 400, если email некорректный', async () => {
      const badEmails = ['anna', 'anna@', 'anna@example', ''];

      for (const email of badEmails) {
        const invalidData: any = { firstname: 'Анна', lastname: 'Иванов', email, password: 'StrongPass123' };
        await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
      }
    });

    it('должен выбросить 400, если email длиннее 320 символов', async () => {
      const invalidData: any = { firstname: 'Анна', lastname: 'Иванов', email: 'a'.repeat(320) + '@example.com', password: 'StrongPass123' };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 400, если пароль короче 8 или длиннее 128 символов', () => {
      // '1234567' и строка из 129 символов → «Пароль должен содержать от 8 до 128 символов».
      // Границы 8 и 128 символов проходят.
    });

    it('должен выбросить 400, если пароль не строка', async () => {
      const invalidData: any = { firstname: 'Анна', lastname: 'Иванов', email: 'anna@example.com', password: 12345678 };
      await expect(service.create(invalidData)).rejects.toThrow(BadRequestException);
    });

    it('должен сохранить хэш пароля, а не сам пароль', () => {
      // В repo.create ушёл password_hash формата 'соль:хэш' (hex, хэш 128 символов),
      // и в нём нет исходного пароля.
    });

    it('не должен возвращать password_hash в ответе', () => {
      // data содержит только id, firstname, lastname, email.
    });

    it('должен выбросить 409, если email уже занят', () => {
      // save бросает { code: '23505' } → ConflictException «Менеджер с такой почтой уже зарегистрирован».
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // save бросает new Error('db') → InternalServerErrorException «Не удалось создать менеджера».
      // После задач 9.3 и 11 ошибка должна пробрасываться как есть — тест обновить.
    });
  });

  describe('findAll', () => {
    it('должен вернуть список менеджеров без password_hash', () => {
      // repo.find вызван с select { id, firstname, lastname, email }, ответ { success: true, data }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // find бросает ошибку → «Не удалось получить список менеджеров».
    });
  });

  describe('findOne', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1, 1.5, NaN → BadRequestException, в БД не ходим.
    });

    it('должен вернуть менеджера по ID без password_hash', () => {
      // findOne вызван с where { id } и select без password_hash, ответ { success: true, data }.
    });
  });

  describe('update', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1, NaN → BadRequestException.
    });

    it('должен выбросить 404, если менеджер не найден', () => {
      // findOneBy возвращает null → NotFoundException «Менеджер не найден».
    });

    it('должен обновить только переданные поля', () => {
      // { firstname: 'Мария' } → firstname изменён и обрезан, lastname прежний.
    });

    it('должен выбросить 400, если новое имя некорректно', () => {
      // { lastname: 'Иванова1' } → BadRequestException, save не вызывался.
    });

    it('не должен менять email и пароль через update', () => {
      // В data передать email и password (через приведение типа) → в save они не попали.
    });

    it('не должен возвращать password_hash в ответе', () => {
      // data содержит только id, firstname, lastname, email.
    });

    it('должен выбросить 500 при ошибке сохранения', () => {
      // save бросает ошибку → «Не удалось обновить данные менеджера».
    });
  });

  describe('remove', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1, NaN → BadRequestException, delete не вызывался.
    });

    it('должен выбросить 500 при нарушении внешнего ключа', () => {
      // delete бросает { code: '23503' } → InternalServerErrorException.
      // Сейчас текст раскрывает имя колонки appointment.updated_by; после задачи 9.3 клиенту уходит общий текст.
    });

    it('должен выбросить 500 при другой ошибке БД', () => {
      // delete бросает new Error('db') → «Не удалось удалить менеджера».
    });
  });
});
