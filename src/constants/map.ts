// Configuración centralizada del mapa para toda la aplicación

// Coordenadas fallback: Buenos Aires, Argentina (solo se usan si no se puede obtener ubicación del usuario)
export const FALLBACK_COORDINATES = {
  latitude: -34.6037,
  longitude: -58.3816,
};

// Zoom del mapa (latitudeDelta/longitudeDelta)
// Aproximación: 0.01 ≈ 1km, 0.05 ≈ 5km, 0.1 ≈ 10km, 0.2 ≈ 20km
export const MAP_ZOOM = {
  default: 0.02,        // Zoom por defecto (~2km de radio visual)
  close: 0.01,          // Zoom cercano para ver una tienda específica
  medium: 0.08,         // Zoom medio (~8km)
  far: 0.15,            // Zoom alejado (~15km)
};

// Radio de búsqueda de tiendas en kilómetros
export const SEARCH_RADIUS_KM = 20;

// Duración de animaciones del mapa en milisegundos
export const MAP_ANIMATION_DURATION = {
  fast: 300,
  normal: 500,
  slow: 800,
};

// Estilo del mapa para ocultar POIs de Google
export const CLEAN_MAP_STYLE = [
  {
    featureType: 'poi',
    elementType: 'labels',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.business',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit.station',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.medical',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.school',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.sports_complex',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.government',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.place_of_worship',
    stylers: [{ visibility: 'off' }],
  },
];

// Colores de marcadores por categoría de tienda
export const MARKER_COLORS = {
  petshop: '#2D5016',
  veterinaria: '#7B2D79',
  forrajeria: '#7CB342',
  peluqueria: '#2196F3',
  servicios: '#FF9800',
  distribuidor: '#9C27B0', // Púrpura para distribuidores
  default: '#015A41',
  closed: '#9E9E9E',
  selected: '#E86A33',
  user: '#4285F4', // Azul estilo Google Maps
};

// Helper para obtener color de marcador según categoría
export const getMarkerColor = (category?: string, isOpen: boolean = true): string => {
  if (!isOpen) return MARKER_COLORS.closed;

  switch (category) {
    case 'petshop':
      return MARKER_COLORS.petshop;
    case 'veterinaria':
      return MARKER_COLORS.veterinaria;
    case 'forrajeria':
      return MARKER_COLORS.forrajeria;
    case 'peluqueria':
      return MARKER_COLORS.peluqueria;
    case 'servicios':
      return MARKER_COLORS.servicios;
    case 'distribuidor':
      return MARKER_COLORS.distribuidor;
    default:
      return MARKER_COLORS.default;
  }
};
