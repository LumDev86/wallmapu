import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCategoryToShops1736543400000 implements MigrationInterface {
    name = 'AddCategoryToShops1736543400000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Crear el tipo enum para ShopCategory
        await queryRunner.query(`
            CREATE TYPE "shop_category_enum" AS ENUM ('petshop', 'forrajeria', 'veterinaria', 'peluqueria', 'servicios')
        `);

        // Agregar columna category
        await queryRunner.query(`
            ALTER TABLE "shops" ADD "category" "shop_category_enum"
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Eliminar columna category
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "category"`);

        // Eliminar el tipo enum
        await queryRunner.query(`DROP TYPE "shop_category_enum"`);
    }

}
