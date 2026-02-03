import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../types/navigation.types';

type NavigationProp = NativeStackNavigationProp<MainStackParamList>;

interface HomeHeaderProps {
  userType: 'client' | 'vendor';
  userName: string;
  userRole?: 'retailer' | 'wholesaler';
  userLocation?: {
    province?: string;
    city?: string;
  };
  cartItemCount?: number;
  onCartPress?: () => void;
  navigation: NavigationProp;
  isHomeScreen?: boolean; // Para diferenciar entre Home y Mi Tienda
}

const HomeHeader: React.FC<HomeHeaderProps> = ({
  userType,
  userName,
  userRole,
  userLocation,
  cartItemCount,
  onCartPress,
  navigation,
  isHomeScreen = false,
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 20) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const handleLocationPress = () => {
    if (!userLocation?.province || !userLocation?.city) {
      Alert.alert(
        'Configurar ubicación',
        'Por favor, configura tu ubicación para ver tiendas cercanas',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Configurar', onPress: () => navigation.navigate('Perfil', { screen: 'EditProfile' }) }
        ]
      );
    }
  };

  // Solo mostrar carrito para clientes y minoristas (NO para mayoristas)
  const showCart = userType === 'client' || (userType === 'vendor' && userRole === 'retailer');

  return (
    <View style={styles.header}>
      <View style={styles.headerPatternContainer}>
        <Image
          source={require('../../assets/images/fondoPatitas.png')}
          style={styles.headerPattern}
          tintColor="#1FB19C"
        />
      </View>
      <View style={styles.headerContent}>
        <View style={styles.headerTop}>
          {userType === 'client' ? (
            <TouchableOpacity
              style={styles.locationButton}
              onPress={handleLocationPress}
            >
              <Image
                source={require('../../assets/images/icon-ubicacion.png')}
                style={styles.locationIcon}
                resizeMode="contain"
              />
              <Text style={styles.locationText}>
                {userLocation?.province && userLocation?.city
                  ? `${userLocation.province}, ${userLocation.city}`
                  : 'Configurar ubicación'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.vendorBadge}>
              <Ionicons name="storefront" size={16} color="#fff" />
              <Text style={styles.vendorBadgeText}>
                {userRole === 'retailer' ? 'Minorista' : 'Mayorista'}
              </Text>
            </View>
          )}
          {showCart && onCartPress && (
            <TouchableOpacity
              style={styles.cartButton}
              onPress={onCartPress}
            >
              <Ionicons name="cart-outline" size={28} color="#fff" />
              {cartItemCount !== undefined && cartItemCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{`${cartItemCount}`}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.welcomeSection}>
          <View style={styles.welcomeRow}>
            <Image
              source={require('../../assets/images/patita.png')}
              style={styles.pawIcon}
              resizeMode="contain"
            />
            <Text style={styles.welcomeText}>
              {userType === 'client'
                ? `¡Bienvenido, ${userName}!`
                : `${getGreeting()}, ${userName}!`
              }
            </Text>
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {userType === 'client'
              ? 'Tu marketplace para todo lo que tu mascota necesita'
              : isHomeScreen && userRole === 'retailer'
                ? 'Encuentra mayoristas y abastece tu negocio'
                : isHomeScreen && userRole === 'wholesaler'
                  ? 'Conectá con minoristas y expandí tu distribución'
                  : 'Gestiona tu tienda y productos'
            }
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 50,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  headerPatternContainer: {
    position: 'absolute',
    top: 50,
    left: -200,
    right: 50,
    bottom: 20,
    opacity: 0.7,
  },
  headerPattern: {
    width: '110%',
    height: '100%',
    resizeMode: 'cover',
  },
  headerContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    position: 'relative',
    zIndex: 1,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  locationIcon: {
    width: 18,
    height: 18,
    tintColor: '#fff',
  },
  locationText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  vendorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  vendorBadgeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  cartButton: {
    position: 'relative',
    padding: 8,
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  welcomeSection: {
    marginBottom: 0,
  },
  welcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  pawIcon: {
    width: 32,
    height: 32,
    tintColor: '#fff',
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.95)',
    lineHeight: 20,
  },
});

export default HomeHeader;
