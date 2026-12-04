import { Controller, Get, Post, Body, Param, Patch, Delete } from '@nestjs/common';
import { AdminUserService } from './admin_user.service.js';

@Controller('admin-users')
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  @Post('login')
  login(@Body() data: { email: string; password: string }) {
    return this.adminUserService.login(data);
  }

  @Post()
  create(@Body() data: { firstname: string; lastname: string; email: string; password: string }) {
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
  update(@Param('id') id: string, @Body() data: { firstname?: string; lastname?: string }) {
    return this.adminUserService.update(Number(id), data);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.adminUserService.remove(Number(id));
  }
}