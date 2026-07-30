import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificationFields1769000000000 implements MigrationInterface {
  name = 'AddNotificationFields1769000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "pushToken" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD "lastExpirationNotification" TIMESTAMP`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP COLUMN "lastExpirationNotification"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "pushToken"`,
    );
  }
}
