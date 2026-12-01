import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleService } from './schedule.service.js';
import { ScheduleController } from './schedule.controller.js';
import { Schedule } from './schedule.entity.js';
import { Doctor } from '../doctor/doctor.entity.js'; // <--- Добавлен импорт

@Module({
  imports: [TypeOrmModule.forFeature([Schedule, Doctor])], // <--- Добавлен Doctor
  controllers: [ScheduleController],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}