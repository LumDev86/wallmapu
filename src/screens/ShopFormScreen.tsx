import React, { useState, useEffect } from 'react';
import { MainStackNavigationProp } from '../types/navigation.types';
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
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shopService } from '../services/api';
import { CreateShopRequest, UpdateShopRequest, ImageFile, Schedule, DaySchedule, Shift } from '../types/product.types';
import { normalizeShifts } from '../utils/formatters';
import { COLORS } from '../constants/colors';
import LocationPicker from '../components/LocationPicker';
import { useAuth } from '../context/AuthContext';

interface ShopFormScreenProps {
  route: any;
  navigation: MainStackNavigationProp<any>;
}

type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
type ShopCategory = 'petshop' | 'forrajeria' | 'veterinaria' | 'peluqueria' | 'servicios' | 'distribuidor';
type IVAPosition = 'responsable_inscripto' | 'monotributo' | 'exento' | 'consumidor_final';

// Configuración de categorías de tienda
const SHOP_CATEGORIES: { value: ShopCategory; label: string; icon: string; description: string }[] = [
  { value: 'petshop', label: 'Pet Shop', icon: 'storefront', description: 'Venta de productos para mascotas' },
  { value: 'forrajeria', label: 'Forrajería', icon: 'leaf', description: 'Alimentos y productos agrícolas' },
  { value: 'veterinaria', label: 'Veterinaria', icon: 'medkit', description: 'Servicios veterinarios' },
  { value: 'peluqueria', label: 'Peluquería', icon: 'cut', description: 'Estética para mascotas' },
  { value: 'servicios', label: 'Servicios', icon: 'build', description: 'Otros servicios' },
  { value: 'distribuidor', label: 'Distribuidor', icon: 'cube', description: 'Distribución mayorista' },
];

const DAYS_OF_WEEK: { key: DayOfWeek; label: string }[] = [
  { key: 'monday', label: 'Lunes' },
  { key: 'tuesday', label: 'Martes' },
  { key: 'wednesday', label: 'Miércoles' },
  { key: 'thursday', label: 'Jueves' },
  { key: 'friday', label: 'Viernes' },
  { key: 'saturday', label: 'Sábado' },
  { key: 'sunday', label: 'Domingo' },
];

const ShopFormScreen: React.FC<ShopFormScreenProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Determinar si es crear o editar según los parámetros
  const shopId = route.params?.shopId;
  const isEditMode = !!shopId;

  // Determinar tipo de tienda según rol del usuario
  const getDefaultShopType = (): 'retailer' | 'wholesaler' => {
    if (user?.role === 'wholesaler') return 'wholesaler';
    return 'retailer';
  };

  // Form state - Información básica
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [shopCategory, setShopCategory] = useState<ShopCategory>('petshop');
  const [type, setType] = useState<'retailer' | 'wholesaler'>(getDefaultShopType());
  const [distributorCode, setDistributorCode] = useState('');

  // Ubicación
  const [address, setAddress] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>();
  const [longitude, setLongitude] = useState<number | undefined>();

  // Contacto
  const [phone, setPhone] = useState('+54');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [notificationEmail, setNotificationEmail] = useState('');
  const [website, setWebsite] = useState('');

  // Datos fiscales
  const [razonSocial, setRazonSocial] = useState('');
  const [direccionFiscal, setDireccionFiscal] = useState('');
  const [cuit, setCuit] = useState('');
  const [ivaPosition, setIvaPosition] = useState<IVAPosition>('monotributo');
  const [iibb, setIibb] = useState('');
  const [convenioMultilateral, setConvenioMultilateral] = useState(false);

  // Datos bancarios
  const [bankAccount, setBankAccount] = useState('');
  const [bankAlias, setBankAlias] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');

  // Imágenes
  const [logo, setLogo] = useState<ImageFile | null>(null);
  const [banner, setBanner] = useState<ImageFile | null>(null);
  const [currentLogoUrl, setCurrentLogoUrl] = useState<string>('');
  const [currentBannerUrl, setCurrentBannerUrl] = useState<string>('');

  // Horarios (con soporte para múltiples turnos)
  const [schedule, setSchedule] = useState<{ [key in DayOfWeek]?: DaySchedule }>({
    monday: { shifts: [{ open: '09:00', close: '18:00' }] },
    tuesday: { shifts: [{ open: '09:00', close: '18:00' }] },
    wednesday: { shifts: [{ open: '09:00', close: '18:00' }] },
    thursday: { shifts: [{ open: '09:00', close: '18:00' }] },
    friday: { shifts: [{ open: '09:00', close: '18:00' }] },
    saturday: { shifts: [{ open: '09:00', close: '13:00' }] },
  });

  // UI state
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEditMode);
  const [showScheduleEditor, setShowScheduleEditor] = useState(false);
  const [showFiscalData, setShowFiscalData] = useState(true);

  // Cargar datos de la tienda al montar (solo en modo edición)
  useEffect(() => {
    if (!isEditMode) return;

    const loadShopData = async () => {
      try {
        setLoadingData(true);
        const shop = await shopService.getById(shopId);

        console.log('🏪 Datos de la tienda recibidos del backend:');
        console.log('📋 Shop completo:', JSON.stringify(shop, null, 2));
        console.log('💳 Datos bancarios específicos:');
        console.log('  - bankAccount:', shop.bankAccount);
        console.log('  - bankAlias:', shop.bankAlias);
        console.log('  - accountHolder:', shop.accountHolder);
        console.log('  - bankName:', shop.bankName);

        // Cargar datos básicos
        if (shop.name) setName(shop.name);
        if (shop.description) setDescription(shop.description);
        if (shop.type) setType(shop.type);
        if (shop.category) setShopCategory(shop.category as ShopCategory);
        if (shop.distributorCode) setDistributorCode(shop.distributorCode);

        // Ubicación
        if (shop.address) setAddress(shop.address);
        if (shop.province) setProvince(shop.province);
        if (shop.city) setCity(shop.city);
        if (shop.postalCode) setPostalCode(shop.postalCode);
        if (shop.latitude) setLatitude(parseFloat(shop.latitude));
        if (shop.longitude) setLongitude(parseFloat(shop.longitude));

        // Contacto
        if (shop.phone) setPhone(shop.phone);
        if (shop.whatsapp) setWhatsapp(shop.whatsapp);
        if (shop.email) setEmail(shop.email);
        if (shop.notificationEmail) setNotificationEmail(shop.notificationEmail);
        if (shop.website) setWebsite(shop.website);

        // Datos fiscales
        if (shop.razonSocial) setRazonSocial(shop.razonSocial);
        if (shop.direccionFiscal) setDireccionFiscal(shop.direccionFiscal);
        if (shop.cuit) setCuit(formatCuit(shop.cuit));
        if (shop.ivaPosition) setIvaPosition(shop.ivaPosition as IVAPosition);
        if (shop.iibb) setIibb(shop.iibb);
        if (shop.convenioMultilateral !== undefined) setConvenioMultilateral(shop.convenioMultilateral);

        // Datos bancarios
        if (shop.bankAccount) setBankAccount(shop.bankAccount);
        if (shop.bankAlias) setBankAlias(shop.bankAlias);
        if (shop.accountHolder) setAccountHolder(shop.accountHolder);
        if (shop.bankName) setBankName(shop.bankName);

        // Horarios (retrocompatible con formato viejo y nuevo)
        if (shop.schedule) {
          const scheduleState: Record<string, DaySchedule> = {};
          Object.entries(shop.schedule).forEach(([day, dayData]) => {
            if (dayData) {
              const shifts = normalizeShifts(dayData);
              if (shifts.length > 0) {
                scheduleState[day] = {
                  shifts,
                  closed: false,
                  splitShift: shifts.length > 1,
                };
              }
            }
          });
          setSchedule(scheduleState);
        }

        // Imágenes
        if (shop.logo) setCurrentLogoUrl(shop.logo);
        if (shop.banner) setCurrentBannerUrl(shop.banner);

      } catch (error: any) {
        console.error('Error loading shop data:', error);
        Alert.alert('Error', 'No se pudieron cargar los datos de la tienda');
        navigation.goBack();
      } finally {
        setLoadingData(false);
      }
    };

    loadShopData();
  }, [shopId, isEditMode]);

  // Validar código de distribuidor (formato: CP + 2 letras + 2 números, ej: CPAB01)
  const validateDistributorCode = (code: string): boolean => {
    const regex = /^CP[A-Z]{2}[0-9]{2}$/;
    return regex.test(code.toUpperCase());
  };

  // Validar CUIT (formato: XX-XXXXXXXX-X)
  const formatCuit = (value: string): string => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 2) return numbers;
    if (numbers.length <= 10) return `${numbers.slice(0, 2)}-${numbers.slice(2)}`;
    return `${numbers.slice(0, 2)}-${numbers.slice(2, 10)}-${numbers.slice(10, 11)}`;
  };

  const handleCuitChange = (value: string) => {
    const formatted = formatCuit(value);
    if (formatted.replace(/-/g, '').length <= 11) {
      setCuit(formatted);
    }
  };

  // Validation
  const validateForm = (): boolean => {
    if (!name.trim()) {
      Alert.alert('Error', 'El nombre de la tienda es requerido');
      return false;
    }

    if (shopCategory === 'distribuidor' && distributorCode.trim()) {
      if (!validateDistributorCode(distributorCode)) {
        Alert.alert('Error', 'El código de autorización no es válido. Formato: CPXX00 (ej: CPAB01)');
        return false;
      }
    }

    if (!address.trim()) {
      Alert.alert('Error', 'La dirección es requerida. Por favor selecciona una ubicación en el mapa.');
      return false;
    }

    if (!province.trim()) {
      Alert.alert('Error', 'La provincia es requerida');
      return false;
    }

    if (!city.trim()) {
      Alert.alert('Error', 'La ciudad es requerida');
      return false;
    }

    if (!postalCode.trim()) {
      Alert.alert('Error', 'El código postal es requerido');
      return false;
    }

    if (!/^[A-Za-z0-9]+$/.test(postalCode)) {
      Alert.alert('Error', 'El código postal solo puede contener letras y números');
      return false;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Error', 'Por favor ingresa un email válido');
      return false;
    }

    if (notificationEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notificationEmail)) {
      Alert.alert('Error', 'Por favor ingresa un email de notificaciones válido');
      return false;
    }

    if (cuit && cuit.replace(/-/g, '').length !== 11) {
      Alert.alert('Error', 'El CUIT debe tener 11 dígitos');
      return false;
    }

    return true;
  };

  // Image picker
  const pickImage = async (type: 'logo' | 'banner') => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Permiso denegado',
          'Necesitamos permisos para acceder a tu galería de fotos'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: type === 'logo' ? [1, 1] : [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const imageFile: ImageFile = {
          uri: result.assets[0].uri,
          type: 'image/jpeg',
          name: type === 'logo' ? 'logo.jpg' : 'banner.jpg',
        };

        if (type === 'logo') {
          setLogo(imageFile);
        } else {
          setBanner(imageFile);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'No se pudo seleccionar la imagen');
    }
  };

  // Schedule management
  const updateDaySchedule = (day: DayOfWeek, shiftIndex: number, field: 'open' | 'close', value: string) => {
    setSchedule((prev) => {
      const dayData = prev[day];
      if (!dayData) return prev;
      const newShifts = [...dayData.shifts];
      newShifts[shiftIndex] = { ...newShifts[shiftIndex], [field]: value };
      return {
        ...prev,
        [day]: { ...dayData, shifts: newShifts, closed: false },
      };
    });
  };

  const toggleDayClosed = (day: DayOfWeek) => {
    setSchedule((prev) => {
      const newSchedule = { ...prev };
      if (newSchedule[day]?.closed || !newSchedule[day]) {
        newSchedule[day] = { shifts: [{ open: '09:00', close: '18:00' }], closed: false };
      } else {
        delete newSchedule[day];
      }
      return newSchedule;
    });
  };

  const toggleSplitShift = (day: DayOfWeek) => {
    setSchedule((prev) => {
      const dayData = prev[day];
      if (!dayData) return prev;
      if (dayData.splitShift) {
        // Desactivar: quitar segundo turno
        return {
          ...prev,
          [day]: { ...dayData, shifts: [dayData.shifts[0]], splitShift: false },
        };
      } else {
        // Activar: agregar segundo turno con valores default
        return {
          ...prev,
          [day]: {
            ...dayData,
            shifts: [...dayData.shifts, { open: '17:00', close: '21:00' }],
            splitShift: true,
          },
        };
      }
    });
  };

  const isDayClosed = (day: DayOfWeek): boolean => {
    return !schedule[day] || schedule[day]?.closed === true;
  };

  // Submit
  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    try {
      // Build schedule with shifts format
      const finalSchedule: Schedule = {};
      Object.entries(schedule).forEach(([day, dayData]) => {
        if (dayData && !dayData.closed && dayData.shifts.length > 0) {
          finalSchedule[day] = {
            shifts: dayData.shifts.map(s => ({ open: s.open, close: s.close })),
          };
        }
      });

      const finalType = shopCategory === 'distribuidor' ? 'wholesaler' : type;

      const shopData: CreateShopRequest | UpdateShopRequest = {
        name: name.trim(),
        description: description.trim() || undefined,
        type: finalType,
        category: shopCategory,
        address: address.trim(),
        province: province.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        latitude: latitude,
        longitude: longitude,
        phone: phone.trim() || undefined,
        whatsapp: whatsapp.trim() || undefined,
        email: email.trim() || undefined,
        notificationEmail: notificationEmail.trim() || undefined,
        website: website.trim() || undefined,
        schedule: Object.keys(finalSchedule).length > 0 ? finalSchedule : undefined,
        logo: logo || undefined,
        banner: banner || undefined,
        razonSocial: razonSocial.trim() || undefined,
        direccionFiscal: direccionFiscal.trim() || undefined,
        cuit: cuit.replace(/-/g, '') || undefined,
        ivaPosition: ivaPosition || undefined,
        iibb: iibb.trim() || undefined,
        convenioMultilateral: convenioMultilateral,
        bankAccount: bankAccount.trim() || undefined,
        bankAlias: bankAlias.trim() || undefined,
        accountHolder: accountHolder.trim() || undefined,
        bankName: bankName.trim() || undefined,
        distributorCode: shopCategory === 'distribuidor' ? distributorCode.toUpperCase().trim() : undefined,
      };

      console.log(`${isEditMode ? 'Updating' : 'Creating'} shop with data:`, {
        ...shopData,
        logo: logo ? 'present' : 'absent',
        banner: banner ? 'present' : 'absent',
      });

      if (isEditMode) {
        // Editar tienda existente
        await shopService.update(shopId, shopData as UpdateShopRequest);
        Alert.alert(
          'Tienda actualizada',
          'Los cambios se han guardado exitosamente.',
          [
            {
              text: 'Aceptar',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      } else {
        // Crear nueva tienda
        await shopService.create(shopData as CreateShopRequest);
        Alert.alert(
          'Tienda creada',
          'Tu tienda ha sido creada exitosamente. Ahora debes suscribirte para que aparezca en el mapa.',
          [
            {
              text: 'Suscribirme',
              onPress: () => navigation.replace('Subscription'),
            },
          ]
        );
      }
    } catch (error: any) {
      console.error(`Error ${isEditMode ? 'updating' : 'creating'} shop:`, error);
      console.error('Error response:', error?.response?.data);

      let errorMessage = `No se pudo ${isEditMode ? 'actualizar' : 'crear'} la tienda. Por favor intenta nuevamente.`;

      if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error?.response?.data?.errors) {
        const errors = error.response.data.errors;
        if (Array.isArray(errors)) {
          errorMessage = errors.map((e: any) => e.message || e).join('\n');
        } else {
          errorMessage = JSON.stringify(errors);
        }
      }

      Alert.alert(`Error al ${isEditMode ? 'actualizar' : 'crear'} tienda`, errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Mostrar loading mientras se cargan los datos en modo edición
  if (loadingData) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isEditMode ? 'Editar' : 'Crear'} Tienda</Text>
          <View style={styles.headerPlaceholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Cargando datos de la tienda...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditMode ? 'Editar' : 'Crear'} Tienda</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Basic Information Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Información Básica</Text>

            {/* Retailer/Wholesaler Type */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Tipo de negocio <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.typeButtonsContainer}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === 'retailer' && styles.typeButtonActive,
                  ]}
                  onPress={() => setType('retailer')}
                  disabled={loading}
                >
                  <Ionicons
                    name="storefront-outline"
                    size={24}
                    color={type === 'retailer' ? COLORS.white : COLORS.primary}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === 'retailer' && styles.typeButtonTextActive,
                    ]}
                  >
                    Mi Tienda
                  </Text>
                  <Text
                    style={[
                      styles.typeButtonSubtext,
                      type === 'retailer' && styles.typeButtonSubtextActive,
                    ]}
                  >
                    Venta minorista
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === 'wholesaler' && styles.typeButtonActive,
                  ]}
                  onPress={() => setType('wholesaler')}
                  disabled={loading}
                >
                  <Ionicons
                    name="business-outline"
                    size={24}
                    color={type === 'wholesaler' ? COLORS.white : COLORS.primary}
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === 'wholesaler' && styles.typeButtonTextActive,
                    ]}
                  >
                    Mi Empresa
                  </Text>
                  <Text
                    style={[
                      styles.typeButtonSubtext,
                      type === 'wholesaler' && styles.typeButtonSubtextActive,
                    ]}
                  >
                    Venta mayorista
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Shop Category */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Categoría de tienda <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.categoryContainer}>
                {SHOP_CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat.value}
                    style={[
                      styles.categoryCard,
                      shopCategory === cat.value && styles.categoryCardActive,
                    ]}
                    onPress={() => setShopCategory(cat.value)}
                    disabled={loading}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={24}
                      color={shopCategory === cat.value ? COLORS.white : COLORS.primary}
                    />
                    <Text
                      style={[
                        styles.categoryCardLabel,
                        shopCategory === cat.value && styles.categoryCardLabelActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Nombre de la tienda <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.inputContainer}>
                <Ionicons name="storefront-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Ej: Mascotería El Amigo Fiel"
                  placeholderTextColor={COLORS.placeholder}
                  value={name}
                  onChangeText={setName}
                  editable={!loading}
                />
              </View>
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Descripción</Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Describe tu tienda, productos y servicios..."
                  placeholderTextColor={COLORS.placeholder}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  editable={!loading}
                />
              </View>
            </View>
          </View>

          {/* Location Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ubicación</Text>

            {/* Location Picker with Map */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Ubicación de tu tienda <Text style={styles.required}>*</Text>
              </Text>
              <LocationPicker
                onLocationSelected={(location) => {
                  console.log('Location selected:', location);

                  const parts = location.address.split(',').map(p => p.trim()).filter(p => p);
                  console.log('Address parts:', parts);

                  let extractedCity = '';
                  let extractedProvince = '';
                  let streetAddress = '';

                  if (parts.length >= 4) {
                    streetAddress = parts[0];
                    extractedCity = parts[1];
                    extractedProvince = parts[2];
                  } else if (parts.length === 3) {
                    streetAddress = parts[0];
                    extractedCity = parts[1];
                    extractedProvince = parts[2];
                  } else if (parts.length === 2) {
                    streetAddress = parts[0];
                    extractedCity = parts[0];
                    extractedProvince = parts[1];
                  } else if (parts.length === 1) {
                    streetAddress = parts[0];
                    extractedCity = parts[0];
                    extractedProvince = 'Entre Ríos';
                  }

                  console.log('Extracted data:');
                  console.log('- Street:', streetAddress);
                  console.log('- City:', extractedCity);
                  console.log('- Province:', extractedProvince);

                  setAddress(streetAddress);
                  setCity(extractedCity);
                  setProvince(extractedProvince);
                  setLatitude(location.latitude);
                  setLongitude(location.longitude);
                }}
                initialLocation={
                  latitude && longitude
                    ? { address, latitude, longitude }
                    : undefined
                }
              />
              <Text style={styles.helperText}>
                Busca tu tienda en el mapa o arrastra el marcador para obtener la ubicación exacta con coordenadas.
              </Text>
            </View>

            {/* Vista previa de la ubicación seleccionada */}
            {(address || city || province) && (
              <View style={styles.locationPreview}>
                <View style={styles.locationPreviewHeader}>
                  <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                  <Text style={styles.locationPreviewTitle}>Ubicación seleccionada</Text>
                </View>
                {address ? (
                  <View style={styles.locationPreviewRow}>
                    <Ionicons name="home-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.locationPreviewLabel}>Domicilio:</Text>
                    <Text style={styles.locationPreviewValue} numberOfLines={2}>{address}</Text>
                  </View>
                ) : null}
                {city ? (
                  <View style={styles.locationPreviewRow}>
                    <Ionicons name="business-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.locationPreviewLabel}>Localidad:</Text>
                    <Text style={styles.locationPreviewValue}>{city}</Text>
                  </View>
                ) : null}
                {province ? (
                  <View style={styles.locationPreviewRow}>
                    <Ionicons name="map-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.locationPreviewLabel}>Provincia:</Text>
                    <Text style={styles.locationPreviewValue}>{province}</Text>
                  </View>
                ) : null}
              </View>
            )}

            {/* Código Postal */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Código Postal <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.inputContainer}>
                <Ionicons name="location-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Ej: 1414"
                  placeholderTextColor={COLORS.placeholder}
                  value={postalCode}
                  onChangeText={setPostalCode}
                  autoCapitalize="characters"
                  maxLength={10}
                  editable={!loading}
                />
              </View>
            </View>
          </View>

          {/* Contact Information Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Información de Contacto</Text>

            {/* Phone */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Teléfono</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="call-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="+5491112345678"
                  placeholderTextColor={COLORS.placeholder}
                  value={phone}
                  onChangeText={(text) => setPhone(text.startsWith('+54') ? text : '+54')}
                  keyboardType="phone-pad"
                  editable={!loading}
                />
              </View>
            </View>

            {/* Email */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email público</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="mail-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="tienda@ejemplo.com"
                  placeholderTextColor={COLORS.placeholder}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={!loading}
                />
              </View>
            </View>

            {/* Website */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Sitio web</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="globe-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="https://www.mitienda.com"
                  placeholderTextColor={COLORS.placeholder}
                  value={website}
                  onChangeText={setWebsite}
                  keyboardType="url"
                  autoCapitalize="none"
                  editable={!loading}
                />
              </View>
            </View>
          </View>

          {/* Banking Data Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Datos Bancarios</Text>
            <Text style={styles.sectionSubtitle}>
              Información para recibir pagos (opcional)
            </Text>

            {/* CBU/CVU */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>CBU/CVU</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="card-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="CBU o CVU (22 dígitos)"
                  placeholderTextColor={COLORS.placeholder}
                  value={bankAccount}
                  onChangeText={setBankAccount}
                  keyboardType="numeric"
                  maxLength={22}
                  editable={!loading}
                />
              </View>
            </View>

            {/* Alias */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Alias</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="at-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Alias de Mercado Pago o banco"
                  placeholderTextColor={COLORS.placeholder}
                  value={bankAlias}
                  onChangeText={setBankAlias}
                  editable={!loading}
                />
              </View>
            </View>

            {/* Account Holder */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Titular de la cuenta</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="person-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del titular"
                  placeholderTextColor={COLORS.placeholder}
                  value={accountHolder}
                  onChangeText={setAccountHolder}
                  editable={!loading}
                />
              </View>
            </View>

            {/* Bank Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Banco</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="business-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Nombre del banco o entidad"
                  placeholderTextColor={COLORS.placeholder}
                  value={bankName}
                  onChangeText={setBankName}
                  editable={!loading}
                />
              </View>
            </View>
          </View>

          {/* Fiscal Data Section */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeaderToggle}
              onPress={() => setShowFiscalData(!showFiscalData)}
            >
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="document-text-outline" size={22} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Datos Fiscales</Text>
              </View>
              <Ionicons
                name={showFiscalData ? 'chevron-up' : 'chevron-down'}
                size={24}
                color={COLORS.primary}
              />
            </TouchableOpacity>
            <Text style={styles.sectionSubtitle}>
              Información requerida para facturación (opcional)
            </Text>

            {showFiscalData && (
              <View style={styles.fiscalDataContainer}>
                {/* Razón Social */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Razón Social</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="briefcase-outline" size={20} color="#999" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Nombre de la empresa o persona"
                      placeholderTextColor={COLORS.placeholder}
                      value={razonSocial}
                      onChangeText={setRazonSocial}
                      editable={!loading}
                    />
                  </View>
                </View>

                {/* CUIT */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>CUIT</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="card-outline" size={20} color="#999" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="XX-XXXXXXXX-X"
                      placeholderTextColor={COLORS.placeholder}
                      value={cuit}
                      onChangeText={handleCuitChange}
                      keyboardType="numeric"
                      maxLength={13}
                      editable={!loading}
                    />
                  </View>
                </View>

                {/* Tipo de contribuyente */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Posición frente a IVA</Text>
                  <View style={styles.ivaContainer}>
                    <TouchableOpacity
                      style={[
                        styles.ivaButton,
                        ivaPosition === 'responsable_inscripto' && styles.ivaButtonActive,
                      ]}
                      onPress={() => setIvaPosition('responsable_inscripto')}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.ivaButtonText,
                          ivaPosition === 'responsable_inscripto' && styles.ivaButtonTextActive,
                        ]}
                      >
                        Responsable Inscripto
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.ivaButton,
                        ivaPosition === 'monotributo' && styles.ivaButtonActive,
                      ]}
                      onPress={() => setIvaPosition('monotributo')}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.ivaButtonText,
                          ivaPosition === 'monotributo' && styles.ivaButtonTextActive,
                        ]}
                      >
                        Monotributo
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.ivaButton,
                        ivaPosition === 'exento' && styles.ivaButtonActive,
                      ]}
                      onPress={() => setIvaPosition('exento')}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.ivaButtonText,
                          ivaPosition === 'exento' && styles.ivaButtonTextActive,
                        ]}
                      >
                        Exento
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Domicilio Fiscal */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Domicilio Fiscal</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="location-outline" size={20} color="#999" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Dirección registrada en AFIP"
                      placeholderTextColor={COLORS.placeholder}
                      value={direccionFiscal}
                      onChangeText={setDireccionFiscal}
                      editable={!loading}
                    />
                  </View>
                </View>

                {/* IIBB */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Ingresos Brutos</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="document-outline" size={20} color="#999" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Número de inscripción"
                      placeholderTextColor={COLORS.placeholder}
                      value={iibb}
                      onChangeText={setIibb}
                      editable={!loading}
                    />
                  </View>
                </View>

                {/* Convenio Multilateral */}
                <View style={styles.inputGroup}>
                  <TouchableOpacity
                    style={styles.checkboxContainer}
                    onPress={() => setConvenioMultilateral(!convenioMultilateral)}
                    disabled={loading}
                  >
                    <View style={[styles.checkbox, convenioMultilateral && styles.checkboxChecked]}>
                      {convenioMultilateral && (
                        <Ionicons name="checkmark" size={18} color={COLORS.white} />
                      )}
                    </View>
                    <Text style={styles.checkboxLabel}>Inscripto en Convenio Multilateral</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* Images Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Imágenes</Text>

            {/* Logo */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Logo</Text>
              <TouchableOpacity
                style={styles.imagePickerButton}
                onPress={() => pickImage('logo')}
                disabled={loading}
              >
                {logo || currentLogoUrl ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image
                      source={{ uri: logo ? logo.uri : currentLogoUrl }}
                      style={styles.logoPreview}
                    />
                    <View style={styles.imageOverlay}>
                      <Ionicons name="camera" size={24} color={COLORS.white} />
                      <Text style={styles.imageOverlayText}>Cambiar logo</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons name="camera-outline" size={40} color={COLORS.gray} />
                    <Text style={styles.imagePlaceholderText}>Seleccionar logo</Text>
                    <Text style={styles.imageHintText}>Recomendado: 1:1 (cuadrado)</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Banner */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Banner</Text>
              <TouchableOpacity
                style={styles.imagePickerButton}
                onPress={() => pickImage('banner')}
                disabled={loading}
              >
                {banner || currentBannerUrl ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image
                      source={{ uri: banner ? banner.uri : currentBannerUrl }}
                      style={styles.bannerPreview}
                    />
                    <View style={styles.imageOverlay}>
                      <Ionicons name="camera" size={24} color={COLORS.white} />
                      <Text style={styles.imageOverlayText}>Cambiar banner</Text>
                    </View>
                  </View>
                ) : (
                  <View style={[styles.imagePlaceholder, styles.bannerPlaceholder]}>
                    <Ionicons name="image-outline" size={40} color={COLORS.gray} />
                    <Text style={styles.imagePlaceholderText}>Seleccionar banner</Text>
                    <Text style={styles.imageHintText}>Recomendado: 16:9</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Schedule Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Horarios de Atención</Text>
              <TouchableOpacity
                onPress={() => setShowScheduleEditor(!showScheduleEditor)}
                disabled={loading}
              >
                <Ionicons
                  name={showScheduleEditor ? 'chevron-up' : 'chevron-down'}
                  size={24}
                  color={COLORS.primary}
                />
              </TouchableOpacity>
            </View>

            {showScheduleEditor && (
              <View style={styles.scheduleEditor}>
                {DAYS_OF_WEEK.map((day) => {
                  const isClosed = isDayClosed(day.key);
                  const dayData = schedule[day.key];
                  const hasSplitShift = dayData?.splitShift;
                  return (
                    <View key={day.key} style={styles.scheduleRow}>
                      {/* Header del día: nombre + toggle cerrado */}
                      <View style={styles.scheduleMainRow}>
                        <Text style={[styles.scheduleDayLabel, isClosed && styles.scheduleDayLabelClosed]}>
                          {day.label}
                        </Text>
                        <TouchableOpacity
                          onPress={() => toggleDayClosed(day.key)}
                          style={[styles.closedToggle, isClosed && styles.closedToggleActive]}
                          disabled={loading}
                        >
                          <Ionicons
                            name={isClosed ? 'checkbox' : 'square-outline'}
                            size={18}
                            color={isClosed ? '#F44336' : '#ccc'}
                          />
                          <Text style={[styles.closedToggleText, isClosed && styles.closedToggleTextActive]}>Cerrado</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Horarios (solo si no está cerrado) */}
                      {!isClosed && dayData && (
                        <View style={styles.scheduleTimesColumn}>
                          {dayData.shifts.map((shift, shiftIndex) => (
                            <View key={shiftIndex}>
                              {hasSplitShift && (
                                <Text style={styles.shiftLabel}>
                                  {shiftIndex === 0 ? 'Turno mañana' : 'Turno tarde'}
                                </Text>
                              )}
                              <View style={styles.scheduleTimeRow}>
                                <TextInput
                                  style={styles.timeInput}
                                  placeholder="09:00"
                                  placeholderTextColor={COLORS.placeholder}
                                  value={shift.open || ''}
                                  onChangeText={(value) => updateDaySchedule(day.key, shiftIndex, 'open', value)}
                                  keyboardType="numbers-and-punctuation"
                                  editable={!loading}
                                />
                                <Text style={styles.timeSeparator}>a</Text>
                                <TextInput
                                  style={styles.timeInput}
                                  placeholder="18:00"
                                  placeholderTextColor={COLORS.placeholder}
                                  value={shift.close || ''}
                                  onChangeText={(value) => updateDaySchedule(day.key, shiftIndex, 'close', value)}
                                  keyboardType="numbers-and-punctuation"
                                  editable={!loading}
                                />
                              </View>
                            </View>
                          ))}

                          {/* Botón agregar/quitar turno */}
                          <TouchableOpacity
                            onPress={() => toggleSplitShift(day.key)}
                            style={styles.splitShiftBtn}
                            disabled={loading}
                          >
                            <Ionicons
                              name={hasSplitShift ? 'remove-circle-outline' : 'add-circle-outline'}
                              size={16}
                              color={hasSplitShift ? '#F44336' : COLORS.primary}
                            />
                            <Text style={[styles.splitShiftBtnText, hasSplitShift && styles.splitShiftBtnTextRemove]}>
                              {hasSplitShift ? 'Quitar turno tarde' : 'Agregar turno tarde'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.bottomPadding} />
        </ScrollView>

        {/* Submit Button */}
        <View style={[styles.buttonContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={24} color={COLORS.white} />
                <Text style={styles.submitButtonText}>
                  {isEditMode ? 'Guardar Cambios' : 'Crear Tienda'}
                </Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: COLORS.text,
    marginTop: 12,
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
    color: COLORS.white,
  },
  headerPlaceholder: {
    width: 40,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#888',
    marginBottom: 16,
    marginTop: -8,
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
  helperText: {
    fontSize: 12,
    color: '#888',
    marginTop: 6,
    marginLeft: 4,
    lineHeight: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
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
  textAreaContainer: {
    minHeight: 120,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  typeButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 2,
    borderColor: COLORS.primary,
    gap: 4,
  },
  typeButtonActive: {
    backgroundColor: COLORS.primary,
  },
  typeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  typeButtonTextActive: {
    color: COLORS.white,
  },
  typeButtonSubtext: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
  typeButtonSubtextActive: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  imagePickerButton: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.inputBackground,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
  },
  imagePreviewContainer: {
    position: 'relative',
  },
  logoPreview: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  bannerPreview: {
    width: '100%',
    height: 150,
    resizeMode: 'cover',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  imageOverlayText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
  imagePlaceholder: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 8,
  },
  bannerPlaceholder: {
    paddingVertical: 40,
  },
  imagePlaceholderText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray,
  },
  imageHintText: {
    fontSize: 12,
    color: COLORS.placeholder,
  },
  scheduleEditor: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  scheduleRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  scheduleMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scheduleDayLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  scheduleDayLabelClosed: {
    color: '#bbb',
    textDecorationLine: 'line-through',
  },
  closedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  closedToggleActive: {
    backgroundColor: '#FEF2F2',
  },
  closedToggleText: {
    fontSize: 12,
    color: '#aaa',
  },
  closedToggleTextActive: {
    color: '#F44336',
    fontWeight: '500',
  },
  scheduleTimesColumn: {
    marginTop: 10,
    gap: 8,
  },
  scheduleTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeInput: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 14,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    textAlign: 'center',
  },
  timeSeparator: {
    fontSize: 13,
    color: '#aaa',
  },
  shiftLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 4,
  },
  splitShiftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  splitShiftBtnText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '500',
  },
  splitShiftBtnTextRemove: {
    color: '#F44336',
  },
  bottomPadding: {
    height: 100,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.white,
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
  submitButton: {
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
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  // Estilos para datos fiscales
  sectionHeaderToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fiscalDataContainer: {
    marginTop: 8,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  // Estilos para posición IVA
  ivaContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ivaButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  ivaButtonActive: {
    backgroundColor: COLORS.primary,
  },
  ivaButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  ivaButtonTextActive: {
    color: COLORS.white,
  },
  // Estilos para checkbox
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
  },
  checkboxLabel: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  // Estilos para categorías de tienda
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryCard: {
    width: '31%',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E0E0E0',
    gap: 6,
  },
  categoryCardActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  categoryCardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
  categoryCardLabelActive: {
    color: COLORS.white,
  },
  // Estilos para vista previa de ubicación
  locationPreview: {
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  locationPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primary + '20',
  },
  locationPreviewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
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
});

export default ShopFormScreen;
