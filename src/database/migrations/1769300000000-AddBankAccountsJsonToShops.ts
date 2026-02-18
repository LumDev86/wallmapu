import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBankAccountsJsonToShops1769300000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Agregar columna bankAccounts JSONB (array de cuentas bancarias)
    await queryRunner.query(`
      ALTER TABLE "shops"
      ADD COLUMN IF NOT EXISTS "bankAccounts" jsonb DEFAULT '[]'
    `);

    // Migrar datos legacy a bankAccounts para tiendas existentes
    await queryRunner.query(`
      UPDATE "shops"
      SET "bankAccounts" = jsonb_build_array(
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'bankName', COALESCE("bankName", ''),
          'bankAccount', COALESCE("bankAccount", ''),
          'bankAlias', COALESCE("bankAlias", ''),
          'accountHolder', COALESCE("accountHolder", ''),
          'isDefault', true
        )
      )
      WHERE ("bankAccount" IS NOT NULL OR "bankAlias" IS NOT NULL)
        AND ("bankAccounts" IS NULL OR "bankAccounts" = '[]')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "shops" DROP COLUMN IF EXISTS "bankAccounts"
    `);
  }
}
