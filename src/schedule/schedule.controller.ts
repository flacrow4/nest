import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ScheduleService } from './schedule.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('schedules')
@UseGuards(JwtAuthGuard)
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Post()
  create(@Body() data: any) {
    return this.scheduleService.create(data);
  }

  @Get()
  findAll() {
    return this.scheduleService.findAll();
  }

  @Get('available')
  findAvailable(
    @Query('doctor_id') doctorId: string,
    @Query('date') date: string,
  ) {
    return this.scheduleService.findAvailable(doctorId, date);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.scheduleService.remove(Number(id));
  }
}