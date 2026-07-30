import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTargetLocationsToBanners1769400000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Add targetLocations column with default empty array
    await queryRunner.query(
      `ALTER TABLE "banners" ADD COLUMN IF NOT EXISTS "targetLocations" jsonb NOT NULL DEFAULT '[]'`,
    );

    // 2. Migrate existing data: for banners with a shopId, populate targetLocations
    //    from the associated shop's province and city
    await queryRunner.query(`
      UPDATE "banners" b
      SET "targetLocations" = jsonb_build_array(
        jsonb_build_object('province', s.province, 'city', s.city)
      )
      FROM "shops" s
      WHERE b."shopId" = s.id
        AND s.province IS NOT NULL
        AND s.city IS NOT NULL
        AND b."targetLocations" = '[]'::jsonb
    `);

    // 3. Add GIN index for efficient jsonb containment queries
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_banners_target_locations" ON "banners" USING GIN ("targetLocations")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_banners_target_locations"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "targetLocations"`,
    );
  }
}
