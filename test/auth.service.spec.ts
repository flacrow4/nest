import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  beforeAll,
  afterEach,
  afterAll,
} from '@jest/globals';

import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

import { scrypt as scryptCallback, createHmac } from 'node:crypto';
import { promisify } from 'node:util';

import { AuthService } from '../src/auth/auth.service.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';

const scrypt = promisify(scryptCallback);

const JWT_SECRET =
  'test-secret-that-is-at-least-32-characters-long';

const originalJwtSecret = process.env.JWT_SECRET;

const PASSWORD = 'Password123!';
const SALT = 'test-salt';

type TokenPayload = {
  sub: number;
  email: string;
  iat: number;
  exp: number;
  jti: string;
};

describe('AuthService', () => {
  let service: AuthService;
  let module: TestingModule;

  let admin: AdminUser;
  let passwordHash: string;

  const queryBuilder = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn<() => Promise<AdminUser | null>>(),
  };

  const configServiceMock = {
    get: jest.fn((key: string): string | undefined => {
      if (key === 'JWT_SECRET') {
        return process.env.JWT_SECRET;
      }

      return undefined;
    }),
  };

  const repo = {
    createQueryBuilder: jest.fn(() => queryBuilder),

    findOne: jest.fn<
      (options: any) => Promise<AdminUser | null>
    >(),
  };

  const createAdmin = (
    overrides: Partial<AdminUser> = {},
  ): AdminUser =>
    ({
      id: 1,
      firstname: 'Анна',
      lastname: 'Иванова',
      email: 'anna@example.com',
      password_hash: passwordHash,
      ...overrides,
    }) as AdminUser;

  function createToken(
    payload: Record<string, unknown>,
    header: Record<string, unknown> = {
      alg: 'HS256',
      typ: 'JWT',
    },
    secret = JWT_SECRET,
  ): string {
    const encodedHeader = Buffer.from(
      JSON.stringify(header),
    ).toString('base64url');

    const encodedPayload = Buffer.from(
      JSON.stringify(payload),
    ).toString('base64url');

    const content = `${encodedHeader}.${encodedPayload}`;

    const signature = createHmac('sha256', secret)
      .update(content)
      .digest('base64url');

    return `${content}.${signature}`;
  }

  function decodePayload(token: string): TokenPayload {
    const [, payload] = token.split('.');

    return JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as TokenPayload;
  }

  async function createValidToken(): Promise<string> {
    const result = await service.login({
      email: admin.email,
      password: PASSWORD,
    });

    return result.data.access_token;
  }

  beforeAll(async () => {
    const hash = (await scrypt(
      PASSWORD,
      SALT,
      64,
    )) as Buffer;

    passwordHash = `${SALT}:${hash.toString('hex')}`;

    admin = createAdmin();
  });

  beforeEach(async () => {
    process.env.JWT_SECRET = JWT_SECRET;

    jest.clearAllMocks();

    configServiceMock.get.mockImplementation((key: string) => {
      if (key === 'JWT_SECRET') {
        return process.env.JWT_SECRET;
      }

      return undefined;
    });

    queryBuilder.addSelect.mockReturnThis();
    queryBuilder.where.mockReturnThis();
    queryBuilder.getOne.mockResolvedValue(admin);
    repo.createQueryBuilder.mockReturnValue(queryBuilder);
    repo.findOne.mockResolvedValue(admin);

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(AdminUser),
          useValue: repo,
        },
        {
          provide: ConfigService,
          useValue: configServiceMock,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(async () => {
    jest.useRealTimers();
    jest.resetAllMocks();

    if (module) {
      await module.close();
    }
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  // =====================================================
  // LOGIN
  // =====================================================

  describe('login', () => {
    it('должен успешно авторизовать менеджера и вернуть JWT', async () => {
      const result = await service.login({
        email: admin.email,
        password: PASSWORD,
      });

      expect(result.success).toBe(true);
      expect(result.data.token_type).toBe('Bearer');
      expect(result.data.expires_in).toBe(28800);

      expect(result.data.access_token).toBeDefined();
      expect(result.data.access_token.split('.')).toHaveLength(3);
    });

    it('не должен возвращать password_hash в данных менеджера', async () => {
      const result = await service.login({
        email: admin.email,
        password: PASSWORD,
      });

      expect(result.data.admin).toEqual({
        id: admin.id,
        firstname: admin.firstname,
        lastname: admin.lastname,
        email: admin.email,
      });

      expect(result.data.admin).not.toHaveProperty(
        'password_hash',
      );
    });

    it('должен нормализовать email: trim и lowercase', async () => {
      await service.login({
        email: '  ANNA@EXAMPLE.COM  ',
        password: PASSWORD,
      });

      expect(queryBuilder.where).toHaveBeenCalledWith(
        'LOWER(admin.email) = :email',
        {
          email: 'anna@example.com',
        },
      );
    });

    it.each([
      {},
      { email: '' },
      { email: 'a@b.c', password: '' },
    ])(
      'должен выбросить BadRequestException при пустых данных',
      async (data) => {
        await expect(
          service.login(data as any),
        ).rejects.toThrow(BadRequestException);

        expect(queryBuilder.getOne).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить BadRequestException, если password не строка', async () => {
      await expect(
        service.login({
          email: admin.email,
          password: 123 as any,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(queryBuilder.getOne).not.toHaveBeenCalled();
    });

    it('должен выбросить UnauthorizedException при неправильном пароле', async () => {
      await expect(
        service.login({
          email: admin.email,
          password: 'WrongPassword123!',
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Неверная почта или пароль'),
      );
    });

    it('должен выбросить UnauthorizedException, если менеджер не найден', async () => {
      queryBuilder.getOne.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'unknown@example.com',
          password: PASSWORD,
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Неверная почта или пароль'),
      );
    });

    it('должен выбросить 401, если password_hash в БД испорчен', async () => {
      queryBuilder.getOne.mockResolvedValue(
        createAdmin({
          password_hash: 'abc',
        }),
      );

      await expect(
        service.login({
          email: admin.email,
          password: PASSWORD,
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it.each([
      undefined,
      'short',
    ])(
      'должен выбросить InternalServerErrorException при некорректном JWT_SECRET',
      async (secret) => {
        if (secret === undefined) {
          delete process.env.JWT_SECRET;
        } else {
          process.env.JWT_SECRET = secret;
        }

        await expect(
          service.login({
            email: admin.email,
            password: PASSWORD,
          }),
        ).rejects.toThrow(InternalServerErrorException);
      },
    );
  });

  // =====================================================
  // VERIFY ACCESS TOKEN
  // =====================================================

  describe('verifyAccessToken', () => {
    it('должен проверить валидный токен и вернуть payload', async () => {
      const token = await createValidToken();

      const payload = service.verifyAccessToken(token);

      expect(payload.sub).toBe(admin.id);
      expect(payload.email).toBe(admin.email);
      expect(payload.jti).toBeDefined();
      expect(payload.exp).toBe(payload.iat + 28800);
    });

    it('должен выбросить UnauthorizedException при изменении payload', async () => {
      const token = await createValidToken();

      const [header, payload] = token.split('.');

      const decodedPayload = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      );

      decodedPayload.email = 'hacker@example.com';

      const changedPayload = Buffer.from(
        JSON.stringify(decodedPayload),
      ).toString('base64url');

      const tamperedToken = `${header}.${changedPayload}.${token.split('.')[2]}`;

      expect(() =>
        service.verifyAccessToken(tamperedToken),
      ).toThrow(
        new UnauthorizedException('Недействительная подпись токена'),
      );
    });

    it('должен выбросить UnauthorizedException при подписи другим секретом', async () => {
      const now = Math.floor(Date.now() / 1000);

      const token = createToken(
        {
          sub: admin.id,
          email: admin.email,
          iat: now,
          exp: now + 28800,
          jti: 'test-jti',
        },
        undefined,
        'another-secret-that-is-also-long-enough',
      );

      expect(() =>
        service.verifyAccessToken(token),
      ).toThrow(UnauthorizedException);
    });

    it('должен отклонить токен с alg=none', async () => {
      const now = Math.floor(Date.now() / 1000);

      const token = createToken(
        {
          sub: admin.id,
          email: admin.email,
          iat: now,
          exp: now + 28800,
          jti: 'test-jti',
        },
        {
          alg: 'none',
          typ: 'JWT',
        },
      );

      expect(() =>
        service.verifyAccessToken(token),
      ).toThrow(
        new UnauthorizedException('Недопустимый алгоритм токена'),
      );
    });

    it('должен отклонить токен с неправильным typ', async () => {
      const now = Math.floor(Date.now() / 1000);

      const token = createToken(
        {
          sub: admin.id,
          email: admin.email,
          iat: now,
          exp: now + 28800,
          jti: 'test-jti',
        },
        {
          alg: 'HS256',
          typ: 'INVALID',
        },
      );

      expect(() =>
        service.verifyAccessToken(token),
      ).toThrow(
        new UnauthorizedException('Недопустимый алгоритм токена'),
      );
    });

    it('должен отклонить истёкший токен', async () => {
      const token = await createValidToken();
      const payload = decodePayload(token);

      jest.useFakeTimers();

      jest.setSystemTime(
        new Date((payload.exp + 1) * 1000),
      );

      expect(() =>
        service.verifyAccessToken(token),
      ).toThrow(
        new UnauthorizedException(
          'Токен истёк или некорректен',
        ),
      );
    });

    it('должен принять токен за секунду до истечения', async () => {
      const token = await createValidToken();
      const payload = decodePayload(token);

      jest.useFakeTimers();

      jest.setSystemTime(
        new Date((payload.exp - 1) * 1000),
      );

      expect(() =>
        service.verifyAccessToken(token),
      ).not.toThrow();
    });

    it.each([
      {
        name: 'без jti',
        payload: {
          sub: 1,
          email: 'anna@example.com',
          exp: Math.floor(Date.now() / 1000) + 28800,
        },
      },
      {
        name: 'с sub = 0',
        payload: {
          sub: 0,
          email: 'anna@example.com',
          exp: Math.floor(Date.now() / 1000) + 28800,
          jti: 'test-jti',
        },
      },
      {
        name: 'с некорректным email',
        payload: {
          sub: 1,
          email: 123,
          exp: Math.floor(Date.now() / 1000) + 28800,
          jti: 'test-jti',
        },
      },
    ])(
      'должен отклонить токен $name',
      ({ payload }) => {
        const token = createToken(payload);

        expect(() =>
          service.verifyAccessToken(token),
        ).toThrow(
          new UnauthorizedException(
            'Токен истёк или некорректен',
          ),
        );
      },
    );

    it.each([
      'abc',
      'a.b',
      '',
      'a.b.c',
    ])(
      'должен отклонить некорректный токен: %s',
      (token) => {
        expect(() =>
          service.verifyAccessToken(token),
        ).toThrow(UnauthorizedException);
      },
    );

    it('должен отклонить токен после logout', async () => {
      const token = await createValidToken();

      service.logout(token);

      expect(() =>
        service.verifyAccessToken(token),
      ).toThrow(
        new UnauthorizedException('Токен отозван'),
      );
    });
  });

  // =====================================================
  // VALIDATE ACCESS TOKEN
  // =====================================================

  describe('validateAccessToken', () => {
    it('должен вернуть payload, если менеджер существует', async () => {
      const token = await createValidToken();

      const result = await service.validateAccessToken(token);

      expect(result.sub).toBe(admin.id);
      expect(result.email).toBe(admin.email);

      expect(repo.findOne).toHaveBeenCalledWith({
        where: {
          id: admin.id,
        },
        select: {
          id: true,
          email: true,
        },
      });
    });

    it('должен выбросить UnauthorizedException, если менеджер удалён', async () => {
      const token = await createValidToken();

      repo.findOne.mockResolvedValue(null);

      await expect(
        service.validateAccessToken(token),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('должен выбросить UnauthorizedException, если email изменился', async () => {
      const token = await createValidToken();

      repo.findOne.mockResolvedValue(
        createAdmin({
          email: 'new@example.com',
        }),
      );

      await expect(
        service.validateAccessToken(token),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('не должен обращаться к БД при невалидном токене', async () => {
      await expect(
        service.validateAccessToken('invalid-token'),
      ).rejects.toThrow(UnauthorizedException);

      expect(repo.findOne).not.toHaveBeenCalled();
    });
  });

  // =====================================================
  // LOGOUT
  // =====================================================

  describe('logout', () => {
    it('должен отозвать токен и вернуть успешный ответ', async () => {
      const token = await createValidToken();

      const result = service.logout(token);

      expect(result).toEqual({
        success: true,
        message: 'Выход из системы выполнен',
      });

      expect(() =>
        service.verifyAccessToken(token),
      ).toThrow(
        new UnauthorizedException('Токен отозван'),
      );
    });

    it('должен отзывать только конкретный токен', async () => {
      const firstToken = await createValidToken();
      const secondToken = await createValidToken();

      service.logout(firstToken);

      expect(() =>
        service.verifyAccessToken(firstToken),
      ).toThrow(UnauthorizedException);

      expect(() =>
        service.verifyAccessToken(secondToken),
      ).not.toThrow();
    });

    it('должен выбросить UnauthorizedException при logout с невалидным токеном', () => {
      expect(() =>
        service.logout('abc'),
      ).toThrow(UnauthorizedException);
    });
  });

  // =====================================================
  // GET CURRENT ADMIN
  // =====================================================

  describe('getCurrentAdmin', () => {
    it('должен вернуть данные менеджера без password_hash', async () => {
      const result = await service.getCurrentAdmin(admin.id);

      expect(result).toEqual({
        success: true,
        data: {
          id: admin.id,
          firstname: admin.firstname,
          lastname: admin.lastname,
          email: admin.email,
        },
      });

      expect(result.data).not.toHaveProperty('password_hash');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: {
          id: admin.id,
        },
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
        },
      });
    });

    it('должен выбросить UnauthorizedException, если менеджер не найден', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.getCurrentAdmin(admin.id),
      ).rejects.toThrow(
        new UnauthorizedException('Менеджер не найден'),
      );
    });
  });
});