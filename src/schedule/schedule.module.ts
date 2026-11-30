import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleService } from './schedule.service';
import { ScheduleController } from './schedule.controller';
import { Schedule } from './schedule.entity';
import { Doctor } from '../doctor/doctor.entity'; // <--- Добавлен импорт

@Module({
  imports: [TypeOrmModule.forFeature([Schedule, Doctor])], // <--- Добавлен Doctor
  controllers: [ScheduleController],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}