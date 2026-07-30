const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function main() {
  await client.connect();

  const res = await client.query(`
    SELECT
      s.id as subscription_id,
      s.status,
      s."userId",
      s."shopId",
      u.name as user_name,
      u.email as user_email,
      u.role as user_role,
      sh.name as shop_name
    FROM subscriptions s
    LEFT JOIN users u ON s."userId" = u.id
    LEFT JOIN shops sh ON s."shopId" = sh.id
    ORDER BY s."createdAt" DESC
    LIMIT 10
  `);

  console.log('Suscripciones:');
  console.log(JSON.stringify(res.rows, null, 2));

  await client.end();
}

main().catch(console.error);
