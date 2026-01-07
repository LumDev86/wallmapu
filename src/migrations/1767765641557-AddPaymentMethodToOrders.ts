import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPaymentMethodToOrders1767765641557 implements MigrationInterface {
    name = 'AddPaymentMethodToOrders1767765641557'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shops" ADD "bankAccount" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "bankAlias" character varying(100)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "accountHolder" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "shops" ADD "bankName" character varying(255)`);
        await queryRunner.query(`CREATE TYPE "public"."orders_paymentmethod_enum" AS ENUM('transferencia', 'efectivo')`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "paymentMethod" "public"."orders_paymentmethod_enum"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "paymentMethod"`);
        await queryRunner.query(`DROP TYPE "public"."orders_paymentmethod_enum"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "bankName"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "accountHolder"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "bankAlias"`);
        await queryRunner.query(`ALTER TABLE "shops" DROP COLUMN "bankAccount"`);
    }

}
