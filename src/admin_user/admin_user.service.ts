import { Injectable, BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminUser } from './admin_user.entity.js';

@Injectable()
export class AdminUserService {
  constructor(@InjectRepository(AdminUser) public repo: Repository<AdminUser>) {}

  private validateName(value: unknown, field: string): void {
    if (typeof value !== 'string' || !value.trim() || !/^[a-zA-Zа-яА-ЯёЁ -]+$/.test(value.trim())) {
      throw new BadRequestException(`${field} должно содержать только буквы`);
    }
  }

  async create(data: { firstname: string; lastname: string }) {
    this.validateName(data?.firstname, 'Имя');
    this.validateName(data?.lastname, 'Фамилия');
    try {
      const admin = this.repo.create({ firstname: data.firstname.trim(), lastname: data.lastname.trim() });
      return { success: true, data: await this.repo.save(admin) };
    } catch {
      throw new InternalServerErrorException('Не удалось создать менеджера');
    }
  }

  async findAll() {
    try {
      return { success: true, data: await this.repo.find() };
    } catch {
      throw new InternalServerErrorException('Не удалось получить список менеджеров');
    }
  }

  async findOne(id: number) {
    if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    const admin = await this.repo.findOneBy({ id });
    if (!admin) throw new NotFoundException('Менеджер не найден');
    return { success: true, data: admin };
  }

  async update(id: number, data: Partial<Pick<AdminUser, 'firstname' | 'lastname'>>) {
    if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    const admin = await this.repo.findOneBy({ id });
    if (!admin) throw new NotFoundException('Менеджер не найден');
    if (data.firstname !== undefined) this.validateName(data.firstname, 'Имя');
    if (data.lastname !== undefined) this.validateName(data.lastname, 'Фамилия');
    Object.assign(admin, data);
    try {
      return { success: true, data: await this.repo.save(admin) };
    } catch {
      throw new InternalServerErrorException('Не удалось обновить данные менеджера');
    }
  }

  async remove(id: number) {
    if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
    const result = await this.repo.delete(id);
    if (!result.affected) throw new NotFoundException('Менеджер не найден');
    return { success: true, data: { message: 'Менеджер удалён' } };
  }
}