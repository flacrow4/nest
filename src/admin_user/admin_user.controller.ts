
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
} from '@nestjs/common';

import { AdminUserService } from './admin_user.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('admin-users')
@UseGuards(JwtAuthGuard)
export class AdminUserController {
  constructor(
    private readonly adminUserService: AdminUserService,
  ) {}

  @Post()
  create(
    @Body()
    data: {
      firstname: string;
      lastname: string;
      email: string;
      password: string;
    },
  ) {
    return this.adminUserService.create(data);
  }

  @Get()
  findAll() {
    return this.adminUserService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.adminUserService.findOne(Number(id));
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body()
    data: {
      firstname?: string;
      lastname?: string;
    },
  ) {
    return this.adminUserService.update(Number(id), data);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.adminUserService.remove(Number(id));
  }
}
