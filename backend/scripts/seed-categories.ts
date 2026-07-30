import { DataSource } from 'typeorm';
import { config } from 'dotenv';

// Cargar variables de entorno
config();

const categories = [
  {
    name: 'Alimentos',
    description: 'Alimentos para perros, gatos y otras mascotas',
    order: 1,
    icon: null,
  },
  {
    name: 'Juguetes',
    description: 'Juguetes y accesorios para el entretenimiento de tu mascota',
    order: 2,
    icon: null,
  },
  {
    name: 'Higiene y Cuidado',
    description: 'Productos de higiene, cuidado y aseo para mascotas',
    order: 3,
    icon: null,
  },
  {
    name: 'Salud y Medicamentos',
    description: 'Productos para la salud, medicamentos y suplementos',
    order: 4,
    icon: null,
  },
];

async function seedCategories() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });

  try {
    await dataSource.initialize();
    console.log('✅ Conexión a la base de datos establecida');

    for (const category of categories) {
      // Verificar si la categoría ya existe
      const existing = await dataSource.query(
        'SELECT id FROM categories WHERE name = $1',
        [category.name]
      );

      if (existing.length > 0) {
        console.log(`⚠️  Categoría "${category.name}" ya existe, saltando...`);
        continue;
      }

      // Insertar categoría
      const result = await dataSource.query(
        `INSERT INTO categories (name, description, "order", icon, "isActive", "parentId", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
         RETURNING id`,
        [category.name, category.description, category.order, category.icon, true, null]
      );

      console.log(`✅ Categoría "${category.name}" creada con ID: ${result[0].id}`);
    }

    console.log('\n🎉 Seed de categorías completado exitosamente!');

    // Listar todas las categorías
    const allCategories = await dataSource.query(
      'SELECT id, name, description FROM categories ORDER BY "order"'
    );

    console.log('\n📋 Categorías en la base de datos:');
    allCategories.forEach((cat: any) => {
      console.log(`  - ${cat.name} (${cat.id})`);
    });

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await dataSource.destroy();
  }
}

seedCategories();
