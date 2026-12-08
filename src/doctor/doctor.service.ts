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
import { Doctor } from '../doctor/doctor.entity.js';

@Injectable()
export class DoctorService {
  constructor(@InjectRepository(Doctor) public repo: Repository<Doctor>) {}

  private validateData(data: any): void {
    if (
      !data.firstname ||
      typeof data.firstname !== 'string' ||
      !/^[a-zA-Zа-яА-ЯёЁ]+$/.test(data.firstname)
    ) {
      throw new BadRequestException('Имя врача должно содержать только буквы');
    }
    if (
      !data.lastname ||
      typeof data.lastname !== 'string' ||
      !/^[a-zA-Zа-яА-ЯёЁ]+$/.test(data.lastname)
    ) {
      throw new BadRequestException('Фамилия врача должна содержать только буквы');
    }
    if (!data.specialization || typeof data.specialization !== 'string') {
      throw new BadRequestException('Специализация обязательна');
    }

    const cabinetStr = String(data.cabinet);
    if (!/^\d+$/.test(cabinetStr)) {
      throw new BadRequestException('Номер кабинета должен состоять только из цифр');
    }
    const cabinet = Number(data.cabinet);
    if (cabinet < 0) {
      throw new BadRequestException('Номер кабинета не может быть отрицательным');
    }
  }

  async create(data: any) {
    this.validateData(data);

    data.cabinet = String(Number(data.cabinet));

    try {
      return {
        success: true,
        data: await this.repo.save(this.repo.create(data)),
      };
    } catch (error) {
      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Врач с таким номером кабинета уже существует',
        );
      }
      throw new InternalServerErrorException('Не удалось создать врача');
    }
  }

  async findAll() {
    try {
      return { success: true, data: await this.repo.find() };
    } catch {
      throw new InternalServerErrorException('Не удалось получить врачей');
    }
  }

  async findOne(id: number) {
    if (isNaN(id) || id < 1) {
      throw new BadRequestException('ID должен быть положительным числом');
    }

    const doctor = await this.repo.findOneBy({ id });
    if (!doctor) {
      throw new NotFoundException('Врач не найден');
    }

    return { success: true, data: doctor };
  }

  async update(id: number, updateData: any) {
    if (isNaN(id) || id < 1) {
      throw new BadRequestException('ID должен быть положительным числом');
    }

    const doctor = await this.repo.findOneBy({ id });
    if (!doctor) {
      throw new NotFoundException('Врач не найден');
    }

    const dataToValidate = Object.assign({}, doctor, updateData);
    this.validateData(dataToValidate);

    if (updateData.cabinet !== undefined) {
      updateData.cabinet = String(Number(updateData.cabinet));
    }
    Object.assign(doctor, updateData);

    try {
      return { success: true, data: await this.repo.save(doctor) };
    } catch (error) {
      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Этот номер кабинета уже закреплён за другим врачом',
        );
      }
      throw new InternalServerErrorException('Не удалось обновить врача');
    }
  }

  async remove(id: number) {
    if (isNaN(id) || id < 1) {
      throw new BadRequestException('ID должен быть положительным числом');
    }

    try {
      const result = await this.repo.delete(id);
      if (result.affected === 0) {
        throw new NotFoundException('Врач не найден');
      }
      return { success: true, data: { message: 'Врач удален' } };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if ((error as { code?: string })?.code === '23503') {
        throw new BadRequestException(
          'Нельзя удалить врача: у него есть записи или расписание',
        );
      }
      throw new InternalServerErrorException('Не удалось удалить врача');
    }
  }
}