import { ConfigService } from '@nestjs/config';

import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  createHmac,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';

import { promisify } from 'node:util';

import { AdminUser } from '../admin_user/admin_user.entity.js';
import type { JwtPayload } from './auth.interfaces.js';

const scrypt = promisify(scryptCallback);

@Injectable()
export class AuthService {
  private readonly revokedTokens = new Map<string, number>();

  constructor(
    @InjectRepository(AdminUser)
    private readonly adminUserRepository: Repository<AdminUser>,
    private readonly configService: ConfigService,
  ) {}

  private getSecret(): string {
    const secret = this.configService.get<string>('JWT_SECRET');

    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException(
        'JWT_SECRET должен содержать не менее 32 символов',
      );
    }

    return secret;
  }

  private async verifyPassword(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    const [salt, hash] = storedHash.split(':');

    if (!salt || !hash) {
      return false;
    }

    const actualHash = (await scrypt(
      password,
      salt,
      64,
    )) as Buffer;

    const expectedHash = Buffer.from(hash, 'hex');

    return (
      actualHash.length === expectedHash.length &&
      timingSafeEqual(actualHash, expectedHash)
    );
  }

  private createAccessToken(admin: AdminUser): string {
    const now = Math.floor(Date.now() / 1000);

    const payload: JwtPayload = {
      sub: admin.id,
      email: admin.email,
      iat: now,
      exp: now + 60 * 60 * 8,
      jti: randomUUID(),
    };

    const header = Buffer.from(
      JSON.stringify({
        alg: 'HS256',
        typ: 'JWT',
      }),
    ).toString('base64url');

    const encodedPayload = Buffer.from(
      JSON.stringify(payload),
    ).toString('base64url');

    const unsignedToken = `${header}.${encodedPayload}`;

    const signature = createHmac(
      'sha256',
      this.getSecret(),
    )
      .update(unsignedToken)
      .digest('base64url');

    return `${unsignedToken}.${signature}`;
  }

  verifyAccessToken(token: string): JwtPayload {
    try {
      const parts = token.split('.');

      if (parts.length !== 3) {
        throw new UnauthorizedException(
          'Некорректный токен',
        );
      }

      const [header, payload, signature] = parts;

      const parsedHeader = JSON.parse(
        Buffer.from(header, 'base64url').toString('utf8'),
      );

      if (
        parsedHeader.alg !== 'HS256' ||
        parsedHeader.typ !== 'JWT'
      ) {
        throw new UnauthorizedException(
          'Недопустимый алгоритм токена',
        );
      }

      const unsignedToken = `${header}.${payload}`;

      const expectedSignature = createHmac(
        'sha256',
        this.getSecret(),
      )
        .update(unsignedToken)
        .digest();

      const actualSignature = Buffer.from(
        signature,
        'base64url',
      );

      if (
        expectedSignature.length !== actualSignature.length ||
        !timingSafeEqual(
          expectedSignature,
          actualSignature,
        )
      ) {
        throw new UnauthorizedException(
          'Недействительная подпись токена',
        );
      }

      const decoded = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      ) as JwtPayload;

      if (
        !Number.isInteger(decoded.sub) ||
        decoded.sub < 1 ||
        typeof decoded.email !== 'string' ||
        typeof decoded.jti !== 'string' ||
        !Number.isInteger(decoded.exp) ||
        decoded.exp <= Math.floor(Date.now() / 1000)
      ) {
        throw new UnauthorizedException(
          'Токен истёк или некорректен',
        );
      }

      this.removeExpiredTokens();

      if (this.revokedTokens.has(decoded.jti)) {
        throw new UnauthorizedException(
          'Токен отозван',
        );
      }

      return decoded;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException(
        'Недействительный токен',
      );
    }
  }

  async validateAccessToken(
    token: string,
  ): Promise<JwtPayload> {
    const payload = this.verifyAccessToken(token);

    const admin = await this.adminUserRepository.findOne({
      where: {
        id: payload.sub,
      },
      select: {
        id: true,
        email: true,
      },
    });

    if (!admin || admin.email !== payload.email) {
      throw new UnauthorizedException(
        'Менеджер не найден или его учётная запись недействительна',
      );
    }

    return payload;
  }

  async login(data: {
    email: string;
    password: string;
  }) {
    const email = String(data?.email ?? '')
      .trim()
      .toLowerCase();

    if (
      !email ||
      typeof data?.password !== 'string' ||
      !data.password
    ) {
      throw new BadRequestException(
        'Укажите почту и пароль',
      );
    }

    const admin = await this.adminUserRepository
      .createQueryBuilder('admin')
      .addSelect('admin.password_hash')
      .where('LOWER(admin.email) = :email', { email })
      .getOne();

    if (
      !admin ||
      !(await this.verifyPassword(
        data.password,
        admin.password_hash,
      ))
    ) {
      throw new UnauthorizedException(
        'Неверная почта или пароль',
      );
    }

    const accessToken = this.createAccessToken(admin);

    return {
      success: true,
      data: {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 28800,
        admin: {
          id: admin.id,
          firstname: admin.firstname,
          lastname: admin.lastname,
          email: admin.email,
        },
      },
    };
  }

  logout(
    token: string,
  ): { success: boolean; message: string } {
    const payload = this.verifyAccessToken(token);

    this.revokedTokens.set(
      payload.jti,
      payload.exp,
    );

    return {
      success: true,
      message: 'Выход из системы выполнен',
    };
  }

  async getCurrentAdmin(id: number) {
    const admin = await this.adminUserRepository.findOne({
      where: { id },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        email: true,
      },
    });

    if (!admin) {
      throw new UnauthorizedException(
        'Менеджер не найден',
      );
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

  private removeExpiredTokens(): void {
    const now = Math.floor(Date.now() / 1000);

    for (const [jti, expiresAt] of this.revokedTokens.entries()) {
      if (expiresAt <= now) {
        this.revokedTokens.delete(jti);
      }
    }
  }
}