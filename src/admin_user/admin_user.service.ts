import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
  ConflictException,
  HttpException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  randomBytes,
  scrypt as scryptCallback,
} from 'node:crypto';

import { promisify } from 'node:util';

import { AdminUser } from './admin_user.entity.js';

const scrypt = promisify(scryptCallback);

@Injectable()
export class AdminUserService {
  constructor(
    @InjectRepository(AdminUser)
    public readonly repo: Repository<AdminUser>,
  ) {}

  private validateName(value: unknown, field: string): void {
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      !/^[a-zA-Zа-яА-ЯёЁ -]+$/.test(value.trim())
    ) {
      throw new BadRequestException(
        `${field} должно содержать только буквы`,
      );
    }
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const hash = (await scrypt(password, salt, 64)) as Buffer;

    return `${salt}:${hash.toString('hex')}`;
  }

  async create(data: {
    firstname: string;
    lastname: string;
    email: string;
    password: string;
  }) {
    try {
      this.validateName(data?.firstname, 'Имя');
      this.validateName(data?.lastname, 'Фамилия');

      const email = String(data?.email ?? '')
        .trim()
        .toLowerCase();

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 320
      ) {
        throw new BadRequestException(
          'Укажите корректную электронную почту',
        );
      }

      if (
        typeof data?.password !== 'string' ||
        data.password.length < 8 ||
        data.password.length > 128
      ) {
        throw new BadRequestException(
          'Пароль должен содержать от 8 до 128 символов',
        );
      }

      const admin = this.repo.create({
        firstname: data.firstname.trim(),
        lastname: data.lastname.trim(),
        email,
        password_hash: await this.hashPassword(data.password),
      });

      const saved = await this.repo.save(admin);

      return {
        success: true,
        data: {
          id: saved.id,
          firstname: saved.firstname,
          lastname: saved.lastname,
          email: saved.email,
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException(
          'Менеджер с такой почтой уже зарегистрирован',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось создать менеджера',
      );
    }
  }

  async findAll() {
    try {
      const admins = await this.repo.find({
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
        },
      });

      return {
        success: true,
        data: admins.map(({ id, firstname, lastname, email }) => ({
          id,
          firstname,
          lastname,
          email,
        })),
      };
    } catch {
      throw new InternalServerErrorException(
        'Не удалось получить список менеджеров',
      );
    }
  }

  async findOne(id: number) {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException(
        'ID должен быть положительным числом',
      );
    }

    const admin = await this.repo.findOne({
      where: { id },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        email: true,
      },
    });

    if (!admin) {
      throw new NotFoundException('Менеджер не найден');
    }

    return {
      success: true,
      data: {
        id: admin.id,
        firstname: admin.firstname,
        lastname: admin.lastname,
        email: admin.email,
      },
    };
  }

  async update(
    id: number,
    data: Partial<Pick<AdminUser, 'firstname' | 'lastname'>>,
  ) {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException(
        'ID должен быть положительным числом',
      );
    }

    const admin = await this.repo.findOneBy({ id });

    if (!admin) {
      throw new NotFoundException('Менеджер не найден');
    }

    if (data.firstname !== undefined) {
      this.validateName(data.firstname, 'Имя');
      admin.firstname = data.firstname.trim();
    }

    if (data.lastname !== undefined) {
      this.validateName(data.lastname, 'Фамилия');
      admin.lastname = data.lastname.trim();
    }

    try {
      const saved = await this.repo.save(admin);

      return {
        success: true,
        data: {
          id: saved.id,
          firstname: saved.firstname,
          lastname: saved.lastname,
          email: saved.email,
        },
      };
    } catch {
      throw new InternalServerErrorException(
        'Не удалось обновить данные менеджера',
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
        throw new NotFoundException('Менеджер не найден');
      }

      return {
        success: true,
        data: {
          message: 'Менеджер удалён',
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if ((error as { code?: string })?.code === '23503') {
        throw new InternalServerErrorException(
          'Не удалось удалить менеджера. Проверьте внешний ключ appointment.updated_by: он должен иметь ON DELETE SET NULL',
        );
      }

      throw new InternalServerErrorException(
        'Не удалось удалить менеджера',
      );
    }
  }
}