import { Controller, Get, Post, Body, Param, Delete } from '@nestjs/common';
import { ScheduleService } from '../schedule/schedule.service'; // Путь на уровень выше

@Controller('test/schedules') // Префикс test/
export class TestScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  // C - Create
  @Post()
  async create(@Body() createScheduleDto: any) {
    return await this.scheduleService.create(createScheduleDto);
  }

  // L - List
  @Get()
  async findAll() {
    return await this.scheduleService.findAll();
  }

  // D - Delete
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return await this.scheduleService.remove(+id);
  }
}