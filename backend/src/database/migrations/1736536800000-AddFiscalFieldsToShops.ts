import { MigrationInterface, QueryRunner } from "typeorm";

export class AddFiscalFieldsToShops1736536800000 implements MigrationInterface {
    name = 'AddFiscalFieldsToShops1736536800000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Crear el tipo enum para TaxType si no existe
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE "tax_type_enum" AS ENUM ('responsable_inscripto', 'monotributista', 'exento');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Agregar columnas fiscales
        await queryRunner.query(`ALTER TABLE "shops" ADD "businessName" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "taxType" "tax_type_enum"`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "fiscalAddress" character varying(255)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Eliminar columnas fiscales
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "fiscalAddress"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "taxType"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "businessName"`);

        // Eliminar el tipo enum si no está siendo usado
        await queryRunner.query(`DROP TYPE IF EXISTS "tax_type_enum"`);
    }

}
