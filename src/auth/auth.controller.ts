
import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { LoginDto } from './dto/login.dto.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('login')
  login(@Body() data: LoginDto) {
    return this.authService.login(data);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(
    @Headers('authorization') authorization: string,
  ) {
    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Токен не передан',
      );
    }

    const token = authorization.slice(7).trim();

    return this.authService.logout(token);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(
    @Req() request: { user: { id: number } },
  ) {
    return this.authService.getCurrentAdmin(
      request.user.id,
    );
  }
}
