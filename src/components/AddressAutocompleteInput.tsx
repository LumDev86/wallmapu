import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGooglePlacesAutocomplete } from '../hooks/useGooglePlacesAutocomplete';
import { COLORS } from '../constants/colors';

interface AddressAutocompleteInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSelectPlace?: (placeDetails: {
    address: string;
    city: string;
    province: string;
    latitude: number;
    longitude: number;
    formattedAddress: string;
  }) => void;
  placeholder?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  types?: string[]; // 'address', '(regions)', '(cities)', etc.
  editable?: boolean;
  error?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  onSuggestionsShow?: () => void; // Callback cuando se muestran sugerencias
}

export const AddressAutocompleteInput: React.FC<AddressAutocompleteInputProps> = ({
  value,
  onChangeText,
  onSelectPlace,
  placeholder = 'Ingresa la dirección',
  icon = 'location-outline',
  types = ['address'],
  editable = true,
  error = false,
  containerStyle,
  onSuggestionsShow,
}) => {
  const { suggestions, loading, fetchSuggestions, getPlaceDetails, clearSuggestions } =
    useGooglePlacesAutocomplete();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [debounceTimeout, setDebounceTimeout] = useState<NodeJS.Timeout | null>(null);
  const [isUserTyping, setIsUserTyping] = useState(false); // Nuevo: saber si el usuario está escribiendo activamente
  const [isSelecting, setIsSelecting] = useState(false); // Flag para evitar que onBlur cierre al seleccionar

  // Debounce para las búsquedas - SOLO si el usuario está escribiendo
  useEffect(() => {
    if (debounceTimeout) {
      clearTimeout(debounceTimeout);
    }

    // Solo buscar sugerencias si el usuario está escribiendo activamente
    if (isUserTyping && value && value.length >= 3) {
      const timeout = setTimeout(() => {
        fetchSuggestions(value, types);
        setShowSuggestions(true);
        // Notificar al padre que se van a mostrar sugerencias
        if (onSuggestionsShow) {
          onSuggestionsShow();
        }
      }, 500); // 500ms de debounce

      setDebounceTimeout(timeout);
    } else if (!isUserTyping) {
      // Si no está escribiendo (carga inicial), no mostrar sugerencias
      clearSuggestions();
      setShowSuggestions(false);
    }

    return () => {
      if (debounceTimeout) {
        clearTimeout(debounceTimeout);
      }
    };
  }, [value, isUserTyping]);

  const handleSelectSuggestion = async (placeId: string, description: string) => {
    setIsSelecting(true); // Marcar que estamos seleccionando

    console.log('🔍 Seleccionando lugar:', placeId, description);

    // Obtener detalles del lugar (incluyendo coordenadas)
    if (onSelectPlace) {
      const details = await getPlaceDetails(placeId);
      console.log('📍 Detalles obtenidos:', details);
      if (details) {
        onSelectPlace(details);
      }
    }

    // Actualizar el input con la descripción seleccionada
    onChangeText(description);
    setShowSuggestions(false);
    clearSuggestions();
    setIsUserTyping(false); // Desactivar el modo de escritura al seleccionar
    setIsSelecting(false); // Fin de la selección
  };

  const handleFocus = () => {
    if (!isSelecting) {
      setIsUserTyping(true);
    }
  };

  const handleBlur = () => {
    // Solo cerrar si NO estamos en proceso de seleccionar
    if (!isSelecting) {
      setTimeout(() => {
        setShowSuggestions(false);
      }, 200);
    }
  };

  const handleTextChange = (text: string) => {
    setIsUserTyping(true);
    onChangeText(text);
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {/* Input */}
      <View style={[styles.inputContainer, error && styles.inputError]}>
        <Ionicons name={icon} size={20} color="#666" style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={handleTextChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          editable={editable}
          autoCorrect={false}
          autoCapitalize="words"
        />
        {loading && (
          <ActivityIndicator size="small" color={COLORS.primary} style={styles.loader} />
        )}
      </View>

      {/* Sugerencias */}
      {showSuggestions && suggestions.length > 0 && (
        <View style={styles.suggestionsContainer}>
          <ScrollView
            style={styles.suggestionsList}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}
          >
            {suggestions.map((item) => (
              <TouchableOpacity
                key={item.placeId}
                style={styles.suggestionItem}
                onPress={() => handleSelectSuggestion(item.placeId, item.description)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="location-outline"
                  size={18}
                  color={COLORS.primary}
                  style={styles.suggestionIcon}
                />
                <View style={styles.suggestionTextContainer}>
                  <Text style={styles.suggestionMainText}>{item.mainText}</Text>
                  {item.secondaryText && (
                    <Text style={styles.suggestionSecondaryText}>{item.secondaryText}</Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 9999,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputError: {
    borderColor: COLORS.error,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    padding: 0,
  },
  loader: {
    marginLeft: 8,
  },
  suggestionsContainer: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 20,
    maxHeight: 200,
    zIndex: 10000,
  },
  suggestionsList: {
    flexGrow: 0,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  suggestionIcon: {
    marginRight: 12,
  },
  suggestionTextContainer: {
    flex: 1,
  },
  suggestionMainText: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  suggestionSecondaryText: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
});
