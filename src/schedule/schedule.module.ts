import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleService } from './schedule.service.js';
import { ScheduleController } from './schedule.controller.js';
import { Schedule } from './schedule.entity.js';
import { Doctor } from '../doctor/doctor.entity.js';
import { Appointment } from '../appointment/appointment.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Schedule, Doctor, Appointment])],
  controllers: [ScheduleController],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}