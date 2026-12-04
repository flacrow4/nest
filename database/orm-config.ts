import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = dirname(currentFile);

export default new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  username: process.env.DATABASE_USER || 'user',
  password: process.env.DATABASE_PASSWORD || 'password',
  database: process.env.DATABASE_NAME || 'mydb',

  entities: [
    join(currentDirectory, '../src/**/*.entity{.ts,.js}'),
  ],

  migrations: [
    join(currentDirectory, 'migrations/*{.ts,.js}'),
  ],

  synchronize: false,
});