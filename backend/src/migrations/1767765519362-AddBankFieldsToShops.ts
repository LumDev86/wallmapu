import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBankFieldsToShops1767765519362 implements MigrationInterface {
    name = 'AddBankFieldsToShops1767765519362'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shops" ADD "bankAccount" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "bankAlias" character varying(100)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "accountHolder" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "bankName" character varying(255)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "bankName"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "accountHolder"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "bankAlias"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "bankAccount"`);
    }

}
