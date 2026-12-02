import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

import { UsersModule } from './users/users.module.js';
import { DoctorModule } from './doctor/doctor.module.js';
import { ScheduleModule } from './schedule/schedule.module.js';
import { AppointmentModule } from './appointment/appointment.module.js';
import { AdminUserModule } from './admin_user/admin_user.module.js';

// Получаем __dirname для ESM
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
      // Теперь __dirname определена и работает
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: false,
    }),
    UsersModule,
    DoctorModule,
    ScheduleModule,
    AppointmentModule,
    AdminUserModule,
  ],
})
export class AppModule {}