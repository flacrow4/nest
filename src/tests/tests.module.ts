import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TestUsersController } from './test.users.controller';
import { TestDoctorController } from './test.doctor.controller';
import { TestScheduleController } from './test.schedule.controller';
import { TestAppointmentController } from './test.appointment.controller';

import { UsersService } from '../users/users.service';
import { DoctorService } from '../doctor/doctor.service';
import { ScheduleService } from '../schedule/schedule.service';
import { AppointmentService } from '../appointment/appointment.service';

import { User } from '../users/user.entity';
import { Doctor } from '../doctor/doctor.entity';
import { Schedule } from '../schedule/schedule.entity';
import { Appointment } from '../appointment/appointment.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Doctor, Schedule, Appointment])],
  controllers: [
    TestUsersController,
    TestDoctorController,
    TestScheduleController,
    TestAppointmentController,
  ],
  providers: [
    UsersService,
    DoctorService,
    ScheduleService,
    AppointmentService,
  ],
})
export class TestsModule {}