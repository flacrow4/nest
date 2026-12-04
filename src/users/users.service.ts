import { HttpException, Injectable, BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity.js'; // <--- Правильный импорт User

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) public repo: Repository<User>) {}

  private validateData(data: any): void {
    if (!data.firstname || typeof data.firstname !== 'string' || !/^[a-zA-Zа-яА-ЯёЁ]+$/.test(data.firstname)) {
      throw new BadRequestException('Имя должно содержать только буквы');
    }
    if (!data.lastname || typeof data.lastname !== 'string' || !/^[a-zA-Zа-яА-ЯёЁ]+$/.test(data.lastname)) {
      throw new BadRequestException('Фамилия должна содержать только буквы');
    }

    const ageStr = String(data.age);
    if (!/^\d+$/.test(ageStr)) {
      throw new BadRequestException('Возраст должен состоять только из цифр (без знаков и пробелов)');
    }
    const age = Number(data.age);
    if (age < 0 || age > 150) {
      throw new BadRequestException('Возраст должен быть в диапазоне от 0 до 150');
    }

    if (data.phone !== undefined && data.phone !== null && (typeof data.phone !== 'string' || !/^\+?[0-9() -]{7,30}$/.test(data.phone.trim()))) {
      throw new BadRequestException('Телефон должен содержать от 7 до 30 символов и допустимые символы номера');
    }

    if (!data.policy || !/^\d{12}$/.test(data.policy)) {
      throw new BadRequestException('Полис ОМС должен состоять ровно из 12 цифр');
    }
  }

  async create(createUserDto: any) {
    try {
      this.validateData(createUserDto);
      try {
        createUserDto.age = Number(createUserDto.age);
        if (createUserDto.phone) createUserDto.phone = createUserDto.phone.replace(/[() -]/g, '');
        return { success: true, data: await this.repo.save(this.repo.create(createUserDto)) };
      } catch (error) {
        if ((error as { code?: string })?.code === '23505') throw new BadRequestException('Пользователь с таким полисом или номером телефона уже существует');
        throw new InternalServerErrorException('Не удалось сохранить пользователя из-за сбоя сервера');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции create');
    }
  }

  async findAll() {
    try {
      try {
        return { success: true, data: await this.repo.find() };
      } catch {
        throw new InternalServerErrorException('Не удалось получить список пользователей');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findAll');
    }
  }

  async findOne(id: number) {
    try {
      if (isNaN(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      try {
        const user = await this.repo.findOneBy({ id });
        if (!user) throw new NotFoundException('Пользователь с таким ID не найден');
        return { success: true, data: user };
      } catch (error) {
        if (error instanceof NotFoundException) throw error;
        throw new InternalServerErrorException('Сбой сервера при поиске пользователя');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findOne');
    }
  }

  async update(id: number, updateData: any) {
    try {
      if (isNaN(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      try {
        const user = await this.repo.findOneBy({ id });
        if (!user) throw new NotFoundException('Пользователь не найден');

        const dataToValidate = Object.assign({}, user, updateData);
        this.validateData(dataToValidate);

        if (updateData.age !== undefined) updateData.age = Number(updateData.age);
        if (updateData.phone) updateData.phone = updateData.phone.replace(/[() -]/g, '');
        Object.assign(user, updateData);
        return { success: true, data: await this.repo.save(user) };
      } catch (error) {
        if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
        if ((error as { code?: string })?.code === '23505') throw new BadRequestException('Пользователь с таким полисом или номером телефона уже существует');
        throw new InternalServerErrorException('Не удалось обновить пользователя из-за сбоя сервера');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции update');
    }
  }

  async remove(id: number) {
    try {
      if (isNaN(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      try {
        const result = await this.repo.delete(id);
        if (result.affected === 0) throw new NotFoundException('Пользователь не найден');
        return { success: true, data: { message: 'Пользователь удален' } };
      } catch (error) {
        if (error instanceof NotFoundException) throw error;
        if ((error as { code?: string })?.code === '23503') throw new BadRequestException('Нельзя удалить пациента: у него есть записи на приём');
        throw new InternalServerErrorException('Не удалось удалить пользователя из-за сбоя сервера');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции remove');
    }
  }
}