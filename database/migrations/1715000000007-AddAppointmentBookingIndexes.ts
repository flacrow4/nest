import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentBookingIndexes1715000000007 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Cancelled appointments remain in history but do not reserve a time slot.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_appointment_doctor_active_slot"
      ON "appointment" ("doctor_id", "visit_at")
      WHERE "status" <> 'cancelled'
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_appointment_patient_active_slot"
      ON "appointment" ("client_id", "visit_at")
      WHERE "status" <> 'cancelled'
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_schedule_doctor_slot"
      ON "schedule" ("doctor_id", "work_schedule")
    `);
    // Keep manager attribution intact: managers referenced by appointments cannot be deleted.
    const foreignKeys = await queryRunner.query(`
      SELECT tc.constraint_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_name = 'appointment'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'admin_user_id'
    `);
    for (const fk of foreignKeys) {
      await queryRunner.query(`ALTER TABLE "appointment" DROP CONSTRAINT "${fk.constraint_name}"`);
    }
    await queryRunner.query(`
      ALTER TABLE "appointment"
      ADD CONSTRAINT "FK_appointment_admin_user_audit"
      FOREIGN KEY ("admin_user_id") REFERENCES "admin_user"("id") ON DELETE RESTRICT
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_appointment_doctor_active_slot"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_appointment_patient_active_slot"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_schedule_doctor_slot"');
    await queryRunner.query('ALTER TABLE "appointment" DROP CONSTRAINT IF EXISTS "FK_appointment_admin_user_audit"');
    await queryRunner.query(`
      ALTER TABLE "appointment"
      ADD CONSTRAINT "FK_appointment_admin_user_id"
      FOREIGN KEY ("admin_user_id") REFERENCES "admin_user"("id") ON DELETE SET NULL
    `);
  }
}