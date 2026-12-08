
import {
  MigrationInterface,
  QueryRunner,
  TableForeignKey,
} from 'typeorm';

export class SimplifyAppointment1715000000009
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('appointment');

    if (!table) {
      throw new Error('Таблица appointment не найдена');
    }

    // Удаляем старый внешний ключ admin_user_id.
    const oldForeignKey = table.foreignKeys.find((fk) =>
      fk.columnNames.includes('admin_user_id'),
    );

    if (oldForeignKey) {
      await queryRunner.dropForeignKey('appointment', oldForeignKey);
    }

    // Переименовываем admin_user_id в updated_by.
    if (table.findColumnByName('admin_user_id')) {
      await queryRunner.renameColumn(
        'appointment',
        'admin_user_id',
        'updated_by',
      );
    }

    // Переименовываем manager_note в comment.
    const updatedTable = await queryRunner.getTable('appointment');

    if (updatedTable?.findColumnByName('manager_note')) {
      await queryRunner.renameColumn(
        'appointment',
        'manager_note',
        'comment',
      );
    }

    // Удаляем больше не нужные колонки.
    const columnsToDrop = [
      'contact_status',
      'client_confirmed',
      'reschedule_reason',
    ];

    for (const columnName of columnsToDrop) {
      const currentTable = await queryRunner.getTable('appointment');

      if (currentTable?.findColumnByName(columnName)) {
        await queryRunner.dropColumn('appointment', columnName);
      }
    }

    // Создаём новый внешний ключ updated_by -> admin_user.id.
    await queryRunner.createForeignKey(
      'appointment',
      new TableForeignKey({
        name: 'FK_appointment_updated_by_admin_user',
        columnNames: ['updated_by'],
        referencedTableName: 'admin_user',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('appointment');

    if (!table) {
      throw new Error('Таблица appointment не найдена');
    }

    const updatedByForeignKey = table.foreignKeys.find(
      (fk) => fk.columnNames.includes('updated_by'),
    );

    if (updatedByForeignKey) {
      await queryRunner.dropForeignKey(
        'appointment',
        updatedByForeignKey,
      );
    }

    // Возвращаем прежние названия колонок.
    await queryRunner.renameColumn(
      'appointment',
      'updated_by',
      'admin_user_id',
    );

    await queryRunner.renameColumn(
      'appointment',
      'comment',
      'manager_note',
    );

    // Восстанавливаем удалённые колонки.
    await queryRunner.query(`
      ALTER TABLE "appointment"
      ADD COLUMN "contact_status" varchar(30) NOT NULL DEFAULT 'pending'
    `);

    await queryRunner.query(`
      ALTER TABLE "appointment"
      ADD COLUMN "client_confirmed" boolean DEFAULT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "appointment"
      ADD COLUMN "reschedule_reason" text
    `);

    // Возвращаем прежний внешний ключ.
    await queryRunner.createForeignKey(
      'appointment',
      new TableForeignKey({
        name: 'FK_appointment_admin_user',
        columnNames: ['admin_user_id'],
        referencedTableName: 'admin_user',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
  }
}
