
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import { AuthService } from '../auth.service.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: {
        authorization?: string;
      };
      user?: {
        id: number;
        email: string;
      };
    }>();

    const authorization = request.headers.authorization;

    if (
      !authorization ||
      !/^Bearer\s+/i.test(authorization)
    ) {
      throw new UnauthorizedException(
        'Необходима авторизация',
      );
    }

    const token = authorization
      .replace(/^Bearer\s+/i, '')
      .trim();

    if (!token) {
      throw new UnauthorizedException(
        'Токен не передан',
      );
    }

    const payload =
      await this.authService.validateAccessToken(token);

    request.user = {
      id: payload.sub,
      email: payload.email,
    };

    return true;
  }
}
