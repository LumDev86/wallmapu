import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCuitToShops1767856101690 implements MigrationInterface {
    name = 'AddCuitToShops1767856101690'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shops" ADD "cuit" character varying(11)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "cuit"`);
    }

}
