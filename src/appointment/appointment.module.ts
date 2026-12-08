
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppointmentService } from './appointment.service.js';
import { AppointmentController } from './appointment.controller.js';
import { Appointment } from './appointment.entity.js';

import { Doctor } from '../doctor/doctor.entity.js';
import { User } from '../users/user.entity.js';
import { Schedule } from '../schedule/schedule.entity.js';
import { AdminUser } from '../admin_user/admin_user.entity.js';

import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Appointment,
      Doctor,
      User,
      Schedule,
      AdminUser,
    ]),
    AuthModule,
  ],
  controllers: [AppointmentController],
  providers: [AppointmentService],
  exports: [AppointmentService],
})
export class AppointmentModule {}
