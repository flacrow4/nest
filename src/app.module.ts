import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_FILTER } from '@nestjs/core';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

import { UsersModule } from './users/users.module.js';
import { DoctorModule } from './doctor/doctor.module.js';
import { ScheduleModule } from './schedule/schedule.module.js';
import { AppointmentModule } from './appointment/appointment.module.js';
import { AdminUserModule } from './admin_user/admin_user.module.js';

import { User } from './users/user.entity.js';
import { Doctor } from './doctor/doctor.entity.js';
import { Schedule } from './schedule/schedule.entity.js';
import { Appointment } from './appointment/appointment.entity.js';
import { AdminUser } from './admin_user/admin_user.entity.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DATABASE_HOST || 'localhost',
      port: parseInt(process.env.DATABASE_PORT || '5432', 10),
      username: process.env.DATABASE_USER || 'user',
      password: process.env.DATABASE_PASSWORD || 'password',
      database: process.env.DATABASE_NAME || 'mydb',
      entities: [User, Doctor, Schedule, Appointment, AdminUser],
      synchronize: false,
    }),
    UsersModule,
    DoctorModule,
    ScheduleModule,
    AppointmentModule,
    AdminUserModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule {}