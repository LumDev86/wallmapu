import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTargetAudienceToBanners1769500000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create the enum type
    await queryRunner.query(
      `CREATE TYPE "public"."banners_targetaudience_enum" AS ENUM('all', 'client', 'retailer')`,
    );

    // Add the column with default value 'all'
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "targetAudience" "public"."banners_targetaudience_enum" NOT NULL DEFAULT 'all'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN "targetAudience"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."banners_targetaudience_enum"`,
    );
  }
}
