import { useState, useCallback } from 'react';
import axios from 'axios';

interface PlaceSuggestion {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

interface PlaceDetails {
  address: string;
  city: string;
  province: string;
  latitude: number;
  longitude: number;
  formattedAddress: string;
}

export const useGooglePlacesAutocomplete = () => {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

  /**
   * Obtener sugerencias de direcciones
   */
  const fetchSuggestions = useCallback(
    async (input: string, types: string[] = ['address']) => {
      if (!input || input.length < 3) {
        setSuggestions([]);
        return;
      }

      try {
        setLoading(true);
        const response = await axios.get(
          'https://maps.googleapis.com/maps/api/place/autocomplete/json',
          {
            params: {
              input,
              key: GOOGLE_API_KEY,
              components: 'country:ar', // Limitar a Argentina
              types: types.join('|'),
              language: 'es',
            },
          }
        );

        if (response.data.status === 'OK') {
          const predictions = response.data.predictions.map((prediction: any) => ({
            placeId: prediction.place_id,
            description: prediction.description,
            mainText: prediction.structured_formatting.main_text,
            secondaryText: prediction.structured_formatting.secondary_text || '',
          }));
          setSuggestions(predictions);
        } else {
          setSuggestions([]);
        }
      } catch (error) {
        console.error('Error fetching place suggestions:', error);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    },
    [GOOGLE_API_KEY]
  );

  /**
   * Obtener detalles completos de un lugar (incluyendo coordenadas)
   */
  const getPlaceDetails = useCallback(
    async (placeId: string): Promise<PlaceDetails | null> => {
      try {
        setLoading(true);
        const response = await axios.get(
          'https://maps.googleapis.com/maps/api/place/details/json',
          {
            params: {
              place_id: placeId,
              key: GOOGLE_API_KEY,
              fields: 'address_components,formatted_address,geometry',
              language: 'es',
            },
          }
        );

        if (response.data.status === 'OK') {
          const result = response.data.result;
          const addressComponents = result.address_components;

          // Extraer componentes de dirección
          let street = '';
          let streetNumber = '';
          let city = '';
          let province = '';

          addressComponents.forEach((component: any) => {
            const types = component.types;

            if (types.includes('route')) {
              street = component.long_name;
            }
            if (types.includes('street_number')) {
              streetNumber = component.long_name;
            }
            if (
              types.includes('locality') ||
              types.includes('administrative_area_level_2')
            ) {
              city = component.long_name;
            }
            if (types.includes('administrative_area_level_1')) {
              province = component.long_name;
            }
          });

          // Construir address: si hay calle, usarla; si no, usar ciudad o formattedAddress
          let address = '';
          if (street) {
            address = streetNumber ? `${street} ${streetNumber}` : street;
          } else if (city) {
            address = city;
          } else {
            address = result.formatted_address;
          }

          return {
            address,
            city,
            province,
            latitude: result.geometry.location.lat,
            longitude: result.geometry.location.lng,
            formattedAddress: result.formatted_address,
          };
        }

        return null;
      } catch (error) {
        console.error('Error fetching place details:', error);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [GOOGLE_API_KEY]
  );

  /**
   * Limpiar sugerencias
   */
  const clearSuggestions = useCallback(() => {
    setSuggestions([]);
  }, []);

  return {
    suggestions,
    loading,
    fetchSuggestions,
    getPlaceDetails,
    clearSuggestions,
  };
};
