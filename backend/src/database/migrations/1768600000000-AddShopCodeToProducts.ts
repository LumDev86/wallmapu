import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddShopCodeToProducts1768600000000 implements MigrationInterface {
  name = 'AddShopCodeToProducts1768600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Agregar columna shopCode a products
    await queryRunner.addColumn(
      'products',
      new TableColumn({
        name: 'shopCode',
        type: 'varchar',
        length: '10',
        isNullable: true,
      }),
    );

    // Copiar shopCode de shops a products existentes
    await queryRunner.query(`
      UPDATE products p
      SET "shopCode" = s."shopCode"
      FROM shops s
      WHERE p."shopId" = s.id
      AND s."shopCode" IS NOT NULL
    `);

    // Crear índice para mejor rendimiento en filtrado
    await queryRunner.query(`
      CREATE INDEX "IDX_products_shopCode" ON "products" ("shopCode")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_products_shopCode"`);
    await queryRunner.dropColumn('products', 'shopCode');
  }
}
