import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateEnv } from '../src/config/env.validation.js';

dotenv.config();

const env = validateEnv(process.env);

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = dirname(currentFile);

export default new DataSource({
  type: 'postgres',

  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  username: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,

  entities: [
    join(currentDirectory, '../src/**/*.entity.ts'),
  ],

  migrations: [
    join(currentDirectory, 'migrations/*.ts'),
  ],

  synchronize: false,
});
