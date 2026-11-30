import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as dotenv from 'dotenv';
import { UsersModule } from './users/users.module';
import { DoctorModule } from './doctor/doctor.module';
import { ScheduleModule } from './schedule/schedule.module';
import { AppointmentModule } from './appointment/appointment.module';
import { TestsModule } from './tests/tests.module';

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
      // Автопоиск всех сущностей (*.entity.ts) в проекте
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: false, // Используем миграции
    }),

    // Подключаем основные модули
    UsersModule,
    DoctorModule,
    ScheduleModule,
    AppointmentModule,

    // Подключаем тестовый модуль
    TestsModule,
  ],
})
export class AppModule {}