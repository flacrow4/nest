
import { MigrationInterface, QueryRunner } from 'typeorm';

export class SimplifyAppointment1715000000009
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE appointment
      DROP COLUMN IF EXISTS contact_status,
      DROP COLUMN IF EXISTS client_confirmed,
      DROP COLUMN IF EXISTS reschedule_reason
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      RENAME COLUMN manager_note TO comment
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      RENAME COLUMN admin_user_id TO updated_by
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      ALTER COLUMN status TYPE varchar(30)
    `);

    await queryRunner.query(`
      UPDATE appointment
      SET status = CASE
        WHEN status = 'booked' THEN 'pending'
        WHEN status = 'cancel' THEN 'cancelled'
        ELSE status
      END
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      ALTER COLUMN status SET DEFAULT 'pending'
    `);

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
    await queryRunner.query(`
      ALTER TABLE appointment
      DROP CONSTRAINT IF EXISTS "FK_appointment_updated_by"
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      RENAME COLUMN updated_by TO admin_user_id
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      RENAME COLUMN comment TO manager_note
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      ADD COLUMN contact_status varchar(30) NOT NULL DEFAULT 'pending',
      ADD COLUMN client_confirmed boolean,
      ADD COLUMN reschedule_reason text
    `);

    await queryRunner.query(`
      ALTER TABLE appointment
      ADD CONSTRAINT "FK_appointment_admin_user"
      FOREIGN KEY (admin_user_id)
      REFERENCES admin_user(id)
      ON DELETE SET NULL
    `);
  }
}
