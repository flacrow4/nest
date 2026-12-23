import AppDataSource from './orm-config.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';
import { Doctor } from '../src/doctor/doctor.entity.js';
import { User } from '../src/users/user.entity.js';
import { Schedule } from '../src/schedule/schedule.entity.js';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
}

async function seed() {
  await AppDataSource.initialize();

  const adminRepo = AppDataSource.getRepository(AdminUser);
  const doctorRepo = AppDataSource.getRepository(Doctor);
  const userRepo = AppDataSource.getRepository(User);
  const scheduleRepo = AppDataSource.getRepository(Schedule);

  const existingAdmin = await adminRepo
    .createQueryBuilder('a')
    .addSelect('a.password_hash')
    .where('LOWER(a.email) = :email', { email: 'admin@example.com' })
    .getOne();

  if (!existingAdmin) {
    const admin = adminRepo.create({
      firstname: 'Admin',
      lastname: 'User',
      email: 'admin@example.com',
      password_hash: await hashPassword('StrongPass123'),
    });
    await adminRepo.save(admin);
    console.log('Создан менеджер admin@example.com / StrongPass123');
  } else {
    console.log('Менеджер admin@example.com уже есть');
  }

  let doctor = await doctorRepo.findOneBy({ id: 1 });
  if (!doctor) {
    doctor = doctorRepo.create({
      firstname: 'Иван',
      lastname: 'Иванов',
      specialization: 'Терапевт',
      cabinet: '101',
    });
    await doctorRepo.save(doctor);
    console.log(`Создан врач id=${doctor.id}`);
  } else {
    console.log('Врач id=1 уже есть');
  }

  let patient = await userRepo.findOneBy({ id: 1 });
  if (!patient) {
    patient = userRepo.create({
      firstname: 'Пётр',
      lastname: 'Петров',
      age: 30,
      policy: '123456789012',
      phone: '+79123456789',
    });
    await userRepo.save(patient);
    console.log(`Создан пациент id=${patient.id}`);
  } else {
    console.log('Пациент id=1 уже есть');
  }

  const visitAt = new Date('2026-06-01T10:00:00.000Z');
  const existingSlot = await scheduleRepo.findOne({
    where: { doctor_id: 1, work_schedule: visitAt },
  });
  if (!existingSlot) {
    const slot = scheduleRepo.create({
      doctor_id: 1,
      work_schedule: visitAt,
    });
    await scheduleRepo.save(slot);
    console.log('Создан слот расписания на 2026-06-01T10:00:00.000Z');
  } else {
    console.log('Слот на 2026-06-01T10:00:00.000Z уже есть');
  }

  await AppDataSource.destroy();
  console.log('Seed завершён');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});