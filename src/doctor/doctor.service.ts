
import {
  HttpException,
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Doctor } from './doctor.entity.js';

interface DoctorData {
  firstname: string;
  lastname: string;
  specialization: string;
  cabinet: string | number;
}

interface UpdateDoctorData {
  firstname?: string;
  lastname?: string;
  specialization?: string;
  cabinet?: string | number;
}

@Injectable()
export class DoctorService {
  constructor(
    @InjectRepository(Doctor)
    public readonly repo: Repository<Doctor>,
  ) {}

  private normalizeCabinet(value: string | number): string {
    const cabinet = String(value).trim();

    if (!/^\d+$/.test(cabinet)) {
      throw new BadRequestException(
        'Номер кабинета должен состоять только из цифр',
      );
    }

    const numericCabinet = Number(cabinet);

    if (
      !Number.isSafeInteger(numericCabinet) ||
      numericCabinet < 0
    ) {
      throw new BadRequestException(
        'Некорректный номер кабинета',
      );
    }

    return String(numericCabinet);
  }

  private validateData(data: DoctorData): void {
    if (
      typeof data.firstname !== 'string' ||
      !/^[a-zA-Zа-яА-ЯёЁ]+$/.test(data.firstname.trim())
    ) {
      throw new BadRequestException(
        'Имя врача должно содержать только буквы',
      );
    }

    if (
      typeof data.lastname !== 'string' ||
      !/^[a-zA-Zа-яА-ЯёЁ]+$/.test(data.lastname.trim())
    ) {
      throw new BadRequestException(
        'Фамилия врача должна содержать только буквы',
      );
    }

    if (
      typeof data.specialization !== 'string' ||
      !data.specialization.trim()
    ) {
      throw new BadRequestException(
        'Специализация обязательна',
      );
    }

    this.normalizeCabinet(data.cabinet);
  }

  async create(data: DoctorData) {
    this.validateData(data);

    const doctor = this.repo.create({
      firstname: data.firstname.trim(),
      lastname: data.lastname.trim(),
      specialization: data.specialization.trim(),
      cabinet: this.normalizeCabinet(data.cabinet),
    });

    try {
      return {
        success: true,
        data: await this.repo.save(doctor),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Врач с таким номером кабинета уже существует',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось создать врача',
      );
    }
  }

  async findAll() {
    try {
      return {
        success: true,
        data: await this.repo.find(),
      };
    } catch {
      throw new InternalServerErrorException(
        'Не удалось получить врачей',
      );
    }
  }

  async findOne(id: number) {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException(
        'ID должен быть положительным числом',
      );
    }

    try {
      const doctor = await this.repo.findOneBy({ id });

      if (!doctor) {
        throw new NotFoundException('Врач не найден');
      }

      return {
        success: true,
        data: doctor,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Не удалось получить врача',
      );
    }
  }

  async update(
    id: number,
    updateData: UpdateDoctorData,
  ) {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException(
        'ID должен быть положительным числом',
      );
    }

    const doctor = await this.repo.findOneBy({ id });

    if (!doctor) {
      throw new NotFoundException('Врач не найден');
    }

    const nextData: DoctorData = {
      firstname:
        updateData.firstname !== undefined
          ? updateData.firstname
          : doctor.firstname,
      lastname:
        updateData.lastname !== undefined
          ? updateData.lastname
          : doctor.lastname,
      specialization:
        updateData.specialization !== undefined
          ? updateData.specialization
          : doctor.specialization,
      cabinet:
        updateData.cabinet !== undefined
          ? updateData.cabinet
          : doctor.cabinet,
    };

    this.validateData(nextData);

    // Обновляем только разрешённые поля.
    doctor.firstname = nextData.firstname.trim();
    doctor.lastname = nextData.lastname.trim();
    doctor.specialization = nextData.specialization.trim();
    doctor.cabinet = this.normalizeCabinet(nextData.cabinet);

    try {
      return {
        success: true,
        data: await this.repo.save(doctor),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Этот номер кабинета уже закреплён за другим врачом',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось обновить врача',
      );
    }
  }

  async remove(id: number) {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException(
        'ID должен быть положительным числом',
      );
    }

    try {
      const result = await this.repo.delete(id);

      if (!result.affected) {
        throw new NotFoundException('Врач не найден');
      }

      return {
        success: true,
        data: {
          message: 'Врач удалён',
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23503') {
        throw new BadRequestException(
          'Нельзя удалить врача: у него есть записи или расписание',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось удалить врача',
      );
    }
  }
}
