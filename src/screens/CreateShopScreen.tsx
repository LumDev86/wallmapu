import React, { useState } from 'react';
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
import { CreateShopRequest, ImageFile, Schedule, TaxType, DaySchedule } from '../types/product.types';
import { COLORS } from '../constants/colors';
import LocationPicker from '../components/LocationPicker';
import { useAuth } from '../context/AuthContext';

interface CreateShopScreenProps {
  navigation: MainStackNavigationProp<any>;
}

type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

// Tipos de comercio
type ShopCategory = 'petshop' | 'forrajeria' | 'veterinaria' | 'peluqueria' | 'servicios' | 'distribuidor';

// Configuración de categorías de tienda
const SHOP_CATEGORIES: { value: ShopCategory; label: string; icon: string; description: string }[] = [
  { value: 'petshop', label: 'Pet Shop / Almacén', icon: 'storefront', description: 'Venta minorista de productos para mascotas' },
  { value: 'forrajeria', label: 'Forrajería', icon: 'leaf', description: 'Alimentos y productos agrícolas' },
  { value: 'veterinaria', label: 'Veterinaria', icon: 'medkit', description: 'Servicios veterinarios y productos' },
  { value: 'peluqueria', label: 'Peluquería', icon: 'cut', description: 'Servicios de estética y cuidado para mascotas' },
  { value: 'servicios', label: 'Servicios', icon: 'build', description: 'Otros servicios para mascotas' },
  { value: 'distribuidor', label: 'Distribuidor', icon: 'cube', description: 'Distribución mayorista de productos' },
];

// Tipos de contribuyente
const TAX_TYPES: { value: TaxType; label: string }[] = [
  { value: 'responsable_inscripto', label: 'Responsable Inscripto' },
  { value: 'monotributista', label: 'Monotributista' },
  { value: 'exento', label: 'Exento' },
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

const CreateShopScreen: React.FC<CreateShopScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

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
  const [businessName, setBusinessName] = useState('');
  const [cuit, setCuit] = useState('');
  const [taxType, setTaxType] = useState<TaxType>('monotributista');
  const [fiscalAddress, setFiscalAddress] = useState('');

  // Datos bancarios
  const [bankAccount, setBankAccount] = useState('');
  const [bankAlias, setBankAlias] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');

  // Imágenes
  const [logo, setLogo] = useState<ImageFile | null>(null);
  const [banner, setBanner] = useState<ImageFile | null>(null);

  // Horarios
  const [schedule, setSchedule] = useState<{ [key in DayOfWeek]?: DaySchedule }>({
    monday: { open: '09:00', close: '18:00' },
    tuesday: { open: '09:00', close: '18:00' },
    wednesday: { open: '09:00', close: '18:00' },
    thursday: { open: '09:00', close: '18:00' },
    friday: { open: '09:00', close: '18:00' },
    saturday: { open: '09:00', close: '13:00' },
  });

  // UI state
  const [loading, setLoading] = useState(false);
  const [showScheduleEditor, setShowScheduleEditor] = useState(false);
  const [showFiscalData, setShowFiscalData] = useState(false);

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

    // Validar formato de código de distribuidor solo si se proporciona
    // (La validación contra el backend se hará cuando esté implementado)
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

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Error', 'Por favor ingresa un email válido');
      return false;
    }

    if (notificationEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notificationEmail)) {
      Alert.alert('Error', 'Por favor ingresa un email de notificaciones válido');
      return false;
    }

    // Validar CUIT si se proporcionó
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
  const updateDaySchedule = (day: DayOfWeek, field: 'open' | 'close', value: string) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
        closed: false,
      } as DaySchedule,
    }));
  };

  const toggleDayClosed = (day: DayOfWeek) => {
    setSchedule((prev) => {
      const newSchedule = { ...prev };
      if (newSchedule[day]?.closed) {
        // Reopen the day
        newSchedule[day] = { open: '09:00', close: '18:00', closed: false };
      } else {
        // Close the day
        delete newSchedule[day];
      }
      return newSchedule;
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
      // Build schedule without closed days
      const finalSchedule: Schedule = {};
      Object.entries(schedule).forEach(([day, hours]) => {
        if (hours && !hours.closed) {
          finalSchedule[day] = {
            open: hours.open,
            close: hours.close,
          };
        }
      });

      // Determinar el tipo basado en la categoría
      const finalType = shopCategory === 'distribuidor' ? 'wholesaler' : type;

      const shopData: CreateShopRequest = {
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
        // Datos fiscales
        businessName: businessName.trim() || undefined,
        cuit: cuit.replace(/-/g, '') || undefined,
        taxType: taxType || undefined,
        fiscalAddress: fiscalAddress.trim() || undefined,
        // Datos bancarios
        bankAccount: bankAccount.trim() || undefined,
        bankAlias: bankAlias.trim() || undefined,
        accountHolder: accountHolder.trim() || undefined,
        bankName: bankName.trim() || undefined,
        // Código distribuidor
        distributorCode: shopCategory === 'distribuidor' ? distributorCode.toUpperCase().trim() : undefined,
      };

      console.log('Creating shop with data:', {
        ...shopData,
        logo: logo ? 'present' : 'absent',
        banner: banner ? 'present' : 'absent',
      });

      // DEBUG: Log de coordenadas específicamente
      console.log('Coordinates being sent:');
      console.log('- Latitude:', shopData.latitude, '(type:', typeof shopData.latitude, ')');
      console.log('- Longitude:', shopData.longitude, '(type:', typeof shopData.longitude, ')');
      console.log('- Address:', shopData.address);
      console.log('- City:', shopData.city);
      console.log('- Province:', shopData.province);

      const newShop = await shopService.create(shopData);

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
    } catch (error: any) {
      console.error('Error creating shop:', error);
      console.error('Error response:', error?.response?.data);
      console.error('Error status:', error?.response?.status);

      let errorMessage = 'No se pudo crear la tienda. Por favor intenta nuevamente.';

      if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error?.response?.data?.errors) {
        // Si el backend devuelve un array de errores
        const errors = error.response.data.errors;
        if (Array.isArray(errors)) {
          errorMessage = errors.map((e: any) => e.message || e).join('\n');
        } else {
          errorMessage = JSON.stringify(errors);
        }
      }

      Alert.alert('Error al crear tienda', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Crear Tienda</Text>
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

                  // Extraer provincia y ciudad de la dirección
                  // El formato típico es: "Calle Número, Ciudad, Provincia, País"
                  const parts = location.address.split(',').map(p => p.trim()).filter(p => p);

                  console.log('Address parts:', parts);

                  let extractedCity = '';
                  let extractedProvince = '';
                  let streetAddress = '';

                  // Intentar extraer ciudad y provincia
                  // Normalmente: [Calle, Ciudad, Provincia, País]
                  if (parts.length >= 4) {
                    streetAddress = parts[0]; // Solo la calle
                    extractedCity = parts[1]; // Ciudad
                    extractedProvince = parts[2]; // Provincia
                  } else if (parts.length === 3) {
                    streetAddress = parts[0];
                    extractedCity = parts[1]; // Ciudad
                    extractedProvince = parts[2]; // Provincia
                  } else if (parts.length === 2) {
                    streetAddress = parts[0];
                    extractedCity = parts[0];
                    extractedProvince = parts[1];
                  } else if (parts.length === 1) {
                    streetAddress = parts[0];
                    extractedCity = parts[0];
                    extractedProvince = 'Entre Ríos'; // Valor por defecto
                  }

                  console.log('Extracted data:');
                  console.log('- Street:', streetAddress);
                  console.log('- City:', extractedCity);
                  console.log('- Province:', extractedProvince);

                  // Usar solo la calle como address (sin ciudad ni provincia)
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
                Busca tu tienda en el mapa para obtener la dirección exacta.
              </Text>
            </View>

            {/* Postal Code */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Código Postal <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.inputContainer}>
                <Ionicons name="mail-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Ej: 1804"
                  placeholderTextColor={COLORS.placeholder}
                  value={postalCode}
                  onChangeText={setPostalCode}
                  keyboardType="numeric"
                  maxLength={8}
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

            {/* WhatsApp - TEMPORALMENTE DESHABILITADO (backend no lo acepta)
            <View style={styles.inputGroup}>
              <Text style={styles.label}>WhatsApp</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="logo-whatsapp" size={20} color="#25D366" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="+5491112345678"
                  placeholderTextColor={COLORS.placeholder}
                  value={whatsapp}
                  onChangeText={setWhatsapp}
                  keyboardType="phone-pad"
                  editable={!loading}
                />
              </View>
              <Text style={styles.helperText}>
                Este número se mostrará a los clientes para contacto directo
              </Text>
            </View>
            */}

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

            {/* Notification Email - TEMPORALMENTE DESHABILITADO (backend no lo acepta)
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email para notificaciones</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="notifications-outline" size={20} color="#999" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="notificaciones@ejemplo.com"
                  placeholderTextColor={COLORS.placeholder}
                  value={notificationEmail}
                  onChangeText={setNotificationEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={!loading}
                />
              </View>
              <Text style={styles.helperText}>
                Recibirás información sobre tu suscripción, novedades y promociones
              </Text>
            </View>
            */}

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
                      value={businessName}
                      onChangeText={setBusinessName}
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
                  <Text style={styles.label}>Tipo de contribuyente</Text>
                  <View style={styles.ivaContainer}>
                    {TAX_TYPES.map((tax) => (
                      <TouchableOpacity
                        key={tax.value}
                        style={[
                          styles.ivaButton,
                          taxType === tax.value && styles.ivaButtonActive,
                        ]}
                        onPress={() => setTaxType(tax.value)}
                        disabled={loading}
                      >
                        <Text
                          style={[
                            styles.ivaButtonText,
                            taxType === tax.value && styles.ivaButtonTextActive,
                          ]}
                        >
                          {tax.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Dirección Fiscal */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Domicilio Fiscal</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="location-outline" size={20} color="#999" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Dirección registrada en AFIP"
                      placeholderTextColor={COLORS.placeholder}
                      value={fiscalAddress}
                      onChangeText={setFiscalAddress}
                      editable={!loading}
                    />
                  </View>
                </View>
              </View>
            )}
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
                {logo ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image source={{ uri: logo.uri }} style={styles.logoPreview} />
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
                {banner ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image source={{ uri: banner.uri }} style={styles.bannerPreview} />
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
                  return (
                    <View key={day.key} style={styles.scheduleRow}>
                      <View style={styles.scheduleRowHeader}>
                        <Text style={styles.scheduleDayLabel}>{day.label}</Text>
                        <TouchableOpacity
                          onPress={() => toggleDayClosed(day.key)}
                          style={styles.closedToggle}
                          disabled={loading}
                        >
                          <Ionicons
                            name={isClosed ? 'checkbox-outline' : 'square-outline'}
                            size={20}
                            color={COLORS.primary}
                          />
                          <Text style={styles.closedToggleText}>Cerrado</Text>
                        </TouchableOpacity>
                      </View>

                      {!isClosed && (
                        <View style={styles.scheduleTimeInputs}>
                          <View style={styles.timeInputContainer}>
                            <Text style={styles.timeLabel}>Apertura</Text>
                            <TextInput
                              style={styles.timeInput}
                              placeholder="09:00"
                              placeholderTextColor={COLORS.placeholder}
                              value={schedule[day.key]?.open || ''}
                              onChangeText={(value) => updateDaySchedule(day.key, 'open', value)}
                              keyboardType="numbers-and-punctuation"
                              editable={!loading}
                            />
                          </View>

                          <Text style={styles.timeSeparator}>-</Text>

                          <View style={styles.timeInputContainer}>
                            <Text style={styles.timeLabel}>Cierre</Text>
                            <TextInput
                              style={styles.timeInput}
                              placeholder="18:00"
                              placeholderTextColor={COLORS.placeholder}
                              value={schedule[day.key]?.close || ''}
                              onChangeText={(value) => updateDaySchedule(day.key, 'close', value)}
                              keyboardType="numbers-and-punctuation"
                              editable={!loading}
                            />
                          </View>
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
                <Text style={styles.submitButtonText}>Crear Tienda</Text>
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
    padding: 16,
    gap: 16,
  },
  scheduleRow: {
    gap: 12,
  },
  scheduleRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scheduleDayLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  closedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  closedToggleText: {
    fontSize: 14,
    color: COLORS.text,
  },
  scheduleTimeInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timeInputContainer: {
    flex: 1,
    gap: 6,
  },
  timeLabel: {
    fontSize: 12,
    color: COLORS.gray,
  },
  timeInput: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  timeSeparator: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.gray,
    marginTop: 20,
  },
  bottomPadding: {
    height: 20,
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
  // Estilos para categorías de tienda
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryCard: {
    width: '47%',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    gap: 8,
  },
  categoryCardActive: {
    backgroundColor: COLORS.primary,
  },
  categoryCardLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
    textAlign: 'center',
  },
  categoryCardLabelActive: {
    color: COLORS.white,
  },
  categoryCardDescription: {
    fontSize: 11,
    color: '#888',
    textAlign: 'center',
    lineHeight: 14,
  },
  categoryCardDescriptionActive: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  // Estilos para texto de ayuda
  helperText: {
    fontSize: 12,
    color: '#888',
    marginTop: 6,
    marginLeft: 4,
    lineHeight: 16,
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
  sectionSubtitle: {
    fontSize: 13,
    color: '#888',
    marginBottom: 16,
  },
  fiscalDataContainer: {
    marginTop: 8,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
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
});

export default CreateShopScreen;
