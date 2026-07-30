import React, { useState, useEffect } from 'react';
import { MainStackNavigationProp } from '../../types/navigation.types';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Location from 'expo-location';
import { COLORS } from '../../constants/colors';
import { userService, authService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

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

interface CompleteProfileScreenProps {
  navigation: MainStackNavigationProp<'CompleteProfile'>;
}

const CompleteProfileScreen: React.FC<CompleteProfileScreenProps> = ({ navigation }) => {
  const { setNeedsProfileCompletion, refreshUser } = useAuth();
  const insets = useSafeAreaInsets();

  // Datos opcionales del cliente
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [gender, setGender] = useState<Gender>('');
  const [barrio, setBarrio] = useState('');

  // Mascotas
  const [hasDogs, setHasDogs] = useState(false);
  const [hasCats, setHasCats] = useState(false);
  const [hasOtherPets, setHasOtherPets] = useState(false);
  const [pets, setPets] = useState<Pet[]>([]);
  const [showPetModal, setShowPetModal] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [petForm, setPetForm] = useState<Omit<Pet, 'id'>>({
    type: 'dog',
    name: '',
    breed: '',
    age: '',
  });

  // Ubicación
  const [locationPermission, setLocationPermission] = useState<'pending' | 'granted' | 'denied'>('pending');
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [userAddress, setUserAddress] = useState<{ province: string; city: string; address: string } | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);

  // Solicitar permisos de ubicación al cargar la pantalla
  useEffect(() => {
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    try {
      setLoadingLocation(true);

      // Verificar si ya tenemos permisos
      const { status: existingStatus } = await Location.getForegroundPermissionsAsync();

      if (existingStatus === 'granted') {
        setLocationPermission('granted');
        await getCurrentLocation();
        return;
      }

      // Solicitar permisos
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status === 'granted') {
        setLocationPermission('granted');
        await getCurrentLocation();
      } else {
        setLocationPermission('denied');
      }
    } catch (error) {
      console.error('Error requesting location permission:', error);
      setLocationPermission('denied');
    } finally {
      setLoadingLocation(false);
    }
  };

  const reverseGeocode = async (latitude: number, longitude: number) => {
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (results && results.length > 0) {
        const result = results[0];
        setUserAddress({
          province: result.region || '',
          city: result.city || result.subregion || '',
          address: [result.street, result.streetNumber].filter(Boolean).join(' ') || result.name || '',
        });
      }
    } catch (error) {
      console.error('Error reverse geocoding:', error);
    }
  };

  const getCurrentLocation = async () => {
    try {
      // Intentar obtener ubicación en caché primero (más rápido)
      const cachedLocation = await Location.getLastKnownPositionAsync();
      if (cachedLocation) {
        setUserLocation({
          latitude: cachedLocation.coords.latitude,
          longitude: cachedLocation.coords.longitude,
        });
      }

      // Obtener ubicación precisa
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      // Reverse geocode para obtener provincia y ciudad
      await reverseGeocode(location.coords.latitude, location.coords.longitude);
    } catch (error) {
      console.error('Error getting current location:', error);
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

  const handleSkip = () => {
    // Limpiar el flag y navegar al Home
    setNeedsProfileCompletion(false);
    navigation.reset({
      index: 0,
      routes: [{ name: 'HomeTabs' }],
    });
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      // Preparar datos para enviar
      const profileData: any = {};

      if (birthDate) {
        profileData.birthDate = birthDate.toISOString();
      }
      if (gender) {
        profileData.gender = gender;
      }
      if (barrio) {
        profileData.barrio = barrio;
      }

      // Guardar ubicación completa (provincia, ciudad, coordenadas)
      if (userLocation && userAddress) {
        await authService.updateLocation({
          province: userAddress.province,
          city: userAddress.city,
          address: userAddress.address,
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
        });
      } else if (userLocation) {
        profileData.latitude = userLocation.latitude;
        profileData.longitude = userLocation.longitude;
      }

      // Tipos de mascotas
      profileData.hasDogs = hasDogs;
      profileData.hasCats = hasCats;
      profileData.hasOtherPets = hasOtherPets;

      // Detalles de mascotas
      if (pets.length > 0) {
        profileData.pets = pets;
      }

      // Llamar al API para actualizar el perfil
      await userService.updateProfile(profileData);

      // Refrescar usuario en contexto para que el Home tenga los datos actualizados
      await refreshUser();

      // Limpiar el flag
      setNeedsProfileCompletion(false);

      Alert.alert(
        '¡Perfil completado!',
        'Tus datos han sido guardados correctamente.',
        [
          {
            text: 'Continuar',
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{ name: 'HomeTabs' }],
              });
            },
          },
        ]
      );
    } catch (error: any) {
      console.error('Error updating profile:', error);
      // Limpiar el flag aunque falle
      setNeedsProfileCompletion(false);
      // Si falla, igual permitir continuar
      Alert.alert(
        'Aviso',
        'No se pudieron guardar algunos datos, pero puedes completarlos más tarde desde tu perfil.',
        [
          {
            text: 'Continuar',
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{ name: 'HomeTabs' }],
              });
            },
          },
        ]
      );
    } finally {
      setLoading(false);
    }
  };

  const hasAnyData = () => {
    return birthDate || gender || barrio || hasDogs || hasCats || hasOtherPets || pets.length > 0;
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerSection}>
          <View style={styles.iconContainer}>
            <Ionicons name="person-circle-outline" size={80} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>¡Cuenta creada!</Text>
          <Text style={styles.subtitle}>
            Completa tu perfil para una mejor experiencia. Estos datos son opcionales y puedes agregarlos después.
          </Text>
        </View>

        {/* Sección de ubicación */}
        <View style={styles.locationSection}>
          <View style={styles.locationHeader}>
            <Ionicons name="location" size={24} color={COLORS.primary} />
            <Text style={styles.locationTitle}>Tu ubicación</Text>
          </View>

          {loadingLocation ? (
            <View style={styles.locationStatus}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.locationStatusText}>Obteniendo ubicación...</Text>
            </View>
          ) : locationPermission === 'granted' && userLocation ? (
            <View style={styles.locationGranted}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <Text style={styles.locationGrantedText}>
                Ubicación obtenida correctamente
              </Text>
            </View>
          ) : locationPermission === 'denied' ? (
            <View style={styles.locationDenied}>
              <View style={styles.locationDeniedContent}>
                <Ionicons name="warning" size={20} color="#FF9800" />
                <Text style={styles.locationDeniedText}>
                  Sin acceso a la ubicación. Podrás ver tiendas pero no filtradas por cercanía.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.retryLocationButton}
                onPress={requestLocationPermission}
              >
                <Text style={styles.retryLocationButtonText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.locationPending}>
              <Text style={styles.locationPendingText}>
                Para mostrarte tiendas cercanas, necesitamos acceder a tu ubicación.
              </Text>
              <TouchableOpacity
                style={styles.allowLocationButton}
                onPress={requestLocationPermission}
              >
                <Ionicons name="location" size={18} color={COLORS.white} />
                <Text style={styles.allowLocationButtonText}>Permitir ubicación</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.form}>
          {/* Fecha de nacimiento */}
          <Text style={styles.label}>Fecha de nacimiento</Text>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Ionicons name="calendar-outline" size={20} color="#999" />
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

          {/* Género */}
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

          {/* Barrio */}
          <Text style={styles.label}>Barrio</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="home-outline" size={20} color="#999" />
            <TextInput
              style={styles.input}
              placeholder="Tu barrio o zona"
              placeholderTextColor={COLORS.placeholder}
              value={barrio}
              onChangeText={setBarrio}
            />
          </View>

          {/* Mascotas */}
          <Text style={styles.label}>¿Tienes mascotas?</Text>
          <View style={styles.petTypesContainer}>
            <TouchableOpacity
              style={[styles.petTypeButton, hasDogs && styles.petTypeButtonActive]}
              onPress={() => setHasDogs(!hasDogs)}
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
            >
              <Text style={styles.petTypeEmoji}>🐾</Text>
              <Text style={[styles.petTypeText, hasOtherPets && styles.petTypeTextActive]}>
                Otros
              </Text>
              {hasOtherPets && <Ionicons name="checkmark-circle" size={16} color="#fff" />}
            </TouchableOpacity>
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
                        <TouchableOpacity onPress={() => editPet(pet)}>
                          <Ionicons name="pencil" size={20} color={COLORS.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => deletePet(pet.id)}>
                          <Ionicons name="trash-outline" size={20} color="#F44336" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        {/* Buttons */}
        <View style={styles.buttonsContainer}>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={22} color={COLORS.white} />
                <Text style={styles.saveButtonText}>Guardar y continuar</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipButton}
            onPress={handleSkip}
            disabled={loading}
          >
            <Text style={styles.skipButtonText}>Omitir por ahora</Text>
          </TouchableOpacity>

          <Text style={styles.skipHint}>
            Puedes completar estos datos más tarde desde tu perfil
          </Text>
        </View>
      </ScrollView>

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
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    marginBottom: 16,
  },
  // Estilos para sección de ubicación
  locationSection: {
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  locationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  locationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationStatusText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  locationGranted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 10,
  },
  locationGrantedText: {
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  locationDenied: {
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 10,
    gap: 12,
  },
  locationDeniedContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  locationDeniedText: {
    flex: 1,
    fontSize: 13,
    color: '#E65100',
    lineHeight: 18,
  },
  retryLocationButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#FF9800',
    borderRadius: 8,
  },
  retryLocationButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.white,
  },
  locationPending: {
    gap: 12,
  },
  locationPendingText: {
    fontSize: 14,
    color: COLORS.gray,
    lineHeight: 20,
  },
  allowLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    gap: 8,
  },
  allowLocationButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.text,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    color: COLORS.gray,
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  form: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  input: {
    flex: 1,
    height: 50,
    fontSize: 16,
    color: COLORS.text,
    marginLeft: 10,
  },
  // Estilos para fecha de nacimiento
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 50,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 10,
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
    marginBottom: 16,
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
    color: COLORS.white,
  },
  // Estilos para mascotas
  petTypesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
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
    backgroundColor: COLORS.white,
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
    color: COLORS.white,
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
    color: COLORS.gray,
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
    backgroundColor: COLORS.white,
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
    color: COLORS.gray,
  },
  petCardActions: {
    flexDirection: 'row',
    gap: 12,
  },
  // Botones
  buttonsContainer: {
    marginTop: 20,
    paddingTop: 10,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 56,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  saveButtonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '600',
  },
  skipButton: {
    borderRadius: 12,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.gray,
  },
  skipButtonText: {
    color: COLORS.gray,
    fontSize: 16,
    fontWeight: '600',
  },
  skipHint: {
    textAlign: 'center',
    color: COLORS.placeholder,
    fontSize: 13,
    marginTop: 12,
    lineHeight: 18,
  },
  // Estilos para el modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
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
    backgroundColor: COLORS.white,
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
    color: COLORS.white,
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
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default CompleteProfileScreen;
