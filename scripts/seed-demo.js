// Seed de datos ficticios para el demo de portfolio.
// Usa la API real (no SQL directo) para respetar validaciones y reglas de negocio.
// Uso: SEED_API_URL=https://tu-api.example.com/api node scripts/seed-demo.js

const API = process.env.SEED_API_URL || 'http://localhost:3001/api';
const DEMO_PASSWORD = 'Demo1234!';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(method, path, body, token, retriesLeft = 3) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (res.status === 429 && retriesLeft > 0) {
    console.log(`  (rate limited en ${method} ${path}, espero 65s...)`);
    await sleep(65000);
    return api(method, path, body, token, retriesLeft - 1);
  }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function registerAndLogin(user) {
  try {
    await api('POST', '/auth/register', user);
  } catch (err) {
    if (!String(err.message).includes('409') && !String(err.message).includes('ya existe') && !String(err.message).includes('ya está registrado')) {
      throw err;
    }
    console.log(`  (${user.email} ya existía, sigo con login)`);
  }
  const { token, user: loggedUser } = await api('POST', '/auth/login', {
    email: user.email,
    password: user.password,
  });
  return { token, user: loggedUser };
}

const CATEGORIES = [
  { name: 'Alimentos', description: 'Alimentos para perros, gatos y otras mascotas', icon: '🍖', order: 1 },
  { name: 'Juguetes', description: 'Juguetes y accesorios para el entretenimiento de tu mascota', icon: '🧸', order: 2 },
  { name: 'Higiene y Cuidado', description: 'Productos de higiene, cuidado y aseo', icon: '🧴', order: 3 },
  { name: 'Salud y Medicamentos', description: 'Productos para la salud y suplementos', icon: '💊', order: 4 },
];

async function main() {
  console.log(`Seed demo contra: ${API}`);

  // 1. Admin
  console.log('\n[1/5] Admin...');
  const admin = await registerAndLogin({
    email: 'admin@wallmapu.demo',
    password: DEMO_PASSWORD,
    name: 'Admin Demo',
    role: 'admin',
  });
  console.log(`  admin@wallmapu.demo lista (id: ${admin.user.id})`);

  // 2. Categorías (admin)
  console.log('\n[2/5] Categorias...');
  const categoryIds = {};
  for (const cat of CATEGORIES) {
    try {
      const created = await api('POST', '/categories', { ...cat, isActive: true }, admin.token);
      categoryIds[cat.name] = created.category.id;
      console.log(`  + ${cat.name}`);
    } catch (err) {
      console.log(`  (${cat.name} fallo o ya existia: ${err.message})`);
    }
  }
  if (Object.keys(categoryIds).length === 0) {
    const existing = await api('GET', '/categories', undefined, admin.token);
    for (const c of existing.categories) categoryIds[c.name] = c.id;
  }

  // 3. Wholesaler + shop + productos
  console.log('\n[3/5] Mayorista...');
  const wholesaler = await registerAndLogin({
    email: 'mayorista@wallmapu.demo',
    password: DEMO_PASSWORD,
    name: 'Distribuidora PetFood SA',
    role: 'wholesaler',
    province: 'Buenos Aires',
    city: 'Ciudad Autónoma de Buenos Aires',
    address: 'Av. Corrientes 1234',
    postalCode: '1414',
  });
  const wholesalerShopRes = await api('POST', '/shops', {
    name: 'Distribuidora PetFood SA',
    description: 'Distribuidor mayorista de alimentos y accesorios para mascotas',
    address: 'Av. Corrientes 1234',
    province: 'Buenos Aires',
    city: 'Ciudad Autónoma de Buenos Aires',
    postalCode: '1414',
    latitude: -34.6037,
    longitude: -58.3816,
    type: 'wholesaler',
    category: 'distribuidor',
    phone: '+5491112345678',
    email: 'mayorista@wallmapu.demo',
  }, wholesaler.token);
  const wholesalerShop = wholesalerShopRes.shop;
  console.log(`  Tienda mayorista creada: ${wholesalerShop.id}`);
  await api('PATCH', `/shops/${wholesalerShop.id}/free-access`, { isFreeAccess: true }, admin.token);

  const wholesaleProducts = [
    { name: 'Royal Canin Adulto 15kg', description: 'Alimento balanceado para perros adultos', priceRetail: 45000, priceWholesale: 38000, stock: 40, brand: 'Royal Canin', categoryId: categoryIds['Alimentos'] },
    { name: 'Pedigree Cachorro 15kg', description: 'Alimento para cachorros', priceRetail: 32000, priceWholesale: 26000, stock: 60, brand: 'Pedigree', categoryId: categoryIds['Alimentos'] },
    { name: 'Whiskas Gato Adulto 8kg', description: 'Alimento seco para gatos adultos', priceRetail: 21000, priceWholesale: 17000, stock: 50, brand: 'Whiskas', categoryId: categoryIds['Alimentos'] },
    { name: 'Arena Sanitaria 10kg', description: 'Arena sanitaria aglomerante para gatos', priceRetail: 8000, priceWholesale: 6000, stock: 80, brand: 'CatClean', categoryId: categoryIds['Higiene y Cuidado'] },
    { name: 'Pipeta Antipulgas Perro Grande', description: 'Tratamiento antipulgas y garrapatas', priceRetail: 6500, priceWholesale: 5000, stock: 100, brand: 'Frontline', categoryId: categoryIds['Salud y Medicamentos'] },
  ];
  for (const p of wholesaleProducts) {
    if (!p.categoryId) continue;
    await api('POST', `/products/shop/${wholesalerShop.id}`, p, wholesaler.token);
    console.log(`    + ${p.name}`);
  }

  // 4. Retailer + shop + productos
  console.log('\n[4/5] Minorista...');
  const retailer = await registerAndLogin({
    email: 'petshop@wallmapu.demo',
    password: DEMO_PASSWORD,
    name: 'Pet Shop Amigo Fiel',
    role: 'retailer',
    province: 'Buenos Aires',
    city: 'La Plata',
    address: 'Calle 7 N° 850',
    postalCode: '1900',
  });
  const retailerShopRes = await api('POST', '/shops', {
    name: 'Pet Shop Amigo Fiel',
    description: 'Veterinaria y pet shop con más de 10 años de experiencia',
    address: 'Calle 7 N° 850',
    province: 'Buenos Aires',
    city: 'La Plata',
    postalCode: '1900',
    latitude: -34.9214,
    longitude: -57.9544,
    type: 'retailer',
    category: 'petshop',
    phone: '+5492211234567',
    email: 'petshop@wallmapu.demo',
  }, retailer.token);
  const retailerShop = retailerShopRes.shop;
  console.log(`  Tienda minorista creada: ${retailerShop.id}`);
  await api('PATCH', `/shops/${retailerShop.id}/free-access`, { isFreeAccess: true }, admin.token);

  const retailProducts = [
    { name: 'Pelota de Goma con Sonido', description: 'Juguete resistente para perros medianos', priceRetail: 3500, stock: 30, brand: 'PlayDog', categoryId: categoryIds['Juguetes'] },
    { name: 'Rascador para Gatos', description: 'Rascador de sisal con base', priceRetail: 15000, stock: 15, brand: 'CatComfort', categoryId: categoryIds['Juguetes'] },
    { name: 'Shampoo Antipulgas 500ml', description: 'Shampoo para perros y gatos', priceRetail: 4200, stock: 25, brand: 'CleanPet', categoryId: categoryIds['Higiene y Cuidado'] },
    { name: 'Collar Antiparasitario', description: 'Collar de protección de larga duración', priceRetail: 7800, stock: 20, brand: 'Frontline', categoryId: categoryIds['Salud y Medicamentos'] },
  ];
  for (const p of retailProducts) {
    if (!p.categoryId) continue;
    await api('POST', `/products/shop/${retailerShop.id}`, p, retailer.token);
    console.log(`    + ${p.name}`);
  }

  // 5. Cliente de prueba
  console.log('\n[5/5] Cliente...');
  await registerAndLogin({
    email: 'cliente@wallmapu.demo',
    password: DEMO_PASSWORD,
    name: 'Cliente Demo',
    role: 'client',
    province: 'Buenos Aires',
    city: 'Ciudad Autónoma de Buenos Aires',
    address: 'Av. Santa Fe 2000',
    postalCode: '1123',
  });

  console.log('\nListo. Credenciales de demo (password para todos: Demo1234!):');
  console.log('  Admin:      admin@wallmapu.demo');
  console.log('  Mayorista:  mayorista@wallmapu.demo');
  console.log('  Minorista:  petshop@wallmapu.demo');
  console.log('  Cliente:    cliente@wallmapu.demo');
}

main().catch((err) => {
  console.error('\nError en el seed:', err.message);
  process.exit(1);
});
