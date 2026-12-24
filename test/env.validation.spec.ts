
import { describe, it, expect } from '@jest/globals';

import { validateEnv } from '../src/config/env.validation.js';

describe('Environment configuration', () => {
  const validEnv = {
    DATABASE_HOST: 'localhost',
    DATABASE_PORT: '5432',
    DATABASE_USER: 'postgres',
    DATABASE_PASSWORD: 'test_password',
    DATABASE_NAME: 'entry',
    JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
  };

  it('должен успешно проверить корректную конфигурацию', () => {
    const result = validateEnv(validEnv);

    expect(result.DATABASE_HOST).toBe('localhost');
    expect(result.DATABASE_PORT).toBe(5432);
    expect(result.JWT_SECRET).toBe(validEnv.JWT_SECRET);
  });

  it('должен установить PORT равным 3000 по умолчанию', () => {
    const result = validateEnv(validEnv);

    expect(result.PORT).toBe(3000);
  });

  it('должен преобразовать PORT в число', () => {
    const result = validateEnv({
      ...validEnv,
      PORT: '4000',
    });

    expect(result.PORT).toBe(4000);
  });

  it('должен преобразовать DATABASE_PORT в число', () => {
    const result = validateEnv(validEnv);

    expect(result.DATABASE_PORT).toBe(5432);
    expect(typeof result.DATABASE_PORT).toBe('number');
  });

  it('должен выбросить ошибку, если отсутствует DATABASE_HOST', () => {
    const invalidEnv: Record<string, unknown> = {
      ...validEnv,
    };

    delete invalidEnv['DATABASE_HOST'];

    expect(() => validateEnv(invalidEnv)).toThrow();
  });

  it('должен выбросить ошибку, если отсутствует DATABASE_PASSWORD', () => {
    const invalidEnv: Record<string, unknown> = {
      ...validEnv,
    };

    delete invalidEnv['DATABASE_PASSWORD'];

    expect(() => validateEnv(invalidEnv)).toThrow();
  });

  it('должен выбросить ошибку, если DATABASE_PORT не является числом', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        DATABASE_PORT: 'invalid',
      }),
    ).toThrow('DATABASE_PORT');
  });

  it('должен выбросить ошибку, если JWT_SECRET короче 32 символов', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        JWT_SECRET: 'short',
      }),
    ).toThrow('JWT_SECRET');
  });

  it('должен выбросить ошибку, если JWT_SECRET отсутствует', () => {
    const { JWT_SECRET, ...invalidEnv } = validEnv;

    expect(() => validateEnv(invalidEnv)).toThrow(
      'JWT_SECRET',
    );
  });

  it('должен отклонить PORT вне допустимого диапазона', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        PORT: '70000',
      }),
    ).toThrow('PORT');
  });
});
