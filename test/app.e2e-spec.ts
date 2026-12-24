import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
} from '@jest/globals';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';

describe('Авторизация и маршруты (e2e)', () => {
  let app: INestApplication;

  let dataSource: DataSource;

  const manager = {
    email: 'admin@example.com',
    password: 'StrongPass123',
  };

  const testVisitAt = new Date('2026-06-01T10:00:00.000Z');

  let accessToken: string;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    dataSource = app.get(DataSource);

    await app.init();
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  }, 30000);

  beforeEach(async () => {
    await dataSource.query(
      `
        DELETE FROM "appointment"
        WHERE "visit_at" = $1
          AND ("doctor_id" = $2 OR "client_id" = $3)
      `,
      [testVisitAt, 1, 1],
    );

    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send(manager);

    accessToken = res.body?.data?.access_token;
  });

  describe('POST /auth/login', () => {
    it('должен вернуть 201 и access_token при верных данных', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send(manager);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.access_token).toBeDefined();
      expect(res.body.data.token_type).toBe('Bearer');
    });

    it('должен вернуть 401 при неверном пароле', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: manager.email,
          password: 'wrong',
        });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: 'Неверная почта или пароль',
      });
    });

    it('должен вернуть 400 при пустом теле', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        error: 'Укажите почту и пароль',
      });
    });
  });

  describe('GET /auth/me', () => {
    it('должен вернуть текущего менеджера по токену', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe(manager.email);
    });

    it('должен вернуть 401 без токена', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me');

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: 'Необходима авторизация',
      });
    });

    it('должен вернуть 401 с испорченным токеном', async () => {
      const brokenToken = accessToken.slice(0, -1) + 'x';

      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${brokenToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /auth/logout', () => {
    it('должен отозвать токен: после logout /auth/me отвечает 401', async () => {
      const logoutRes = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`);

      expect([200, 201]).toContain(logoutRes.status);

      const meRes = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(meRes.status).toBe(401);
      expect(meRes.body).toEqual({
        success: false,
        error: 'Токен отозван',
      });
    });
  });

  describe('Защищённые маршруты', () => {
    it('должен вернуть 401 на /admin-users без токена', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin-users');

      expect(res.status).toBe(401);
    });

    it('должен вернуть 401 на /appointments без токена', async () => {
      const getRes = await request(app.getHttpServer())
        .get('/appointments');

      const postRes = await request(app.getHttpServer())
        .post('/appointments')
        .send({
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01T10:00:00.000Z',
        });

      expect(getRes.status).toBe(401);
      expect(postRes.status).toBe(401);
    });

    it('должен вернуть 401 на /doctors, /users, /schedules без токена', async () => {
      for (const path of ['/doctors', '/users', '/schedules']) {
        const res = await request(app.getHttpServer()).get(path);
        expect(res.status).toBe(401);
      }
    });

    it('должен ставить updated_by из токена, а не из тела запроса', async () => {
      const meRes = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      const managerId = meRes.body.data.id;

      const res = await request(app.getHttpServer())
        .post('/appointments')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          doctor_id: 1,
          client_id: 1,
          visit_at: testVisitAt.toISOString(),
          updated_by: 999,
        });

      console.log('APPOINTMENT RESPONSE:', res.status, res.body);
      expect(res.status).toBe(201);
      expect(res.status).toBe(201);
      expect(res.body.data.updated_by).toBe(managerId);
    });
  });

  describe('Маршрутизация и формат ошибок', () => {
    it('должен вернуть 404 на несуществующий маршрут', async () => {
      const res = await request(app.getHttpServer())
        .get('/unknown');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
    });

    it('должен вернуть 400 на нечисловой id врача', async () => {
      const res = await request(app.getHttpServer())
        .get('/doctors/abc')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('должен вернуть 400 на нечисловой id менеджера', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin-users/abc')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        error: 'ID должен быть положительным числом',
      });
    });
  });
});