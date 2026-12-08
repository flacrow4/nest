import { MigrationInterface, QueryRunner } from 'typeorm';

export class SimplifyAppointment1715000000009
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Сначала дропаем старый CHECK, иначе UPDATE на 'pending' упадёт
    await queryRunner.query(`
      ALTER TABLE appointment
      DROP CONSTRAINT IF EXISTS "CHK_appointment_status"
    `);

    // 2. Удаляем лишние колонки
    await queryRunner.query(`
      ALTER TABLE appointment
      DROP COLUMN IF EXISTS contact_status,
      DROP COLUMN IF EXISTS client_confirmed,
      DROP COLUMN IF EXISTS reschedule_reason
    `);

    // 3. Переименования
    await queryRunner.query(`
      ALTER TABLE appointment
        RENAME COLUMN manager_note TO comment
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
        RENAME COLUMN admin_user_id TO updated_by
    `);

    // 4. Меняем данные ДО добавления нового CHECK
    await queryRunner.query(`
      UPDATE appointment
      SET status = CASE
                     WHEN status = 'booked' THEN 'pending'
                     WHEN status = 'cancel' THEN 'cancelled'
                     ELSE status
        END
    `);

    // 5. Меняем тип и дефолт
    await queryRunner.query(`
      ALTER TABLE appointment
      ALTER COLUMN status TYPE varchar(30)
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      ALTER COLUMN status SET DEFAULT 'pending'
    `);

    // 6. Добавляем новый CHECK, соответствующий enum AppointmentStatus (8 значений)
    await queryRunner.query(`
      ALTER TABLE appointment
      ADD CONSTRAINT "CHK_appointment_status"
      CHECK (status IN (
        'pending',
        'confirmed',
        'completed',
        'cancelled',
        'declined',
        'rescheduled',
        'no_answer',
        'no_show'
      ))
    `);

    // 7. Пересоздаём FK для updated_by
    const constraints = await queryRunner.query(`
      SELECT tc.constraint_name
      FROM information_schema.table_constraints tc
             JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                    AND tc.table_schema = kcu.table_schema
      WHERE tc.table_name = 'appointment'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'updated_by'
    `);

    for (const constraint of constraints) {
      await queryRunner.query(`
        ALTER TABLE appointment
        DROP CONSTRAINT "${constraint.constraint_name}"
      `);
    }

    await queryRunner.query(`
      ALTER TABLE appointment
        ADD CONSTRAINT "FK_appointment_updated_by"
          FOREIGN KEY (updated_by)
            REFERENCES admin_user(id)
            ON DELETE SET NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 1. Удаляем новый CHECK
    await queryRunner.query(`
      ALTER TABLE appointment
      DROP CONSTRAINT IF EXISTS "CHK_appointment_status"
    `);

    // 2. Удаляем FK
    await queryRunner.query(`
      ALTER TABLE appointment
      DROP CONSTRAINT IF EXISTS "FK_appointment_updated_by"
    `);

    // 3. Обратные переименования
    await queryRunner.query(`
      ALTER TABLE appointment
        RENAME COLUMN updated_by TO admin_user_id
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
        RENAME COLUMN comment TO manager_note
    `);

    // 4. Возвращаем удалённые колонки
    await queryRunner.query(`
      ALTER TABLE appointment
      ADD COLUMN contact_status varchar(30) NOT NULL DEFAULT 'pending',
      ADD COLUMN client_confirmed boolean,
      ADD COLUMN reschedule_reason text
    `);

    // 5. Возвращаем старый CHECK (как был в миграции ...0005)
    await queryRunner.query(`
      ALTER TABLE appointment
      ADD CONSTRAINT "CHK_appointment_status"
      CHECK (status IN ('booked', 'completed', 'cancelled'))
    `);

    // 6. Возвращаем FK
    await queryRunner.query(`
      ALTER TABLE appointment
        ADD CONSTRAINT "FK_appointment_admin_user"
          FOREIGN KEY (admin_user_id)
            REFERENCES admin_user(id)
            ON DELETE SET NULL
    `);
  }
}