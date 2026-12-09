
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';

import { DoctorService } from './doctor.service.js';

interface CreateDoctorDto {
  firstname: string;
  lastname: string;
  specialization: string;
  cabinet: string | number;
}

interface UpdateDoctorDto {
  firstname?: string;
  lastname?: string;
  specialization?: string;
  cabinet?: string | number;
}

@Controller('doctors')
export class DoctorController {
  constructor(
    private readonly doctorService: DoctorService,
  ) {}

  @Post()
  create(@Body() createDoctorDto: CreateDoctorDto) {
    return this.doctorService.create(createDoctorDto);
  }

  @Get()
  findAll() {
    return this.doctorService.findAll();
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.doctorService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateData: UpdateDoctorDto,
  ) {
    return this.doctorService.update(id, updateData);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.doctorService.remove(id);
  }
}
