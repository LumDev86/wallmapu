/**
 * Script para limpiar toda la base de datos
 * Ejecutar: npx ts-node -r tsconfig-paths/register scripts/clear-database.ts
 */
import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'postgres',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function clearDatabase() {
  try {
    console.log('🔌 Conectando a la base de datos...');
    await dataSource.initialize();
    console.log('✅ Conectado!\n');

    console.log('🗑️  Limpiando tablas...\n');

    // Deshabilitar foreign keys temporalmente
    await dataSource.query(`SET session_replication_role = 'replica';`);

    // Lista de tablas a limpiar (en orden)
    const tables = [
      'ticket_messages',
      'tickets',
      'cart_items',
      'carts',
      'order_items',
      'orders',
      'reviews',
      'products',
      'subscriptions',
      'shops',
      'pets',
      'banners',
      'users',
      'categories',
    ];

    for (const table of tables) {
      try {
        await dataSource.query(`TRUNCATE TABLE "${table}" CASCADE;`);
        console.log(`   ✓ ${table}`);
      } catch (err: any) {
        console.log(`   ✗ ${table} - ${err.message}`);
      }
    }

    // Rehabilitar foreign keys
    await dataSource.query(`SET session_replication_role = 'origin';`);

    console.log('\n✅ Base de datos limpiada exitosamente!');

    // Mostrar conteo final
    console.log('\n📊 Verificación:');
    for (const table of ['users', 'shops', 'products', 'subscriptions', 'orders']) {
      try {
        const result = await dataSource.query(`SELECT COUNT(*) as count FROM "${table}";`);
        console.log(`   ${table}: ${result[0].count} registros`);
      } catch {
        // Ignorar tablas que no existen
      }
    }

  } catch (error: any) {
    console.error('❌ Error:', error.message);
  } finally {
    await dataSource.destroy();
    console.log('\n🔌 Conexión cerrada.');
  }
}

clearDatabase();
