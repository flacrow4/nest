import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  InternalServerErrorException
} from '@nestjs/common';


import { AppointmentService } from '../src/appointment/appointment.service.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { User } from '../src/users/user.entity.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';
import { AppointmentStatus } from '../src/appointment/appointment-status.enum.js';

const mockQueryGetOne = jest.fn<
  () => Promise<Appointment | null>
>();

const queryBuilder = {
  where: jest.fn(),
  andWhere: jest.fn(),
  getOne: mockQueryGetOne,
};

queryBuilder.where.mockReturnValue(queryBuilder);
queryBuilder.andWhere.mockReturnValue(queryBuilder);

const mockAppointmentRepo = {
  save: jest.fn<
    (appointment: Appointment) => Promise<Appointment>
  >(),

  findOne: jest.fn<
    (options: Record<string, unknown>) => Promise<Appointment | null>
  >(),

  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<Appointment | null>
  >(),

  create: jest.fn<
    (data: Partial<Appointment>) => Appointment
  >(),

  createQueryBuilder: jest.fn<
    () => typeof queryBuilder
  >(() => queryBuilder),

  delete: jest.fn(),
};

const mockDoctorRepo = {
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<Doctor | null>
  >(),

  findBy: jest.fn<
    (criteria: { cabinet: string }) => Promise<Doctor[]>
  >(),
};

const mockUserRepo = {
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<User | null>
  >(),
};

const mockScheduleRepo = {
  findOne: jest.fn<
    (options: Record<string, unknown>) => Promise<Schedule | null>
  >(),
};

const mockAdminUserRepo = {
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<AdminUser | null>
  >(),
};

describe('AppointmentService', () => {
  let service: AppointmentService;

  beforeEach(async () => {
    mockQueryGetOne.mockReset();
    mockAppointmentRepo.save.mockReset();
    mockAppointmentRepo.findOne.mockReset();
    mockAppointmentRepo.findOneBy.mockReset();
    mockAppointmentRepo.create.mockReset();
    mockAppointmentRepo.createQueryBuilder.mockReset();
    mockAppointmentRepo.delete.mockReset();

    mockDoctorRepo.findOneBy.mockReset();
    mockDoctorRepo.findBy.mockReset();

    mockUserRepo.findOneBy.mockReset();
    mockScheduleRepo.findOne.mockReset();
    mockAdminUserRepo.findOneBy.mockReset();

    queryBuilder.where.mockReset();
    queryBuilder.andWhere.mockReset();

    queryBuilder.where.mockReturnValue(queryBuilder);
    queryBuilder.andWhere.mockReturnValue(queryBuilder);

    mockAppointmentRepo.createQueryBuilder.mockReturnValue(
      queryBuilder,
    );

    mockQueryGetOne.mockResolvedValue(null);
    mockDoctorRepo.findBy.mockResolvedValue([]);

    mockAdminUserRepo.findOneBy.mockResolvedValue(
      Object.assign(new AdminUser(), {
        id: 1,
        firstname: 'Анна',
        lastname: 'Иванова',
        email: 'anna@example.com',
      }),
    );

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          AppointmentService,
          {
            provide: getRepositoryToken(Appointment),
            useValue: mockAppointmentRepo,
          },
          {
            provide: getRepositoryToken(Doctor),
            useValue: mockDoctorRepo,
          },
          {
            provide: getRepositoryToken(User),
            useValue: mockUserRepo,
          },
          {
            provide: getRepositoryToken(Schedule),
            useValue: mockScheduleRepo,
          },
          {
            provide: getRepositoryToken(AdminUser),
            useValue: mockAdminUserRepo,
          },
        ],
      }).compile();

    service = module.get<AppointmentService>(
      AppointmentService,
    );
  });

  describe('create', () => {
    it('должен выбросить 404, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если нет visit_at', async () => {
      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
          } as {
            doctor_id: number;
            client_id: number;
            visit_at: string;
          },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 404, если пациент не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен выбросить 400, если врач не работает в это время', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), {
          id: 1,
        }),
      );

      mockScheduleRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409, если врач занят', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), {
          id: 1,
        }),
      );

      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), {
          id: 1,
        }),
      );

      mockQueryGetOne.mockResolvedValueOnce(
        Object.assign(new Appointment(), {
          id: 99,
        }),
      );

      await expect(
        service.create(
          {
            doctor_id: 1,
            client_id: 1,
            visit_at: '2026-01-01',
          },
          1,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать запись', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(
        Object.assign(new Doctor(), {
          id: 1,
          cabinet: '101',
        }),
      );

      mockUserRepo.findOneBy.mockResolvedValue(
        Object.assign(new User(), {
          id: 1,
        }),
      );

      mockScheduleRepo.findOne.mockResolvedValue(
        Object.assign(new Schedule(), {
          id: 1,
        }),
      );

      mockQueryGetOne.mockResolvedValue(null);
      mockDoctorRepo.findBy.mockResolvedValue([]);

      mockAppointmentRepo.create.mockImplementation(
        (data) =>
          Object.assign(new Appointment(), data),
      );

      mockAppointmentRepo.save.mockImplementation(
        async (appointment) =>
          Object.assign(appointment, {
            id: 1,
          }),
      );

      const result = await service.create(
        {
          doctor_id: 1,
          client_id: 1,
          visit_at: '2026-01-01',
        },
        1,
      );

      expect(result.success).toBe(true);
      expect(result.data.id).toBe(1);
      expect(result.data.status).toBe(
        AppointmentStatus.PENDING,
      );

      expect(mockAppointmentRepo.save).toHaveBeenCalledTimes(1);
    });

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

      it('должен выбросить 400, если visit_at не дата', async () => {
        const dto = {
          doctor_id: 1,
          client_id: 1,
          visit_at: 'не дата',
        };

        await expect(
          service.create(dto, 1),
        ).rejects.toThrow(BadRequestException);

        expect(mockAppointmentRepo.create).not.toHaveBeenCalled();
        expect(mockAppointmentRepo.save).not.toHaveBeenCalled();
      });
      it('возвращает 404 если менеджер не найден', async () => {
        repo.findOne.mockResolvedValue(null);

        await expect(
          service.findOne(1),
        ).rejects.toThrow(NotFoundException);
      });

      it('должен выбросить 409, если у пациента уже есть запись на это время', async () => {
        mockDoctorRepo.findOneBy.mockResolvedValue(
          Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
        );
        mockUserRepo.findOneBy.mockResolvedValue(
          Object.assign(new User(), { id: 1 }),
        );
        mockScheduleRepo.findOne.mockResolvedValue(
          Object.assign(new Schedule(), { id: 1 }),
        );

        mockQueryGetOne
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(
            Object.assign(new Appointment(), { id: 99 }),
          );

        await expect(
          service.create(validDto, 1),
        ).rejects.toThrow(ConflictException);
      });

      it('должен выбросить 409, если кабинет занят другим врачом', async () => {
        mockDoctorRepo.findOneBy.mockResolvedValue(
          Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
        );
        mockUserRepo.findOneBy.mockResolvedValue(
          Object.assign(new User(), { id: 1 }),
        );
        mockScheduleRepo.findOne.mockResolvedValue(
          Object.assign(new Schedule(), { id: 1 }),
        );
        mockQueryGetOne
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(
            Object.assign(new Appointment(), { id: 99 }),
          );
        mockDoctorRepo.findBy.mockResolvedValue([
          Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
          Object.assign(new Doctor(), { id: 2, cabinet: '101' }),
        ]);

        await expect(
          service.create(validDto, 1),
        ).rejects.toThrow(ConflictException);
      });

      it('не должен считать занятым слот с отменённой или отклонённой записью', async () => {
        mockDoctorRepo.findOneBy.mockResolvedValue(
          Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
        );
        mockUserRepo.findOneBy.mockResolvedValue(
          Object.assign(new User(), { id: 1 }),
        );
        mockScheduleRepo.findOne.mockResolvedValue(
          Object.assign(new Schedule(), { id: 1 }),
        );

        mockQueryGetOne.mockResolvedValue(null);
        mockDoctorRepo.findBy.mockResolvedValue([]);

        mockAppointmentRepo.create.mockImplementation(
          (data) => Object.assign(new Appointment(), data),
        );
        mockAppointmentRepo.save.mockImplementation(
          async (appointment) =>
            Object.assign(appointment, { id: 1 }),
        );

        await service.create(validDto, 1);

        expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
          'appointment.status NOT IN (:...inactiveStatuses)',
          {
            inactiveStatuses: [
              AppointmentStatus.CANCELLED,
              AppointmentStatus.DECLINED,
            ],
          },
        );
      });

      it('должен поставить updated_by из managerId и comment null по умолчанию', async () => {
        mockDoctorRepo.findOneBy.mockResolvedValue(
          Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
        );
        mockUserRepo.findOneBy.mockResolvedValue(
          Object.assign(new User(), { id: 1 }),
        );
        mockScheduleRepo.findOne.mockResolvedValue(
          Object.assign(new Schedule(), { id: 1 }),
        );
        mockQueryGetOne.mockResolvedValue(null);
        mockDoctorRepo.findBy.mockResolvedValue([]);
        mockAppointmentRepo.create.mockImplementation(
          (data) => Object.assign(new Appointment(), data),
        );
        mockAppointmentRepo.save.mockImplementation(
          async (appointment) =>
            Object.assign(appointment, { id: 1 }),
        );
        await service.create(validDto, 7);
        expect(mockAppointmentRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            updated_by: 7,
            comment: null,
            status: AppointmentStatus.PENDING,
          }),
        );
      });

      it('должен игнорировать status и updated_by из тела запроса', async () => {
        mockDoctorRepo.findOneBy.mockResolvedValue(
          Object.assign(new Doctor(), { id: 1, cabinet: '101' }),
        );
        mockUserRepo.findOneBy.mockResolvedValue(
          Object.assign(new User(), { id: 1 }),
        );
        mockScheduleRepo.findOne.mockResolvedValue(
          Object.assign(new Schedule(), { id: 1 }),
        );
        mockQueryGetOne.mockResolvedValue(null);
        mockDoctorRepo.findBy.mockResolvedValue([]);
        mockAppointmentRepo.create.mockImplementation(
          (data) => Object.assign(new Appointment(), data),
        );
        mockAppointmentRepo.save.mockImplementation(
          async (appointment) =>
            Object.assign(appointment, { id: 1 }),
        );
        await service.create(
          {
            ...validDto,
            status: 'confirmed',
            updated_by: 999,
          } as any,
          7,
        );
        expect(mockAppointmentRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            status: AppointmentStatus.PENDING,
            updated_by: 7,
          }),
        );
      });

      it('должен выбросить 409, если БД вернула конфликт уникальности', async () => {
        mockDoctorRepo.findOneBy.mockResolvedValue(
          Object.assign(new Doctor(), {
            id: 1,
            cabinet: '101',
          }),
        );

        mockUserRepo.findOneBy.mockResolvedValue(
          Object.assign(new User(), {
            id: 1,
          }),
        );

        mockScheduleRepo.findOne.mockResolvedValue(
          Object.assign(new Schedule(), {
            id: 1,
          }),
        );

        mockQueryGetOne.mockResolvedValue(null);
        mockDoctorRepo.findBy.mockResolvedValue([]);

        mockAppointmentRepo.create.mockImplementation(
          (data) => Object.assign(new Appointment(), data),
        );

        mockAppointmentRepo.save.mockRejectedValue({
          code: '23505',
        });

        await expect(
          service.create(validDto, 1),
        ).rejects.toThrow(
          'Врач или пациент уже занят в выбранное время',
        );

        expect(mockAppointmentRepo.save).toHaveBeenCalledTimes(1);
      });

      it('выбрасывает 500 при другой ошибке БД', async () => {
        (repo.create as jest.Mock).mockReturnValue(new AdminUser());
        (repo.save as jest.Mock).mockRejectedValue(Error('db'));

        await expect(
          service.create({
            firstname: 'Анна',
            lastname: 'Иванова',
            email: 'anna@example.com',
            password: 'StrongPass123',
          }),
        ).rejects.toThrow('Не удалось создать менеджера');

        expect(repo.save).toHaveBeenCalledTimes(1);
      });

  describe('findAll', () => {
    // Для этих тестов в queryBuilder нужно добавить leftJoinAndSelect, orderBy и getMany.

    it('должен вернуть все записи с врачом, пациентом и менеджером, по времени', () => {
      // Без фильтров → три leftJoinAndSelect, orderBy('a.visit_at', 'ASC'), { success: true, data }.
    });

    it('должен привести фильтры doctor_id, client_id, updated_by к числу', () => {
      // { doctor_id: '1', client_id: '2', updated_by: '3' } → where({ doctor_id: 1, client_id: 2, updated_by: 3 }).
    });

    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(BadRequestException);

        expect(repo.findOne).not.toHaveBeenCalled();
      },
    );

    it('должен фильтровать по статусу', () => {
      // { status: 'confirmed' } → where.status = CONFIRMED.
    });

    it('должен выбросить 400, если статус недопустимый', () => {
      // { status: 'booked' } → «Недопустимый статус записи».
    });

    it('должен фильтровать по дате внутри суток', () => {
      // { date: '2026-12-10' } → andWhere с from = 2026-12-10T00:00 и to = from + 24 часа.
    });

    it('должен выбросить 400, если дата не в формате YYYY-MM-DD', () => {
      // { date: '10.12.2026' } → «date должен быть в формате YYYY-MM-DD».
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

  describe('update', () => {
    it.each([0, -1, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(repo.delete).not.toHaveBeenCalled();
      },
    );

    it('возвращает 404 если менеджер не найден', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен изменить статус', () => {
      // { status: CONFIRMED } → сохранена запись со статусом CONFIRMED.
    });

    it('должен выбросить 400, если статус недопустимый', () => {
      // { status: 'booked' } → «Недопустимый статус записи», save не вызывался.
    });

    it('должен изменить комментарий или очистить его через null', () => {
      // { comment: 'перезвонить' } и { comment: null } → сохранены как есть.
    });

    it('должен выбросить 400, если comment не строка и не null', () => {
      // { comment: 123 } → «comment должен быть строкой или null».
    });

    it('должен записать в updated_by id менеджера', () => {
      // update(1, {}, 7) → сохранено updated_by: 7.
    });

    it('не должен менять visit_at, doctor_id и client_id', () => {
      // В data передать visit_at и doctor_id → в save старые значения.
    });

    it('должен выбросить 500 при ошибке сохранения', () => {
      // save бросает ошибку → «Не удалось обновить запись».
    });
  });

  describe('updateManagerDetails', () => {
    it.each([0, -1, 1.5, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(BadRequestException);

        expect(repo.findOne).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить 404, если запись не найдена', () => {
      // findOne возвращает null → «Запись не найдена».
    });

    it('должен выбросить 400, если статус недопустимый', () => {
      // { status: 'booked' } → «Недопустимый статус записи».
    });

    it('должен выбросить 400, если visit_at не дата', () => {
      // { visit_at: 'не дата' } → «Некорректная дата visit_at».
    });

    it('должен перенести запись и поставить статус RESCHEDULED', () => {
      // { visit_at: новое время } без status → visit_at обновлён, status = RESCHEDULED.
    });

    it('должен сохранить переданный статус при переносе', () => {
      // { visit_at, status: CONFIRMED } → status = CONFIRMED, а не RESCHEDULED.
    });

    it('не должен считать конфликтом саму переносимую запись', () => {
      // При переносе в проверку слота передан excludeId = id записи (andWhere с 'appointment.id != :excludeId').
    });

    it('должен выбросить 400, если нового времени нет в графике врача', () => {
      // scheduleRepo.findOne возвращает null → «Выбранное время отсутствует в графике врача».
    });

    it('должен выбросить 409, если новое время занято', () => {
      // getOne возвращает запись → ConflictException.
    });

    it('не должен проверять слот, если время не меняется', () => {
      // { status: CONFIRMED } → scheduleRepo.findOne не вызывался.
    });

    it('должен обновить комментарий и updated_by', () => {
      // { comment: 'перезвонить' }, managerId 7 → сохранены comment и updated_by: 7.
    });

    it('должен выбросить 409, если БД вернула конфликт уникальности', () => {
      // save бросает { code: '23505' } → «Врач или пациент уже занят в выбранное время».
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

    it('должен выбросить 404, если запись не найдена', () => {
      // delete возвращает { affected: 0 } → «Запись не найдена».
    });

    it('должен удалить запись', () => {
      // delete возвращает { affected: 1 } → { success: true, data: { message: 'Запись удалена' } }.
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

  describe('findOne', () => {
    it.each([0, -1, NaN])(
      'выбрасывает 400, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(BadRequestException);

        expect(repo.delete).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить 404, если запись не найдена', async () => {
      mockAppointmentRepo.findOne.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow(NotFoundException);
    });

    it('должен вернуть запись по ID', async () => {
      const appointment = Object.assign(
        new Appointment(),
        {
          id: 1,
          doctor_id: 1,
          client_id: 1,
        },
      );

      mockAppointmentRepo.findOne.mockResolvedValue(
        appointment,
      );

      const result = await service.findOne(1);

      expect(result.success).toBe(true);
      expect(result.data.id).toBe(1);
    });
  });
});
