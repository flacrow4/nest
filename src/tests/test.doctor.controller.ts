import { Controller, Get, Post, Body, Param, Patch, Delete } from '@nestjs/common';
import { DoctorService } from '../doctor/doctor.service'; // Путь на уровень выше

@Controller('test/doctors') // Префикс test/
export class TestDoctorController {
  constructor(private readonly doctorService: DoctorService) {}

  // C - Create
  @Post()
  async create(@Body() createDoctorDto: any) {
    return await this.doctorService.create(createDoctorDto);
  }

  // L - List
  @Get()
  async findAll() {
    return await this.doctorService.findAll();
  }

  // R - Read
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.doctorService.findOne(+id);
  }

  // U - Update
  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateData: any) {
    return await this.doctorService.update(+id, updateData);
  }

  // D - Delete
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return await this.doctorService.remove(+id);
  }
}