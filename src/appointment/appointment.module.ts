import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentService } from './appointment.service.js';
import { AppointmentController } from './appointment.controller.js';
import { Appointment } from './appointment.entity.js';
import { Doctor } from '../doctor/doctor.entity.js';
import { User } from '../users/user.entity.js';
import { Schedule } from '../schedule/schedule.entity.js';
import { AdminUser } from '../admin_user/admin_user.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Appointment, Doctor, User, Schedule, AdminUser])], // Все 4 сущности
  controllers: [AppointmentController],
  providers: [AppointmentService],
  exports: [AppointmentService],
})
export class AppointmentModule {}