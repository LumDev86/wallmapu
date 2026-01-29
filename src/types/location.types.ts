/**
 * Tipos relacionados con ubicación y Google Places
 */

/**
 * Predicción de lugar de Google Places Autocomplete
 */
export interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

/**
 * Datos de ubicación seleccionada
 */
export interface LocationData {
  address: string;
  latitude: number;
  longitude: number;
  province?: string;
  city?: string;
}

/**
 * Región del mapa
 */
export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

/**
 * Ubicación del usuario
 */
export interface UserLocation {
  latitude: number;
  longitude: number;
}
