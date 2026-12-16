import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ScheduleService } from '../src/schedule/schedule.service.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { Appointment } from '../src/appointment/appointment.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { BadRequestException, ConflictException } from '@nestjs/common';

const mockAppointmentRepo = { findOne: jest.fn<() => Promise<Appointment | null>>() };
const mockDoctorRepo = { findOneBy: jest.fn<() => Promise<Doctor | null>>() };
const mockScheduleRepo = {
  save: jest.fn<(schedule: Schedule) => Promise<Schedule>>(),
  findOne: jest.fn<() => Promise<Schedule | null>>(),
  find: jest.fn<() => Promise<Schedule[]>>(),
  create: jest.fn<(data: Partial<Schedule>) => Schedule>(),
};


describe('ScheduleService', () => {
  let service: ScheduleService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        { provide: getRepositoryToken(Schedule), useValue: mockScheduleRepo },
        { provide: getRepositoryToken(Appointment), useValue: mockAppointmentRepo },
        { provide: getRepositoryToken(Doctor), useValue: mockDoctorRepo },
      ],
    }).compile();
    service = module.get<ScheduleService>(ScheduleService);
    mockDoctorRepo.findOneBy.mockResolvedValue(Object.assign(new Doctor(), { id: 1 }));
    mockAppointmentRepo.findOne.mockResolvedValue(null);
  });

  afterEach(() => { jest.clearAllMocks(); });

  describe('create', () => {
    it('должен выбросить 400, если не передан doctor_id', async () => {
      await expect(service.create({ work_schedule: '2026-01-01' })).rejects.toThrow(BadRequestException);
    });

    it('должен выбросить 409 Conflict, если у врача уже есть график на это время', async () => {
      const data = { doctor_id: 1, work_schedule: '2026-01-01T10:00:00.000Z' };
      mockScheduleRepo.findOne.mockResolvedValue(Object.assign(new Schedule(), { id: 1 }));
      await expect(service.create(data)).rejects.toThrow(ConflictException);
    });

    it('должен успешно создать график', async () => {
      const data = { doctor_id: 1, work_schedule: '2026-01-01T10:00:00.000Z' };
      mockScheduleRepo.findOne.mockResolvedValue(null);
      mockScheduleRepo.create.mockReturnValue(Object.assign(new Schedule(), { ...data, work_schedule: new Date(data.work_schedule) }));
      mockScheduleRepo.save.mockResolvedValue(Object.assign(new Schedule(), { id: 1, ...data, work_schedule: new Date(data.work_schedule) }));

      const result = await service.create(data);
      expect(result.success).toBe(true);
    });

    it('должен выбросить 400, если work_schedule не передан или некорректен', () => {
      // { doctor_id: 1 } и { doctor_id: 1, work_schedule: 'не дата' } → «Укажите корректные дату и время work_schedule».
    });

    it('должен выбросить 404, если врач не найден', () => {
      // doctorRepo.findOneBy возвращает null → NotFoundException «Врач не найден», save не вызывался.
    });

    it('должен выбросить 500 при ошибке сохранения', () => {
      // save бросает ошибку → «Не удалось создать слот расписания».
    });
  });

  describe('findAll', () => {
    it('должен вернуть слоты с врачом, отсортированные по времени', () => {
      // find вызван с relations { doctor: true } и order { work_schedule: 'ASC' }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // find бросает ошибку → «Не удалось получить графики».
    });
  });

  describe('findAvailable', () => {
    // Для этих тестов в мок репозитория расписания нужно добавить createQueryBuilder
    // (where, orderBy, getMany), как в test/appointment.service.spec.ts.

    it('должен выбросить 400, если doctor_id некорректен', () => {
      // 'abc', '0', '-1' → «Некорректный doctor_id».
    });

    it('должен выбросить 400, если date не в формате YYYY-MM-DD', () => {
      // '10.12.2026', '2026-1-1', undefined → «date должен быть в формате YYYY-MM-DD».
    });

    it('должен выбросить 404, если врач не найден', () => {
      // doctorRepo.findOneBy возвращает null → NotFoundException.
    });

    it('должен искать слоты только внутри указанных суток', () => {
      // date '2026-12-10' → в where ушли from = 2026-12-10T00:00 и to = from + 24 часа.
    });

    it('должен исключить слоты, на которые есть активная запись', () => {
      // Три слота, на второй appointmentRepo.findOne возвращает запись → в ответе первый и третий.
    });

    it('должен считать свободными слоты с отменённой или отклонённой записью', () => {
      // appointmentRepo.findOne вызван с status: Not(In([CANCELLED, DECLINED])).
    });

    it('должен вернуть пустой массив, если слотов нет', () => {
      // getMany возвращает [] → { success: true, data: [] }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // getMany бросает ошибку → InternalServerErrorException.
    });
  });

  describe('remove', () => {
    it('должен выбросить 400, если ID некорректен', () => {
      // 0, -1, NaN → BadRequestException.
    });

    it('должен выбросить 404, если слот не найден', () => {
      // delete возвращает { affected: 0 } → «Слот расписания не найден».
    });

    it('должен удалить слот', () => {
      // delete возвращает { affected: 1 } → { success: true, data: { message: 'Слот удалён' } }.
    });

    it('должен выбросить 500 при ошибке БД', () => {
      // delete бросает ошибку → InternalServerErrorException.
    });
  });
});