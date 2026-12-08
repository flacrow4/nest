
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
} from '@nestjs/common';

import { AppointmentService } from './appointment.service.js';

@Controller('appointments')
export class AppointmentController {
  constructor(
    private readonly appointmentService: AppointmentService,
  ) {}

  @Post()
  create(@Body() data: any) {
    return this.appointmentService.create(data);
  }

  @Get()
  findAll(
    @Query()
    filters: {
      doctor_id?: string;
      client_id?: string;
      updated_by?: string;
      date?: string;
    },
  ) {
    return this.appointmentService.findAll(filters);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.appointmentService.findOne(Number(id));
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.appointmentService.update(
      Number(id),
      data,
    );
  }

  @Patch(':id/manager')
  updateManagerDetails(
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.appointmentService.updateManagerDetails(
      Number(id),
      data,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.appointmentService.remove(Number(id));
  }
}
