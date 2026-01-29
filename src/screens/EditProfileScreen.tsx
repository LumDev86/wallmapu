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
  Image,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { authService, userService } from '../services/api';
import { COLORS } from '../constants/colors';
import LocationPicker, { LocationData } from '../components/LocationPicker';

// Tipos para mascotas
interface Pet {
  id: string;
  type: 'dog' | 'cat' | 'other';
  name: string;
  breed: string;
  age: string;
}

// Tipos para género
type Gender = 'female' | 'male' | 'other' | '';

interface EditProfileScreenProps {
  navigation: MainStackNavigationProp<any>;
}

const EditProfileScreen: React.FC<EditProfileScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const scrollViewRef = useRef<ScrollView>(null);

  // Verificar si es vendedor (retailer o wholesaler)
  const isVendor = user?.role === 'retailer' || user?.role === 'wholesaler';

  // Form state
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '+54');
  const [province, setProvince] = useState(user?.province || '');
  const [city, setCity] = useState(user?.city || '');
  const [address, setAddress] = useState(user?.address || '');
  const [latitude, setLatitude] = useState(user?.latitude || null);
  const [longitude, setLongitude] = useState(user?.longitude || null);
  const [photo, setPhoto] = useState<string | null>(user?.photo || null);
  const [photoUri, setPhotoUri] = useState<string | null>(null); // URI local de la nueva foto

  // Datos adicionales del perfil (solo para clientes)
  const [birthDate, setBirthDate] = useState<Date | null>(
    user?.birthDate ? new Date(user.birthDate) : null
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [gender, setGender] = useState<Gender>((user?.gender as Gender) || '');
  const [barrio, setBarrio] = useState(user?.barrio || '');

  // Mascotas
  const [hasDogs, setHasDogs] = useState(user?.hasDogs || false);
  const [hasCats, setHasCats] = useState(user?.hasCats || false);
  const [hasOtherPets, setHasOtherPets] = useState(user?.hasOtherPets || false);
  const [pets, setPets] = useState<Pet[]>(user?.pets || []);
  const [showPetModal, setShowPetModal] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [petForm, setPetForm] = useState<Omit<Pet, 'id'>>({
    type: 'dog',
    name: '',
    breed: '',
    age: '',
  });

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

    // Solo validar ubicación para clientes (no vendors)
    if (!isVendor) {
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
    }

    setErrors(newErrors);
    return isValid;
  };

  // Manejador cuando se selecciona una ubicación del LocationPicker
  const handleLocationSelected = (location: LocationData) => {
    console.log('📍 Ubicación seleccionada:', location);

    setProvince(location.province);
    setCity(location.city);
    setAddress(location.address);
    setLatitude(location.latitude);
    setLongitude(location.longitude);

    // Limpiar errores
    setErrors({
      province: '',
      city: '',
      address: '',
    });
  };

  // Funciones para fecha de nacimiento
  const formatBirthDate = (date: Date) => {
    return date.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setBirthDate(selectedDate);
    }
  };

  // Funciones para mascotas
  const addPet = () => {
    if (!petForm.name.trim()) {
      Alert.alert('Error', 'Por favor ingresa el nombre de tu mascota');
      return;
    }

    const newPet: Pet = {
      id: editingPet?.id || Date.now().toString(),
      ...petForm,
    };

    if (editingPet) {
      setPets(pets.map(p => p.id === editingPet.id ? newPet : p));
    } else {
      setPets([...pets, newPet]);
    }

    resetPetForm();
  };

  const resetPetForm = () => {
    setPetForm({ type: 'dog', name: '', breed: '', age: '' });
    setEditingPet(null);
    setShowPetModal(false);
  };

  const editPet = (pet: Pet) => {
    setEditingPet(pet);
    setPetForm({ type: pet.type, name: pet.name, breed: pet.breed, age: pet.age });
    setShowPetModal(true);
  };

  const deletePet = (petId: string) => {
    Alert.alert(
      'Eliminar mascota',
      '¿Estás seguro de eliminar esta mascota?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => setPets(pets.filter(p => p.id !== petId)) },
      ]
    );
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

      // Actualizar datos adicionales del perfil (solo para clientes)
      if (!isVendor) {
        const additionalData: any = {};

        if (birthDate) {
          additionalData.birthDate = birthDate.toISOString();
        }
        if (gender) {
          additionalData.gender = gender;
        }
        if (barrio) {
          additionalData.barrio = barrio;
        }

        // Tipos de mascotas
        additionalData.hasDogs = hasDogs;
        additionalData.hasCats = hasCats;
        additionalData.hasOtherPets = hasOtherPets;

        // Detalles de mascotas
        if (pets.length > 0) {
          additionalData.pets = pets;
        }

        // Solo enviar si hay datos para actualizar
        if (Object.keys(additionalData).length > 0) {
          console.log('📤 Enviando datos adicionales:', additionalData);
          await userService.updateProfile(additionalData);
        }
      }

      // Solo actualizar ubicación para clientes (no vendors)
      if (!isVendor) {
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
      }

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
                  onChangeText={(text) => setPhone(text.startsWith('+54') ? text : '+54')}
                  placeholder="Teléfono"
                  placeholderTextColor={COLORS.placeholder}
                  keyboardType="phone-pad"
                  editable={!loading}
                />
              </View>
            </View>

            {/* Datos adicionales solo para clientes */}
            {!isVendor && (
              <>
                {/* Sección de datos personales */}
                <View style={styles.sectionHeader}>
                  <Ionicons name="person-outline" size={22} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Datos Personales</Text>
                </View>

                {/* Fecha de nacimiento */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Fecha de nacimiento</Text>
                  <TouchableOpacity
                    style={styles.datePickerButton}
                    onPress={() => setShowDatePicker(true)}
                    disabled={loading}
                  >
                    <Ionicons name="calendar-outline" size={20} color="#666" />
                    <Text style={[styles.datePickerText, !birthDate && styles.placeholderText]}>
                      {birthDate ? formatBirthDate(birthDate) : 'Seleccionar fecha'}
                    </Text>
                  </TouchableOpacity>

                  {showDatePicker && (
                    <DateTimePicker
                      value={birthDate || new Date(2000, 0, 1)}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={handleDateChange}
                      maximumDate={new Date()}
                      minimumDate={new Date(1920, 0, 1)}
                    />
                  )}
                </View>

                {/* Género */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Género</Text>
                  <View style={styles.genderContainer}>
                    {[
                      { value: 'female', label: 'Femenino', icon: 'female' },
                      { value: 'male', label: 'Masculino', icon: 'male' },
                      { value: 'other', label: 'Otro', icon: 'person' },
                    ].map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.genderButton,
                          gender === option.value && styles.genderButtonActive,
                        ]}
                        onPress={() => setGender(option.value as Gender)}
                        disabled={loading}
                      >
                        <Ionicons
                          name={option.icon as any}
                          size={18}
                          color={gender === option.value ? '#fff' : COLORS.primary}
                        />
                        <Text
                          style={[
                            styles.genderButtonText,
                            gender === option.value && styles.genderButtonTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Barrio */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Barrio</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="home-outline" size={20} color="#666" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Tu barrio o zona"
                      placeholderTextColor={COLORS.placeholder}
                      value={barrio}
                      onChangeText={setBarrio}
                      editable={!loading}
                    />
                  </View>
                </View>

                {/* Sección de mascotas */}
                <View style={styles.sectionHeader}>
                  <Ionicons name="paw-outline" size={22} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Mascotas</Text>
                </View>

                {/* Tipos de mascotas */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>¿Tienes mascotas?</Text>
                  <View style={styles.petTypesContainer}>
                    <TouchableOpacity
                      style={[styles.petTypeButton, hasDogs && styles.petTypeButtonActive]}
                      onPress={() => setHasDogs(!hasDogs)}
                      disabled={loading}
                    >
                      <Text style={styles.petTypeEmoji}>🐕</Text>
                      <Text style={[styles.petTypeText, hasDogs && styles.petTypeTextActive]}>
                        Perros
                      </Text>
                      {hasDogs && <Ionicons name="checkmark-circle" size={16} color="#fff" />}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.petTypeButton, hasCats && styles.petTypeButtonActive]}
                      onPress={() => setHasCats(!hasCats)}
                      disabled={loading}
                    >
                      <Text style={styles.petTypeEmoji}>🐈</Text>
                      <Text style={[styles.petTypeText, hasCats && styles.petTypeTextActive]}>
                        Gatos
                      </Text>
                      {hasCats && <Ionicons name="checkmark-circle" size={16} color="#fff" />}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.petTypeButton, hasOtherPets && styles.petTypeButtonActive]}
                      onPress={() => setHasOtherPets(!hasOtherPets)}
                      disabled={loading}
                    >
                      <Text style={styles.petTypeEmoji}>🐾</Text>
                      <Text style={[styles.petTypeText, hasOtherPets && styles.petTypeTextActive]}>
                        Otros
                      </Text>
                      {hasOtherPets && <Ionicons name="checkmark-circle" size={16} color="#fff" />}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Lista de mascotas */}
                {(hasDogs || hasCats || hasOtherPets) && (
                  <View style={styles.petsSection}>
                    <View style={styles.petsSectionHeader}>
                      <Text style={styles.petsSectionTitle}>Mis mascotas</Text>
                      <TouchableOpacity
                        style={styles.addPetButton}
                        onPress={() => {
                          setPetForm({
                            type: hasDogs ? 'dog' : hasCats ? 'cat' : 'other',
                            name: '',
                            breed: '',
                            age: '',
                          });
                          setShowPetModal(true);
                        }}
                        disabled={loading}
                      >
                        <Ionicons name="add-circle" size={24} color={COLORS.primary} />
                        <Text style={styles.addPetButtonText}>Agregar</Text>
                      </TouchableOpacity>
                    </View>

                    {pets.length === 0 ? (
                      <Text style={styles.noPetsText}>
                        Agrega los datos de tus mascotas (opcional)
                      </Text>
                    ) : (
                      <View style={styles.petsList}>
                        {pets.map((pet) => (
                          <View key={pet.id} style={styles.petCard}>
                            <View style={styles.petCardLeft}>
                              <Text style={styles.petCardEmoji}>
                                {pet.type === 'dog' ? '🐕' : pet.type === 'cat' ? '🐈' : '🐾'}
                              </Text>
                              <View>
                                <Text style={styles.petCardName}>{pet.name}</Text>
                                <Text style={styles.petCardDetails}>
                                  {pet.breed ? pet.breed : 'Sin raza'} {pet.age ? `• ${pet.age}` : ''}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.petCardActions}>
                              <TouchableOpacity onPress={() => editPet(pet)} disabled={loading}>
                                <Ionicons name="pencil" size={20} color={COLORS.primary} />
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => deletePet(pet.id)} disabled={loading}>
                                <Ionicons name="trash-outline" size={20} color="#F44336" />
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              </>
            )}

            {/* Nota informativa para vendors */}
            {isVendor && (
              <View style={styles.vendorLocationNote}>
                <Ionicons name="information-circle-outline" size={20} color={COLORS.primary} />
                <Text style={styles.vendorLocationNoteText}>
                  La ubicación de tu negocio se gestiona desde la sección "Mi Tienda" en tu perfil.
                </Text>
              </View>
            )}

            {/* Location Section - Solo para clientes */}
            {!isVendor && (
              <>
                <View style={styles.sectionHeader}>
                  <Ionicons name="location-outline" size={22} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Ubicación</Text>
                </View>

                {/* LocationPicker - abre modal con mapa */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>
                    Seleccionar ubicación <Text style={styles.required}>*</Text>
                  </Text>
                  <LocationPicker
                    onLocationSelected={handleLocationSelected}
                    initialLocation={
                      typeof latitude === 'number' && typeof longitude === 'number'
                        ? { address, latitude, longitude, province, city }
                        : undefined
                    }
                  />
                  {(errors.province || errors.city || errors.address) && (
                    <Text style={styles.errorText}>
                      {errors.province || errors.city || errors.address}
                    </Text>
                  )}
                </View>

                {/* Campos de solo lectura mostrando la ubicación seleccionada */}
                {(province || city || address) && (
                  <View style={styles.locationPreview}>
                    {province ? (
                      <View style={styles.locationPreviewRow}>
                        <Ionicons name="map-outline" size={18} color={COLORS.primary} />
                        <Text style={styles.locationPreviewLabel}>Provincia:</Text>
                        <Text style={styles.locationPreviewValue}>{province}</Text>
                      </View>
                    ) : null}
                    {city ? (
                      <View style={styles.locationPreviewRow}>
                        <Ionicons name="business-outline" size={18} color={COLORS.primary} />
                        <Text style={styles.locationPreviewLabel}>Ciudad:</Text>
                        <Text style={styles.locationPreviewValue}>{city}</Text>
                      </View>
                    ) : null}
                    {address ? (
                      <View style={styles.locationPreviewRow}>
                        <Ionicons name="home-outline" size={18} color={COLORS.primary} />
                        <Text style={styles.locationPreviewLabel}>Dirección:</Text>
                        <Text style={styles.locationPreviewValue} numberOfLines={2}>{address}</Text>
                      </View>
                    ) : null}
                  </View>
                )}
              </>
            )}
          </View>

          <View style={styles.bottomPadding} />
        </ScrollView>

        {/* Save Button */}
        <View style={[styles.buttonContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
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

      {/* Modal para agregar/editar mascota */}
      <Modal
        visible={showPetModal}
        animationType="slide"
        transparent={true}
        onRequestClose={resetPetForm}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingPet ? 'Editar mascota' : 'Agregar mascota'}
              </Text>
              <TouchableOpacity onPress={resetPetForm}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            {/* Tipo de mascota */}
            <Text style={styles.modalLabel}>Tipo</Text>
            <View style={styles.petTypeModalContainer}>
              {[
                { value: 'dog', label: 'Perro', emoji: '🐕', enabled: hasDogs },
                { value: 'cat', label: 'Gato', emoji: '🐈', enabled: hasCats },
                { value: 'other', label: 'Otro', emoji: '🐾', enabled: hasOtherPets },
              ]
                .filter((t) => t.enabled)
                .map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.petTypeModalButton,
                      petForm.type === option.value && styles.petTypeModalButtonActive,
                    ]}
                    onPress={() => setPetForm({ ...petForm, type: option.value as Pet['type'] })}
                  >
                    <Text style={styles.petTypeModalEmoji}>{option.emoji}</Text>
                    <Text
                      style={[
                        styles.petTypeModalText,
                        petForm.type === option.value && styles.petTypeModalTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>

            {/* Nombre */}
            <Text style={styles.modalLabel}>Nombre *</Text>
            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                placeholder="Nombre de tu mascota"
                placeholderTextColor={COLORS.placeholder}
                value={petForm.name}
                onChangeText={(text) => setPetForm({ ...petForm, name: text })}
              />
            </View>

            {/* Raza */}
            <Text style={styles.modalLabel}>Raza</Text>
            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                placeholder="Ej: Labrador, Siamés, etc."
                placeholderTextColor={COLORS.placeholder}
                value={petForm.breed}
                onChangeText={(text) => setPetForm({ ...petForm, breed: text })}
              />
            </View>

            {/* Edad */}
            <Text style={styles.modalLabel}>Edad</Text>
            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                placeholder="Ej: 2 años, 6 meses"
                placeholderTextColor={COLORS.placeholder}
                value={petForm.age}
                onChangeText={(text) => setPetForm({ ...petForm, age: text })}
              />
            </View>

            {/* Botones */}
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelButton} onPress={resetPetForm}>
                <Text style={styles.modalCancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSaveButton} onPress={addPet}>
                <Text style={styles.modalSaveButtonText}>
                  {editingPet ? 'Guardar' : 'Agregar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  locationPreview: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  locationPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  locationPreviewLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  locationPreviewValue: {
    flex: 1,
    fontSize: 14,
    color: '#666',
  },
  vendorLocationNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  vendorLocationNoteText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 20,
  },
  // Estilos para fecha de nacimiento
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 12,
  },
  datePickerText: {
    fontSize: 16,
    color: COLORS.text,
  },
  placeholderText: {
    color: COLORS.placeholder,
  },
  // Estilos para género
  genderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  genderButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    gap: 6,
  },
  genderButtonActive: {
    backgroundColor: COLORS.primary,
  },
  genderButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  genderButtonTextActive: {
    color: '#fff',
  },
  // Estilos para mascotas
  petTypesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  petTypeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    gap: 4,
    backgroundColor: '#fff',
  },
  petTypeButtonActive: {
    backgroundColor: COLORS.primary,
  },
  petTypeEmoji: {
    fontSize: 16,
  },
  petTypeText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  petTypeTextActive: {
    color: '#fff',
  },
  petsSection: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  petsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  petsSectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  addPetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addPetButtonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  noPetsText: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
    paddingVertical: 16,
  },
  petsList: {
    gap: 8,
  },
  petCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  petCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  petCardEmoji: {
    fontSize: 24,
  },
  petCardName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  petCardDetails: {
    fontSize: 12,
    color: '#666',
  },
  petCardActions: {
    flexDirection: 'row',
    gap: 12,
  },
  // Estilos para el modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  modalInputContainer: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  modalInput: {
    height: 50,
    fontSize: 16,
    color: COLORS.text,
  },
  petTypeModalContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  petTypeModalButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    gap: 4,
    backgroundColor: '#fff',
  },
  petTypeModalButtonActive: {
    backgroundColor: COLORS.primary,
  },
  petTypeModalEmoji: {
    fontSize: 20,
  },
  petTypeModalText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  petTypeModalTextActive: {
    color: '#fff',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
  },
  modalCancelButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  modalSaveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  modalSaveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default EditProfileScreen;
