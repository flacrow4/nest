
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';

import AppDataSource from './orm-config.js';
import { AdminUser } from '../src/admin_user/admin_user.entity.js';

const scrypt = promisify(scryptCallback);

const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'StrongPass123';

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');

  const hash = (await scrypt(
    password,
    salt,
    64,
  )) as Buffer;

  return `${salt}:${hash.toString('hex')}`;
}

async function seedAdmin(): Promise<void> {
  await AppDataSource.initialize();

  try {
    const adminRepository = AppDataSource.getRepository(AdminUser);

    const existingAdmin = await adminRepository
      .createQueryBuilder('admin')
      .where('LOWER(admin.email) = :email', {
        email: ADMIN_EMAIL,
      })
      .getOne();

    if (existingAdmin) {
      console.log(
        `Администратор ${ADMIN_EMAIL} уже существует. Создание пропущено.`,
      );
      return;
    }

    const admin = adminRepository.create({
      firstname: 'Admin',
      lastname: 'User',
      email: ADMIN_EMAIL,
      password_hash: await hashPassword(ADMIN_PASSWORD),
    });

    await adminRepository.save(admin);

    console.log('Администратор успешно создан.');
    console.log(`Email: ${ADMIN_EMAIL}`);
    console.log(`Password: ${ADMIN_PASSWORD}`);
  } finally {
    await AppDataSource.destroy();
  }
}

seedAdmin().catch((error: unknown) => {
  console.error('Ошибка создания администратора:', error);
  process.exitCode = 1;
});
