import { Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';

import { validateEnv } from './config/env.validation.js';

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

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService,
      ): TypeOrmModuleOptions => ({
        type: 'postgres',
        host: configService.getOrThrow<string>('DATABASE_HOST'),
        port: configService.getOrThrow<number>('DATABASE_PORT'),
        username: configService.getOrThrow<string>('DATABASE_USER'),
        password: configService.getOrThrow<string>('DATABASE_PASSWORD'),
        database: configService.getOrThrow<string>('DATABASE_NAME'),
        entities: [
          User,
          Doctor,
          Schedule,
          Appointment,
          AdminUser,
        ],
        synchronize: false,
      }),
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
