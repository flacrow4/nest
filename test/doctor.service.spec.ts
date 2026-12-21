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
import type { DeleteResult } from 'typeorm';

import { DoctorService } from '../src/doctor/doctor.service.js';
import { Doctor } from '../src/doctor/doctor.entity.js';

import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

const mockDoctorRepo = {
  save: jest.fn<(doctor: Doctor) => Promise<Doctor>>(),
  findOneBy: jest.fn<
    (criteria: { id: number }) => Promise<Doctor | null>
  >(),
  find: jest.fn<() => Promise<Doctor[]>>(),
  delete: jest.fn<(id: number) => Promise<DeleteResult>>(),
  create: jest.fn<(data: Partial<Doctor>) => Doctor>(),
};

const validData = {
  firstname: 'Иван',
  lastname: 'Иванов',
  specialization: 'Терапевт',
  cabinet: '101',
};

const createDoctor = (overrides: Partial<Doctor> = {}): Doctor =>
  Object.assign(new Doctor(), {
    id: 1,
    firstname: 'Иван',
    lastname: 'Иванов',
    specialization: 'Терапевт',
    cabinet: '101',
    ...overrides,
  });

describe('DoctorService', () => {
  let service: DoctorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DoctorService,
        {
          provide: getRepositoryToken(Doctor),
          useValue: mockDoctorRepo,
        },
      ],
    }).compile();

    service = module.get<DoctorService>(DoctorService);

    mockDoctorRepo.create.mockImplementation((data) =>
      Object.assign(new Doctor(), data),
    );

    mockDoctorRepo.save.mockImplementation(async (doctor) => doctor);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('должен выбросить BadRequestException, если в кабинете буквы', async () => {
      await expect(
        service.create({
          ...validData,
          cabinet: '101A',
        }),
      ).rejects.toThrow(
        'Номер кабинета должен состоять только из цифр',
      );

      expect(mockDoctorRepo.create).not.toHaveBeenCalled();
      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить BadRequestException, если кабинет отрицательный', async () => {
      await expect(
        service.create({
          ...validData,
          cabinet: '-5',
        }),
      ).rejects.toThrow(
        'Номер кабинета должен состоять только из цифр',
      );

      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен успешно создать врача', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.create.mockReturnValue(doctor);
      mockDoctorRepo.save.mockResolvedValue(doctor);

      const result = await service.create({ ...validData });

      expect(result).toEqual({
        success: true,
        data: doctor,
      });

      expect(mockDoctorRepo.create).toHaveBeenCalledWith({
        firstname: 'Иван',
        lastname: 'Иванов',
        specialization: 'Терапевт',
        cabinet: '101',
      });

      expect(mockDoctorRepo.save).toHaveBeenCalledWith(doctor);
    });

    it('должен выбросить BadRequestException, если имя содержит цифры', async () => {
      await expect(
        service.create({
          ...validData,
          firstname: 'Анна1',
        }),
      ).rejects.toThrow(
        'Имя врача должно содержать только буквы',
      );

      expect(mockDoctorRepo.create).not.toHaveBeenCalled();
      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить BadRequestException, если фамилия содержит цифры', async () => {
      await expect(
        service.create({
          ...validData,
          lastname: 'Иванов1',
        }),
      ).rejects.toThrow(
        'Фамилия врача должна содержать только буквы',
      );

      expect(mockDoctorRepo.create).not.toHaveBeenCalled();
      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it.each([
      ['Анна-Мария', 'Иванова'],
      ['Анна Мария', 'Иванова'],
      ['Анна', 'Иванова-Петрова'],
      ['Анна', 'Иванова Петрова'],
    ])(
      'должен запрещать дефисы и пробелы внутри имени и фамилии',
      async (firstname, lastname) => {
        await expect(
          service.create({
            ...validData,
            firstname,
            lastname,
          }),
        ).rejects.toThrow(BadRequestException);

        expect(mockDoctorRepo.save).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить BadRequestException, если специализация пустая', async () => {
      await expect(
        service.create({
          ...validData,
          specialization: '',
        }),
      ).rejects.toThrow('Специализация обязательна');

      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить BadRequestException, если специализация состоит из пробелов', async () => {
      await expect(
        service.create({
          ...validData,
          specialization: '   ',
        }),
      ).rejects.toThrow('Специализация обязательна');

      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен принимать кабинет числом и сохранять строкой', async () => {
      await service.create({
        ...validData,
        cabinet: 101,
      });

      expect(mockDoctorRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          cabinet: '101',
        }),
      );
    });

    it('должен убирать ведущие нули в номере кабинета', async () => {
      await service.create({
        ...validData,
        cabinet: '007',
      });

      expect(mockDoctorRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          cabinet: '7',
        }),
      );
    });

    it('должен выбросить BadRequestException, если номер кабинета слишком большой', async () => {
      await expect(
        service.create({
          ...validData,
          cabinet: '99999999999999999999',
        }),
      ).rejects.toThrow('Некорректный номер кабинета');

      expect(mockDoctorRepo.create).not.toHaveBeenCalled();
      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен обрезать пробелы по краям полей', async () => {
      await service.create({
        firstname: '  Иван  ',
        lastname: '  Иванов  ',
        specialization: '  Терапевт  ',
        cabinet: ' 007 ',
      });

      expect(mockDoctorRepo.create).toHaveBeenCalledWith({
        firstname: 'Иван',
        lastname: 'Иванов',
        specialization: 'Терапевт',
        cabinet: '7',
      });
    });

    it('должен разрешать кабинет с номером 0', async () => {
      await service.create({
        ...validData,
        cabinet: '0',
      });

      expect(mockDoctorRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          cabinet: '0',
        }),
      );
    });

    it('должен выбросить ConflictException, если кабинет уже занят', async () => {
      mockDoctorRepo.save.mockRejectedValue({
        code: '23505',
      });

      await expect(
        service.create({
          ...validData,
          cabinet: 103,
        }),
      ).rejects.toThrow(
        'Врач с таким номером кабинета уже существует',
      );

      await expect(
        service.create({
          ...validData,
          cabinet: 103,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('должен выбросить InternalServerErrorException при другой ошибке БД', async () => {
      mockDoctorRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.create({ ...validData }),
      ).rejects.toThrow(
        'Не удалось создать врача',
      );

      await expect(
        service.create({ ...validData }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('findAll', () => {
    it('должен возвращать список врачей', async () => {
      const doctors = [
        createDoctor(),
        createDoctor({
          id: 2,
          firstname: 'Мария',
          lastname: 'Петрова',
          specialization: 'Хирург',
          cabinet: '102',
        }),
      ];

      mockDoctorRepo.find.mockResolvedValue(doctors);

      const result = await service.findAll();

      expect(result).toEqual({
        success: true,
        data: doctors,
      });

      expect(mockDoctorRepo.find).toHaveBeenCalledTimes(1);
    });

    it('должен возвращать пустой массив, если врачей нет', async () => {
      mockDoctorRepo.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual({
        success: true,
        data: [],
      });
    });

    it('должен выбросить InternalServerErrorException при ошибке БД', async () => {
      mockDoctorRepo.find.mockRejectedValue(new Error('db'));

      await expect(
        service.findAll(),
      ).rejects.toThrow('Не удалось получить врачей');
    });
  });

  describe('findOne', () => {
    it.each([0, -1, 1.5, NaN])(
      'должен выбросить BadRequestException, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.findOne(id),
        ).rejects.toThrow(
          'ID должен быть положительным числом',
        );

        expect(mockDoctorRepo.findOneBy).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить NotFoundException, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.findOne(1),
      ).rejects.toThrow('Врач не найден');

      expect(mockDoctorRepo.findOneBy).toHaveBeenCalledWith({
        id: 1,
      });
    });

    it('должен вернуть врача по ID', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      const result = await service.findOne(1);

      expect(result).toEqual({
        success: true,
        data: doctor,
      });

      expect(mockDoctorRepo.findOneBy).toHaveBeenCalledWith({
        id: 1,
      });
    });

    it('должен выбросить InternalServerErrorException при ошибке БД', async () => {
      mockDoctorRepo.findOneBy.mockRejectedValue(new Error('db'));

      await expect(
        service.findOne(1),
      ).rejects.toThrow('Не удалось получить врача');
    });
  });

  describe('update', () => {
    it.each([0, -1, 1.5, NaN])(
      'должен выбросить BadRequestException, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.update(id, {
            specialization: 'Хирург',
          }),
        ).rejects.toThrow(
          'ID должен быть положительным числом',
        );

        expect(mockDoctorRepo.findOneBy).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить NotFoundException, если врач не найден', async () => {
      mockDoctorRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.update(1, {
          specialization: 'Хирург',
        }),
      ).rejects.toThrow('Врач не найден');

      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен обновить только переданные поля', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      const result = await service.update(1, {
        specialization: 'Хирург',
      });

      expect(result.success).toBe(true);

      expect(mockDoctorRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          firstname: 'Иван',
          lastname: 'Иванов',
          specialization: 'Хирург',
          cabinet: '101',
        }),
      );
    });

    it('должен проверять итоговые данные перед обновлением', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      await expect(
        service.update(1, {
          firstname: 'Иван1',
        }),
      ).rejects.toThrow(
        'Имя врача должно содержать только буквы',
      );

      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен выбросить BadRequestException при пустой специализации', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      await expect(
        service.update(1, {
          specialization: '   ',
        }),
      ).rejects.toThrow('Специализация обязательна');

      expect(mockDoctorRepo.save).not.toHaveBeenCalled();
    });

    it('должен нормализовать новый номер кабинета', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      await service.update(1, {
        cabinet: ' 007 ',
      });

      expect(mockDoctorRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          cabinet: '7',
        }),
      );
    });

    it('не должен менять поля вне списка разрешённых', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      await service.update(
        1,
        {
          firstname: 'Мария',
          id: 999,
        } as any,
      );

      expect(mockDoctorRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          firstname: 'Мария',
        }),
      );
    });

    it('должен обрезать пробелы в обновляемых полях', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);

      await service.update(1, {
        firstname: '  Мария  ',
        specialization: '  Хирург  ',
      });

      expect(mockDoctorRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          firstname: 'Мария',
          specialization: 'Хирург',
        }),
      );
    });

    it('должен выбросить ConflictException, если новый кабинет занят', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);
      mockDoctorRepo.save.mockRejectedValue({
        code: '23505',
      });

      await expect(
        service.update(1, {
          cabinet: '102',
        }),
      ).rejects.toThrow(
        'Этот номер кабинета уже закреплён за другим врачом',
      );

      expect(mockDoctorRepo.save).toHaveBeenCalled();
    });

    it('должен выбросить InternalServerErrorException при другой ошибке БД', async () => {
      const doctor = createDoctor();

      mockDoctorRepo.findOneBy.mockResolvedValue(doctor);
      mockDoctorRepo.save.mockRejectedValue(new Error('db'));

      await expect(
        service.update(1, {
          specialization: 'Хирург',
        }),
      ).rejects.toThrow('Не удалось обновить врача');
    });
  });

  describe('remove', () => {
    it.each([0, -1, 1.5, NaN])(
      'должен выбросить BadRequestException, если ID некорректен: %s',
      async (id) => {
        await expect(
          service.remove(id),
        ).rejects.toThrow(
          'ID должен быть положительным числом',
        );

        expect(mockDoctorRepo.delete).not.toHaveBeenCalled();
      },
    );

    it('должен выбросить NotFoundException, если врач не найден', async () => {
      mockDoctorRepo.delete.mockResolvedValue({
        raw: [],
        affected: 0,
      });

      await expect(
        service.remove(1),
      ).rejects.toThrow('Врач не найден');

      expect(mockDoctorRepo.delete).toHaveBeenCalledWith(1);
    });

    it('должен успешно удалить врача', async () => {
      mockDoctorRepo.delete.mockResolvedValue({
        raw: [],
        affected: 1,
      });

      const result = await service.remove(1);

      expect(result).toEqual({
        success: true,
        data: {
          message: 'Врач удалён',
        },
      });

      expect(mockDoctorRepo.delete).toHaveBeenCalledWith(1);
    });

    it('должен выбросить BadRequestException, если у врача есть записи или расписание', async () => {
      mockDoctorRepo.delete.mockRejectedValue({
        code: '23503',
      });

      await expect(
        service.remove(1),
      ).rejects.toThrow(
        'Нельзя удалить врача: у него есть записи или расписание',
      );

      expect(mockDoctorRepo.delete).toHaveBeenCalledWith(1);
    });

    it('должен выбросить InternalServerErrorException при другой ошибке БД', async () => {
      mockDoctorRepo.delete.mockRejectedValue(new Error('db'));

      await expect(
        service.remove(1),
      ).rejects.toThrow('Не удалось удалить врача');
    });
  });
});
