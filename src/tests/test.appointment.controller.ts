import { Controller, Get, Post, Body, Param, Patch, Delete } from '@nestjs/common';
import { AppointmentService } from '../appointment/appointment.service'; // Путь на уровень выше

@Controller('test/appointments') // Префикс test/
export class TestAppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  // C - Create
  @Post()
  async create(@Body() createAppointmentDto: any) {
    return await this.appointmentService.create(createAppointmentDto);
  }

  // L - List
  @Get()
  async findAll() {
    return await this.appointmentService.findAll();
  }

  // R - Read
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.appointmentService.findOne(+id);
  }

  // U - Update (Обновление статуса)
  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateData: any) {
    return await this.appointmentService.update(+id, updateData);
  }

  // D - Delete
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return await this.appointmentService.remove(+id);
  }
}