import { Controller, Get, Post, Body, Param, Delete, Query } from '@nestjs/common';
import { ScheduleService } from './schedule.service.js';

@Controller('schedules')
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}
  @Post() create(@Body() data: any) { return this.scheduleService.create(data); }
  @Get() findAll() { return this.scheduleService.findAll(); }
  @Get('available') findAvailable(@Query('doctor_id') doctorId: string, @Query('date') date: string) {
    return this.scheduleService.findAvailable(doctorId, date);
  }
  @Delete(':id') remove(@Param('id') id: string) { return this.scheduleService.remove(Number(id)); }
}