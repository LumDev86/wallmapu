import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateBannersTable1737312000000 implements MigrationInterface {
  name = 'UpdateBannersTable1737312000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Eliminar constraint existente de foreign key de userId
    await queryRunner.query(
      `ALTER TABLE "banners" DROP CONSTRAINT IF EXISTS "FK_f5e969f34b23458e65a1603187b"`,
    );

    // Eliminar columnas de pago que ya no se usan
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "price"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "mercadoPagoPaymentId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "mercadoPagoPreferenceId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "paymentAttempts"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "paidAt"`,
    );

    // Hacer description nullable
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "description" DROP NOT NULL`,
    );

    // Hacer imageUrl nullable
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "imageUrl" DROP NOT NULL`,
    );

    // Agregar nuevas columnas
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "shopId" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "linkUrl" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "priority" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "requestMessage" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "rejectedReason" text`,
    );

    // Crear nuevo enum para status
    await queryRunner.query(
      `CREATE TYPE "public"."banners_status_enum_new" AS ENUM('pending_review', 'active', 'rejected', 'inactive')`,
    );

    // Mapear valores viejos a nuevos y cambiar el tipo
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "status" TYPE "public"."banners_status_enum_new" USING
        CASE
          WHEN status::text = 'pending_payment' THEN 'pending_review'::text
          WHEN status::text = 'active' THEN 'active'::text
          WHEN status::text = 'inactive' THEN 'inactive'::text
          WHEN status::text = 'payment_failed' THEN 'inactive'::text
          ELSE 'pending_review'::text
        END::"public"."banners_status_enum_new"`,
    );

    // Cambiar el default
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "status" SET DEFAULT 'pending_review'`,
    );

    // Eliminar enum viejo y renombrar el nuevo
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."banners_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."banners_status_enum_new" RENAME TO "banners_status_enum"`,
    );

    // Agregar foreign key para userId
    await queryRunner.query(
      `ALTER TABLE "banners" ADD CONSTRAINT "FK_banners_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Agregar foreign key para shopId
    await queryRunner.query(
      `ALTER TABLE "banners" ADD CONSTRAINT "FK_banners_shopId" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Eliminar foreign keys
    await queryRunner.query(
      `ALTER TABLE "banners" DROP CONSTRAINT IF EXISTS "FK_banners_shopId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP CONSTRAINT IF EXISTS "FK_banners_userId"`,
    );

    // Eliminar columnas nuevas
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "rejectedReason"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "requestMessage"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "priority"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "linkUrl"`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" DROP COLUMN IF EXISTS "shopId"`,
    );

    // Recrear enum viejo
    await queryRunner.query(
      `CREATE TYPE "public"."banners_status_enum_old" AS ENUM('pending_payment', 'active', 'inactive', 'payment_failed')`,
    );

    // Mapear valores nuevos a viejos
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "status" TYPE "public"."banners_status_enum_old" USING
        CASE
          WHEN status::text = 'pending_review' THEN 'pending_payment'::text
          WHEN status::text = 'active' THEN 'active'::text
          WHEN status::text = 'inactive' THEN 'inactive'::text
          WHEN status::text = 'rejected' THEN 'inactive'::text
          ELSE 'pending_payment'::text
        END::"public"."banners_status_enum_old"`,
    );

    // Cambiar default
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "status" SET DEFAULT 'pending_payment'`,
    );

    // Eliminar enum nuevo y renombrar viejo
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."banners_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."banners_status_enum_old" RENAME TO "banners_status_enum"`,
    );

    // Hacer description NOT NULL
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "description" SET NOT NULL`,
    );

    // Hacer imageUrl NOT NULL
    await queryRunner.query(
      `ALTER TABLE "banners" ALTER COLUMN "imageUrl" SET NOT NULL`,
    );

    // Restaurar columnas de pago
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "price" numeric(10,2) NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "mercadoPagoPaymentId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "mercadoPagoPreferenceId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "banners" ADD "paymentAttempts" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(`ALTER TABLE "banners" ADD "paidAt" TIMESTAMP`);

    // Restaurar foreign key original
    await queryRunner.query(
      `ALTER TABLE "banners" ADD CONSTRAINT "FK_f5e969f34b23458e65a1603187b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }
}
