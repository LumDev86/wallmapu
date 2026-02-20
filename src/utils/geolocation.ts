/**
 * Calcula la distancia entre dos coordenadas usando la fórmula de Haversine
 * @param lat1 Latitud del punto 1
 * @param lon1 Longitud del punto 1
 * @param lat2 Latitud del punto 2
 * @param lon2 Longitud del punto 2
 * @returns Distancia en kilómetros
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
    Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10; // Redondear a 1 decimal
}

/**
 * Convierte grados a radianes
 */
function toRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Agrega distancia a cada tienda, filtra por radio y ordena por cercanía
 * @param shops Lista de tiendas
 * @param userLat Latitud del usuario
 * @param userLng Longitud del usuario
 * @param maxRadius Radio máximo en kilómetros (por defecto 50km)
 * @returns Lista de tiendas con distancia calculada, filtradas y ordenadas
 */
export function addDistanceAndSort<T extends { latitude?: number | string; longitude?: number | string }>(
  shops: T[],
  userLat: number | null | undefined,
  userLng: number | null | undefined,
  maxRadius: number = 50 // Radio por defecto: 50km
): (T & { distance?: number })[] {
  // Si no hay coordenadas del usuario, devolver vacío (no mostrar tiendas sin ubicación)
  if (!userLat || !userLng) {
    return [];
  }

  // Convertir userLat y userLng a números si son strings
  const userLatNum = typeof userLat === 'string' ? parseFloat(userLat) : userLat;
  const userLngNum = typeof userLng === 'string' ? parseFloat(userLng) : userLng;

  // Calcular distancia para cada tienda
  const shopsWithDistance = shops.map(shop => {
    // Si la tienda no tiene coordenadas, no calcular distancia
    if (!shop.latitude || !shop.longitude) {
      return { ...shop, distance: undefined };
    }

    // Convertir coordenadas de la tienda a números si son strings
    const shopLat = typeof shop.latitude === 'string' ? parseFloat(shop.latitude) : shop.latitude;
    const shopLng = typeof shop.longitude === 'string' ? parseFloat(shop.longitude) : shop.longitude;

    const distance = calculateDistance(userLatNum, userLngNum, shopLat, shopLng);

    return { ...shop, distance };
  });

  // Filtrar tiendas dentro del radio máximo
  const shopsInRadius = shopsWithDistance.filter(shop => {
    if (shop.distance === undefined) return false;
    return shop.distance <= maxRadius;
  });

  // Ordenar por distancia (las más cercanas primero)
  return shopsInRadius.sort((a, b) => {
    if (a.distance === undefined) return 1;
    if (b.distance === undefined) return -1;
    return a.distance - b.distance;
  });
}
