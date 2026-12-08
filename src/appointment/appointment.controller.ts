
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';

import { AppointmentService } from './appointment.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('appointments')
@UseGuards(JwtAuthGuard)
export class AppointmentController {
  constructor(
    private readonly appointmentService: AppointmentService,
  ) {}

  @Post()
  create(
    @Body() data: any,
    @Req() request: any,
  ) {
    return this.appointmentService.create(
      data,
      request.user.id,
    );
  }

  @Get()
  findAll(
    @Query()
    filters: {
      doctor_id?: string;
      client_id?: string;
      updated_by?: string;
      date?: string;
      status?: string;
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
    @Req() request: any,
  ) {
    return this.appointmentService.update(
      Number(id),
      data,
      request.user.id,
    );
  }

  @Patch(':id/manager')
  updateManagerDetails(
    @Param('id') id: string,
    @Body() data: any,
    @Req() request: any,
  ) {
    return this.appointmentService.updateManagerDetails(
      Number(id),
      data,
      request.user.id,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.appointmentService.remove(Number(id));
  }
}
