import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AdminUserService } from '../src/admin_user/admin_user.service.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('AdminUserService', () => {
  let service: AdminUserService;
  const repo = {
    create: jest.fn<(data: Partial<AdminUser>) => AdminUser>(),
    save: jest.fn<(entity: AdminUser) => Promise<AdminUser>>(),
    find: jest.fn<() => Promise<AdminUser[]>>(),
    findOneBy: jest.fn<(criteria: { id: number }) => Promise<AdminUser | null>>(),
    findOne: jest.fn<(options: { where: { id: number }; select?: Record<string, boolean>; relations?: { appointments: boolean } }) => Promise<AdminUser | null>>(),
    delete: jest.fn<(id: number) => Promise<{ affected?: number | null }>>(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AdminUserService, { provide: getRepositoryToken(AdminUser), useValue: repo }],
    }).compile();
    service = module.get<AdminUserService>(AdminUserService);
  });

  afterEach(() => { jest.clearAllMocks(); });

  it('создаёт менеджера', async () => {
    repo.create.mockImplementation((data) => Object.assign(new AdminUser(), data));
    repo.save.mockImplementation(async (entity) => Object.assign(entity, { id: 1 }));
    const result = await service.create({ firstname: 'Анна', lastname: 'Иванова', email: 'anna@example.com', password: 'StrongPass123' });
    expect(result.success).toBe(true);
    expect(repo.save).toHaveBeenCalled();
  });

  it('не принимает пустое имя', async () => {
    await expect(service.create({ firstname: '', lastname: 'Иванова', email: 'anna@example.com', password: 'StrongPass123' })).rejects.toThrow(BadRequestException);
  });

  it('возвращает 404 если менеджер не найден', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });
});