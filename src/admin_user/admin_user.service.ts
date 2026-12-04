import { HttpException, Injectable, BadRequestException, NotFoundException, InternalServerErrorException, UnauthorizedException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHmac } from 'node:crypto';
import { promisify } from 'node:util';
import { AdminUser } from './admin_user.entity.js';

const scrypt = promisify(scryptCallback);

@Injectable()
export class AdminUserService {
  constructor(@InjectRepository(AdminUser) public repo: Repository<AdminUser>) {}

  private validateName(value: unknown, field: string): void {
    if (typeof value !== 'string' || !value.trim() || !/^[a-zA-Zа-яА-ЯёЁ -]+$/.test(value.trim())) {
      throw new BadRequestException(`${field} должно содержать только буквы`);
    }
  }

  private async hashPassword(password: string): Promise<string> {
    try {
      const salt = randomBytes(16).toString('hex');
      const derived = await scrypt(password, salt, 64) as Buffer;
      return `${salt}:${derived.toString('hex')}`;

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции hashPassword');
    }
  }

  private async verifyPassword(password: string, stored: string): Promise<boolean> {
    try {
      const [salt, hash] = stored.split(':');
      if (!salt || !hash) return false;
      const derived = await scrypt(password, salt, 64) as Buffer;
      const expected = Buffer.from(hash, 'hex');
      return expected.length === derived.length && timingSafeEqual(expected, derived);

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции verifyPassword');
    }
  }

  private createAccessToken(admin: AdminUser): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new InternalServerErrorException('Не задан JWT_SECRET в .env');
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: admin.id, email: admin.email, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8 })).toString('base64url');
    const unsigned = `${header}.${payload}`;
    return `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
  }

  async create(data: { firstname: string; lastname: string; email: string; password: string }) {
    try {
      this.validateName(data?.firstname, 'Имя');
      this.validateName(data?.lastname, 'Фамилия');
      const email = String(data?.email ?? '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) throw new BadRequestException('Укажите корректную электронную почту');
      if (typeof data?.password !== 'string' || data.password.length < 8 || data.password.length > 128) throw new BadRequestException('Пароль должен содержать от 8 до 128 символов');
      try {
        const admin = this.repo.create({ firstname: data.firstname.trim(), lastname: data.lastname.trim(), email, password_hash: await this.hashPassword(data.password) });
        const saved = await this.repo.save(admin);
        const { password_hash: _passwordHash, ...safeAdmin } = saved;
        return { success: true, data: safeAdmin };
      } catch (error) {
        if ((error as { code?: string })?.code === '23505') throw new ConflictException('Менеджер с такой почтой уже зарегистрирован');
        throw new InternalServerErrorException('Не удалось создать менеджера');
      }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции create');
    }
  }

  async login(data: { email: string; password: string }) {
    try {
      const email = String(data?.email ?? '').trim().toLowerCase();
      if (!email || typeof data?.password !== 'string' || !data.password) throw new BadRequestException('Укажите почту и пароль');
      const admin = await this.repo.createQueryBuilder('admin').addSelect('admin.password_hash').where('LOWER(admin.email) = :email', { email }).getOne();
      if (!admin || !(await this.verifyPassword(data.password, admin.password_hash))) throw new UnauthorizedException('Неверная почта или пароль');
      return { success: true, data: { access_token: this.createAccessToken(admin), token_type: 'Bearer', expires_in: 28800, admin: { id: admin.id, firstname: admin.firstname, lastname: admin.lastname, email: admin.email } } };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции login');
    }
  }

  async findAll() {
    try {
      try { return { success: true, data: await this.repo.find({ select: { id: true, firstname: true, lastname: true, email: true } }) }; }
      catch { throw new InternalServerErrorException('Не удалось получить список менеджеров'); }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findAll');
    }
  }

  async findOne(id: number) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const admin = await this.repo.findOne({ where: { id }, select: { id: true, firstname: true, lastname: true, email: true } });
      if (!admin) throw new NotFoundException('Менеджер не найден');
      return { success: true, data: admin };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции findOne');
    }
  }

  async update(id: number, data: Partial<Pick<AdminUser, 'firstname' | 'lastname'>>) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const admin = await this.repo.findOneBy({ id });
      if (!admin) throw new NotFoundException('Менеджер не найден');
      if (data.firstname !== undefined) this.validateName(data.firstname, 'Имя');
      if (data.lastname !== undefined) this.validateName(data.lastname, 'Фамилия');
      Object.assign(admin, data);
      try {
        const saved = await this.repo.save(admin);
        const { password_hash: _passwordHash, ...safeAdmin } = saved;
        return { success: true, data: safeAdmin };
      } catch { throw new InternalServerErrorException('Не удалось обновить данные менеджера'); }

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции update');
    }
  }

  async remove(id: number) {
    try {
      if (!Number.isInteger(id) || id < 1) throw new BadRequestException('ID должен быть положительным числом');
      const manager = await this.repo.findOne({ where: { id }, relations: { appointments: true } });
      if (!manager) throw new NotFoundException('Менеджер не найден');
      if (manager.appointments?.length) throw new BadRequestException('Нельзя удалить менеджера: за ним закреплены записи.');
      await this.repo.delete(id);
      return { success: true, data: { message: 'Менеджер удалён' } };

    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Внутренняя ошибка при выполнении операции remove');
    }
  }
}