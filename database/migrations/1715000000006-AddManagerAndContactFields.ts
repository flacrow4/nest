import { MigrationInterface, QueryRunner, Table, TableColumn, TableForeignKey } from 'typeorm';

export class AddManagerAndContactFields1715000000006 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'admin_user',
      columns: [
        { name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
        { name: 'firstname', type: 'varchar', length: '255' },
        { name: 'lastname', type: 'varchar', length: '255' },
      ],
    }), true);

    await queryRunner.addColumn('user', new TableColumn({
      name: 'phone', type: 'varchar', length: '30', isNullable: true,
    }));

    await queryRunner.addColumns('appointment', [
      new TableColumn({ name: 'admin_user_id', type: 'int', isNullable: true }),
      new TableColumn({ name: 'contact_status', type: 'varchar', length: '30', default: "'pending'" }),
      new TableColumn({ name: 'client_confirmed', type: 'boolean', isNullable: true, default: null }),
      new TableColumn({ name: 'reschedule_reason', type: 'text', isNullable: true }),
      new TableColumn({ name: 'manager_note', type: 'text', isNullable: true }),
    ]);

    await queryRunner.createForeignKey('appointment', new TableForeignKey({
      columnNames: ['admin_user_id'], referencedColumnNames: ['id'], referencedTableName: 'admin_user', onDelete: 'SET NULL',
    }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('appointment');
    const fk = table?.foreignKeys.find((key) => key.columnNames.includes('admin_user_id'));
    if (fk) await queryRunner.dropForeignKey('appointment', fk);
    await queryRunner.dropColumns('appointment', ['admin_user_id', 'contact_status', 'client_confirmed', 'reschedule_reason', 'manager_note']);
    await queryRunner.dropColumn('user', 'phone');
    await queryRunner.dropTable('admin_user');
  }
}