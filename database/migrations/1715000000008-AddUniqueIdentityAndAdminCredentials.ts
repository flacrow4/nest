import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUniqueIdentityAndAdminCredentials1715000000008
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Guard: нечисловые кабинеты сломают cabinet::bigint ниже
    const invalidCabinets = await queryRunner.query(`
      SELECT cabinet FROM doctor WHERE cabinet !~ '^[0-9]+$' LIMIT 1
    `);
    if (invalidCabinets.length) {
      throw new Error(
        `Кабинет "${invalidCabinets[0].cabinet}" не является числом. Исправьте данные перед миграцией.`,
      );
    }

    // Fail loudly вместо молчаливого удаления/мержа дубликатов
    const duplicates = await queryRunner.query(`
      SELECT 'user.policy' AS field FROM "user" GROUP BY policy HAVING COUNT(*) > 1
      UNION ALL
      SELECT 'user.phone' FROM "user"
        WHERE phone IS NOT NULL
        GROUP BY regexp_replace(phone, '[^0-9+]', '', 'g')
        HAVING COUNT(*) > 1
      UNION ALL
      SELECT 'doctor.cabinet' FROM doctor GROUP BY cabinet::bigint HAVING COUNT(*) > 1
    `);
    if (duplicates.length) {
      throw new Error(
        `Перед миграцией устраните дубликаты: ${duplicates
          .map((x: { field: string }) => x.field)
          .join(', ')}`,
      );
    }

    // Колонки admin_user
    await queryRunner.query(`ALTER TABLE admin_user ADD COLUMN email varchar(320)`);
    await queryRunner.query(`ALTER TABLE admin_user ADD COLUMN password_hash varchar(255)`);

    // Уникальные индексы
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_user_policy_unique" ON "user" (policy)`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_user_phone_unique"
        ON "user" (regexp_replace(phone, '[^0-9+]', '', 'g'))
        WHERE phone IS NOT NULL
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_doctor_cabinet_unique" ON doctor ((cabinet::bigint))`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_admin_user_email_unique"
        ON admin_user (LOWER(email))
        WHERE email IS NOT NULL
    `);

    // FK: сохраняем историю приёмов (RESTRICT вместо CASCADE)
    const fks = await queryRunner.query(`
      SELECT tc.constraint_name, kcu.column_name
      FROM information_schema.table_constraints tc
             JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                    AND tc.table_schema = kcu.table_schema
      WHERE tc.table_name = 'appointment'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name IN ('doctor_id', 'client_id')
    `);
    for (const fk of fks) {
      const column = fk.column_name;
      await queryRunner.query(`ALTER TABLE appointment DROP CONSTRAINT "${fk.constraint_name}"`);
      const target = column === 'doctor_id' ? 'doctor' : 'user';
      const name =
        column === 'doctor_id'
          ? 'FK_appointment_doctor_restrict'
          : 'FK_appointment_patient_restrict';
      await queryRunner.query(`
        ALTER TABLE appointment
        ADD CONSTRAINT "${name}"
        FOREIGN KEY ("${column}")
        REFERENCES "${target}"("id")
        ON DELETE RESTRICT
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_admin_user_email_unique"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_doctor_cabinet_unique"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_phone_unique"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_policy_unique"`);

    await queryRunner.query(`ALTER TABLE admin_user DROP COLUMN IF EXISTS password_hash`);
    await queryRunner.query(`ALTER TABLE admin_user DROP COLUMN IF EXISTS email`);

    await queryRunner.query(`ALTER TABLE appointment DROP CONSTRAINT IF EXISTS "FK_appointment_doctor_restrict"`);
    await queryRunner.query(`ALTER TABLE appointment DROP CONSTRAINT IF EXISTS "FK_appointment_patient_restrict"`);

    await queryRunner.query(`
      ALTER TABLE appointment
        ADD CONSTRAINT "FK_appointment_doctor_cascade"
          FOREIGN KEY (doctor_id) REFERENCES doctor(id) ON DELETE CASCADE
    `);
    await queryRunner.query(`
      ALTER TABLE appointment
        ADD CONSTRAINT "FK_appointment_patient_cascade"
          FOREIGN KEY (client_id) REFERENCES "user"(id) ON DELETE CASCADE
    `);
  }
}