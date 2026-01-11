import React, { useState, useRef } from 'react';
import { MainStackNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { COLORS } from '../constants/colors';
import { AddressAutocompleteInput } from '../components/AddressAutocompleteInput';

interface EditProfileScreenProps {
  navigation: MainStackNavigationProp<any>;
}

const EditProfileScreen: React.FC<EditProfileScreenProps> = ({ navigation }) => {
  const { user, refreshUser } = useAuth();
  const scrollViewRef = useRef<ScrollView>(null);
  const addressFieldRef = useRef<View>(null);

  // Form state
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [province, setProvince] = useState(user?.province || '');
  const [city, setCity] = useState(user?.city || '');
  const [address, setAddress] = useState(user?.address || '');
  const [latitude, setLatitude] = useState(user?.latitude || null);
  const [longitude, setLongitude] = useState(user?.longitude || null);
  const [photo, setPhoto] = useState<string | null>(user?.photo || null);
  const [photoUri, setPhotoUri] = useState<string | null>(null); // URI local de la nueva foto

  // Loading state
  const [loading, setLoading] = useState(false);

  // Validation
  const [errors, setErrors] = useState({
    province: '',
    city: '',
    address: '',
  });

  const validateForm = (): boolean => {
    const newErrors = {
      province: '',
      city: '',
      address: '',
    };

    let isValid = true;

    // Province validation
    if (!province.trim()) {
      newErrors.province = 'La provincia es requerida';
      isValid = false;
    }

    // City validation
    if (!city.trim()) {
      newErrors.city = 'La ciudad es requerida';
      isValid = false;
    }

    // Address validation
    if (!address.trim()) {
      newErrors.address = 'La dirección es requerida';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Manejador cuando se selecciona un lugar del autocompletado
  const handleSelectPlace = (placeDetails: {
    address: string;
    city: string;
    province: string;
    latitude: number;
    longitude: number;
    formattedAddress: string;
  }) => {
    console.log('📍 Lugar seleccionado:', placeDetails);

    // Autocompletar todos los campos
    setAddress(placeDetails.address || placeDetails.formattedAddress);
    setCity(placeDetails.city);
    setProvince(placeDetails.province);
    setLatitude(placeDetails.latitude);
    setLongitude(placeDetails.longitude);

    // Limpiar errores
    setErrors({
      province: '',
      city: '',
      address: '',
    });
  };

  // Manejador para seleccionar foto de perfil
  const pickProfileImage = async () => {
    try {
      // Solicitar permisos
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Permisos necesarios',
          'Necesitamos acceso a tu galería para seleccionar una foto de perfil.'
        );
        return;
      }

      // Abrir selector de imágenes
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1], // Aspecto cuadrado
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setPhotoUri(uri); // Guardar URI local para subir después
        console.log('📸 Foto de perfil seleccionada:', uri);
      }
    } catch (error) {
      console.error('Error picking profile image:', error);
      Alert.alert('Error', 'No se pudo seleccionar la imagen');
    }
  };

  // Manejador para hacer scroll cuando se muestran sugerencias en el campo de dirección
  const handleAddressSuggestionsShow = () => {
    setTimeout(() => {
      addressFieldRef.current?.measureLayout(
        scrollViewRef.current as any,
        (x, y) => {
          scrollViewRef.current?.scrollTo({
            y: y - 100, // Scroll un poco antes del campo para dar espacio a las sugerencias
            animated: true,
          });
        },
        () => {
          console.log('Error measuring address field layout');
        }
      );
    }, 100);
  };

  const geocodeAddress = async (): Promise<{ lat: number; lng: number } | null> => {
    try {
      const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
      const fullAddress = `${address}, ${city}, ${province}, Argentina`;

      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(fullAddress)}&key=${GOOGLE_API_KEY}`
      );

      const data = await response.json();

      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        return { lat: location.lat, lng: location.lng };
      }

      return null;
    } catch (error) {
      console.error('Error geocoding address:', error);
      return null;
    }
  };

  const handleSave = async () => {
    // Validate form
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      // Update profile (name, phone, and photo) if changed
      if (name !== user?.name || phone !== user?.phone || photoUri) {
        const profileData: any = {};

        if (name.trim()) profileData.name = name.trim();
        if (phone.trim()) profileData.phone = phone.trim();
        if (photoUri) {
          profileData.photoUri = photoUri;
          profileData.userId = user?.id;
        }

        console.log('📤 Enviando actualización de perfil:', profileData);
        await authService.updateProfile(profileData);
      }

      // Geocodificar la dirección para obtener coordenadas
      let coords = null;
      if (latitude && longitude) {
        // Usar coordenadas existentes si ya las tiene
        coords = { lat: latitude, lng: longitude };
      } else {
        // Geocodificar la dirección para obtener coordenadas
        coords = await geocodeAddress();

        if (!coords) {
          Alert.alert(
            'Error',
            'No se pudo encontrar la ubicación. Por favor verifica que la dirección, ciudad y provincia sean correctas.'
          );
          setLoading(false);
          return;
        }

        setLatitude(coords.lat);
        setLongitude(coords.lng);
      }

      // Update location data with coordinates
      await authService.updateLocation({
        province,
        city,
        address,
        latitude: coords.lat,
        longitude: coords.lng,
      });

      // Refresh user data from server to ensure consistency
      await refreshUser();

      // Show success message
      Alert.alert(
        'Perfil actualizado',
        'Tus datos han sido actualizados exitosamente',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error: any) {
      console.error('❌ Error updating profile:', error);
      console.error('❌ Error status:', error?.response?.status);
      console.error('❌ Error data:', JSON.stringify(error?.response?.data, null, 2));
      console.error('❌ Error message:', error?.message);
      console.error('❌ Full error response:', JSON.stringify(error?.response, null, 2));

      const errorMessage = error?.response?.data?.message
        || error?.response?.data?.error
        || error?.message
        || 'No se pudo actualizar el perfil. Inténtalo de nuevo.';

      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name: string) => {
    const names = name.split(' ');
    if (names.length >= 2) {
      return `${names[0][0]}${names[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Editar Perfil</Text>
        <View style={styles.backButton} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* Avatar Section */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarContainer}>
              {photoUri || photo ? (
                <Image
                  source={{ uri: photoUri || photo || undefined }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{getInitials(name || 'U')}</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.editAvatarButton}
                onPress={pickProfileImage}
                disabled={loading}
              >
                <Ionicons name="camera" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
            <Text style={styles.changePhotoText}>Toca el ícono para cambiar tu foto</Text>
          </View>

          {/* Form Section */}
          <View style={styles.formSection}>
            {/* Name Field */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre completo</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Nombre completo"
                  placeholderTextColor={COLORS.placeholder}
                  editable={!loading}
                />
              </View>
            </View>

            {/* Email Field (readonly) */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={[styles.inputContainer, styles.inputDisabled]}>
                <Ionicons name="mail-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.inputTextDisabled]}
                  value={user?.email}
                  editable={false}
                  placeholder="Email"
                  placeholderTextColor={COLORS.placeholder}
                />
              </View>
              <Text style={styles.helperText}>El email no puede ser modificado</Text>
            </View>

            {/* Phone Field */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Teléfono</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="call-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Teléfono"
                  placeholderTextColor={COLORS.placeholder}
                  keyboardType="phone-pad"
                  editable={!loading}
                />
              </View>
            </View>

            {/* Location Section */}
            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={22} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Ubicación</Text>
            </View>

            {/* Province Field with Autocomplete */}
            <View style={[styles.inputGroup, { zIndex: 3000 }]}>
              <Text style={styles.label}>
                Provincia <Text style={styles.required}>*</Text>
              </Text>
              <AddressAutocompleteInput
                value={province}
                onChangeText={setProvince}
                onSelectPlace={handleSelectPlace}
                placeholder="Ej: Buenos Aires, Córdoba..."
                icon="map-outline"
                types={['(regions)']}
                editable={!loading}
                error={!!errors.province}
              />
              {errors.province ? <Text style={styles.errorText}>{errors.province}</Text> : null}
            </View>

            {/* City Field with Autocomplete */}
            <View style={[styles.inputGroup, { zIndex: 2000 }]}>
              <Text style={styles.label}>
                Ciudad <Text style={styles.required}>*</Text>
              </Text>
              <AddressAutocompleteInput
                value={city}
                onChangeText={setCity}
                onSelectPlace={handleSelectPlace}
                placeholder="Ej: Mar del Plata, Rosario..."
                icon="business-outline"
                types={['(cities)']}
                editable={!loading}
                error={!!errors.city}
              />
              {errors.city ? <Text style={styles.errorText}>{errors.city}</Text> : null}
            </View>

            {/* Address Field with Autocomplete */}
            <View ref={addressFieldRef} style={[styles.inputGroup, { zIndex: 1000 }]}>
              <Text style={styles.label}>
                Dirección completa <Text style={styles.required}>*</Text>
              </Text>
              <Text style={styles.helperText}>
                Escribe y selecciona de las sugerencias para autocompletar
              </Text>
              <AddressAutocompleteInput
                value={address}
                onChangeText={setAddress}
                onSelectPlace={handleSelectPlace}
                onSuggestionsShow={handleAddressSuggestionsShow}
                placeholder="Calle, Número, Ciudad, Provincia"
                icon="home-outline"
                types={['address']}
                editable={!loading}
                error={!!errors.address}
              />
              {errors.address ? <Text style={styles.errorText}>{errors.address}</Text> : null}
            </View>
          </View>

          <View style={styles.bottomPadding} />
        </ScrollView>

        {/* Save Button */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={24} color="#fff" />
                <Text style={styles.saveButtonText}>Guardar Cambios</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 400,
  },
  avatarSection: {
    backgroundColor: COLORS.primary,
    paddingBottom: 30,
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    overflow: 'hidden',
  },
  avatarText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
  },
  editAvatarButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  changePhotoText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 12,
    textAlign: 'center',
  },
  formSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  required: {
    color: COLORS.error,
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
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    padding: 0,
  },
  inputError: {
    borderColor: COLORS.error,
  },
  inputDisabled: {
    backgroundColor: '#F0F0F0',
  },
  inputTextDisabled: {
    color: '#999',
  },
  errorText: {
    fontSize: 13,
    color: COLORS.error,
    marginTop: 6,
    marginLeft: 4,
  },
  helperText: {
    fontSize: 13,
    color: '#666',
    marginTop: 6,
    marginLeft: 4,
  },
  bottomPadding: {
    height: 20,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#fff',
  },
});

export default EditProfileScreen;
