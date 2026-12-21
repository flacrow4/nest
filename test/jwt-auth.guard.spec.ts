import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { UnauthorizedException, ExecutionContext } from '@nestjs/common';

import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard.js';
import { AuthService } from '../src/auth/auth.service.js';

type TokenPayload = {
  sub: number;
  email: string;
  jti?: string;
  exp?: number;
};

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  const mockAuthService = {
    validateAccessToken: jest.fn<
      (token: string) => Promise<TokenPayload>
    >(),
  };

  let request: {
    headers: {
      authorization?: string;
    };
    user?: {
      id: number;
      email: string;
    };
  };

  const createExecutionContext = (): ExecutionContext => {
    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: jest.fn(),
        getNext: jest.fn(),
      }),
      getHandler: jest.fn(),
      getClass: jest.fn(),
      getArgs: jest.fn(),
      getArgByIndex: jest.fn(),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
      getType: jest.fn(),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    request = {
      headers: {},
    };

    guard = new JwtAuthGuard(
      mockAuthService as unknown as AuthService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('должен выбросить 401, если нет заголовка Authorization', async () => {
    const context = createExecutionContext();

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(
      'Необходима авторизация',
    );

    expect(mockAuthService.validateAccessToken).not.toHaveBeenCalled();
  });

  it.each(['Basic xxx', 'Token xxx'])(
    'должен выбросить 401, если схема авторизации не Bearer: %s',
    async (authorization) => {
      request.headers.authorization = authorization;

      const context = createExecutionContext();

      await expect(
        guard.canActivate(context),
      ).rejects.toThrow(
        'Необходима авторизация',
      );

      expect(mockAuthService.validateAccessToken).not.toHaveBeenCalled();
    },
  );

  it.each(['Bearer ', 'Bearer    '])(
    'должен выбросить 401, если после Bearer нет токена: %s',
    async (authorization) => {
      request.headers.authorization = authorization;

      const context = createExecutionContext();

      await expect(
        guard.canActivate(context),
      ).rejects.toThrow(
        'Токен не передан',
      );

      expect(mockAuthService.validateAccessToken).not.toHaveBeenCalled();
    },
  );

  it.each(['bearer xxx', 'BEARER xxx'])(
    'должен принимать Bearer в любом регистре: %s',
    async (authorization) => {
      request.headers.authorization = authorization;

      mockAuthService.validateAccessToken.mockResolvedValue({
        sub: 1,
        email: 'anna@example.com',
      });

      const context = createExecutionContext();

      const result = await guard.canActivate(context);

      expect(result).toBe(true);

      expect(
        mockAuthService.validateAccessToken,
      ).toHaveBeenCalledWith('xxx');
    },
  );

  it('должен передать в сервис токен без префикса и лишних пробелов', async () => {
    request.headers.authorization = 'Bearer   xxx  ';

    mockAuthService.validateAccessToken.mockResolvedValue({
      sub: 1,
      email: 'anna@example.com',
    });

    const context = createExecutionContext();

    const result = await guard.canActivate(context);

    expect(result).toBe(true);

    expect(
      mockAuthService.validateAccessToken,
    ).toHaveBeenCalledWith('xxx');
  });

  it('должен пробросить UnauthorizedException, если сервис отклонил токен', async () => {
    request.headers.authorization = 'Bearer invalid-token';

    const unauthorizedException = new UnauthorizedException(
      'Недействительный токен',
    );

    mockAuthService.validateAccessToken.mockRejectedValue(
      unauthorizedException,
    );

    const context = createExecutionContext();

    await expect(
      guard.canActivate(context),
    ).rejects.toBe(unauthorizedException);

    expect(request.user).toBeUndefined();

    expect(
      mockAuthService.validateAccessToken,
    ).toHaveBeenCalledWith('invalid-token');
  });

  it('должен заполнить request.user и вернуть true для валидного токена', async () => {
    request.headers.authorization = 'Bearer valid-token';

    mockAuthService.validateAccessToken.mockResolvedValue({
      sub: 1,
      email: 'anna@example.com',
      jti: 'token-id-123',
      exp: 1893456000,
    });

    const context = createExecutionContext();

    const result = await guard.canActivate(context);

    expect(result).toBe(true);

    expect(request.user).toEqual({
      id: 1,
      email: 'anna@example.com',
    });

    expect(
      mockAuthService.validateAccessToken,
    ).toHaveBeenCalledWith('valid-token');
  });
});
