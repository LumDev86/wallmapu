import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPlanFeaturesAndNewPlansToShops1768500000000 implements MigrationInterface {
  name = 'AddPlanFeaturesAndNewPlansToShops1768500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Agregar columna isHighlighted
    await queryRunner.addColumn(
      'shops',
      new TableColumn({
        name: 'isHighlighted',
        type: 'boolean',
        default: false,
      }),
    );

    // Agregar columna hasSearchPriority
    await queryRunner.addColumn(
      'shops',
      new TableColumn({
        name: 'hasSearchPriority',
        type: 'boolean',
        default: false,
      }),
    );

    // Agregar columna hasAdvancedStats
    await queryRunner.addColumn(
      'shops',
      new TableColumn({
        name: 'hasAdvancedStats',
        type: 'boolean',
        default: false,
      }),
    );

    // Agregar columna subscriptionPlan
    await queryRunner.addColumn(
      'shops',
      new TableColumn({
        name: 'subscriptionPlan',
        type: 'varchar',
        length: '20',
        isNullable: true,
      }),
    );

    // Actualizar el enum de subscription_plan para incluir los nuevos planes
    // Primero creamos un tipo temporal
    await queryRunner.query(`
      ALTER TYPE "public"."subscriptions_plan_enum"
      ADD VALUE IF NOT EXISTS 'basic'
    `);
    await queryRunner.query(`
      ALTER TYPE "public"."subscriptions_plan_enum"
      ADD VALUE IF NOT EXISTS 'advanced'
    `);
    await queryRunner.query(`
      ALTER TYPE "public"."subscriptions_plan_enum"
      ADD VALUE IF NOT EXISTS 'premium'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Eliminar columnas
    await queryRunner.dropColumn('shops', 'isHighlighted');
    await queryRunner.dropColumn('shops', 'hasSearchPriority');
    await queryRunner.dropColumn('shops', 'hasAdvancedStats');
    await queryRunner.dropColumn('shops', 'subscriptionPlan');

    // Nota: No se puede revertir el ADD VALUE en PostgreSQL enums
    // Los valores adicionales del enum permanecerán
  }
}
