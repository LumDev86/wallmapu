import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  ImageBackground,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../types/navigation.types';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { COLORS } from '../constants/colors';
import { NearbyShopCard } from '../components/NearbyShopCard';
import { shopService, subscriptionService, productService, bannerService } from '../services/api';
import { Shop, Product } from '../types/product.types';
import { Banner } from '../types/banner.types';
import { Subscription } from '../types/subscription.types';
import ImageWithFallback from '../components/ImageWithFallback';
import { moderateScale as ms, scale as s, verticalScale as vs, getStatusBarHeight } from '../utils/responsive';
import { addDistanceAndSort } from '../utils/geolocation';
import { Dimensions } from 'react-native';
import * as Location from 'expo-location';

// Importación condicional de react-native-maps
let MapView: any = null;
let Marker: any = null;
let Callout: any = null;
let PROVIDER_GOOGLE: any = null;

try {
  const maps = require('react-native-maps');
  MapView = maps.default;
  Marker = maps.Marker;
  Callout = maps.Callout;
  PROVIDER_GOOGLE = maps.PROVIDER_GOOGLE;
} catch (e) {
  // react-native-maps no está disponible (Expo Go)
  console.log('react-native-maps no disponible en HomeScreen');
}

type NavigationProp = NativeStackNavigationProp<MainStackParamList>;

// Estilo personalizado del mapa para ocultar todos los elementos de Google Maps
const cleanMapStyle = [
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

const HomeScreen = () => {
  const { user } = useAuth();
  const { getTotalItems } = useCart();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();

  // Estados para cliente
  const [nearbyShops, setNearbyShops] = useState<Shop[]>([]);
  const [featuredShops, setFeaturedShops] = useState<Shop[]>([]);
  const [totalShops, setTotalShops] = useState(0);
  const [totalShopsInRadius, setTotalShopsInRadius] = useState(0);

  // Estados para vendedor (retailer/wholesaler)
  const [myShop, setMyShop] = useState<Shop | null>(null);
  const [mySubscription, setMySubscription] = useState<Subscription | null>(null);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [hasShop, setHasShop] = useState<boolean | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Estados para el carrusel de banners
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [dynamicBanners, setDynamicBanners] = useState<Banner[]>([]);
  const bannerScrollRef = React.useRef<ScrollView>(null);

  // Estado para la ubicación del dispositivo
  const [deviceLocation, setDeviceLocation] = useState<Location.LocationObject | null>(null);
  const mapRef = React.useRef<any>(null);

  const isVendor = user?.role === 'retailer' || user?.role === 'wholesaler';

  // Banner por defecto cuando no hay banners dinámicos
  const defaultBanner = {
    id: 'default',
    title: 'Accede a miles de',
    highlightText: 'productos',
    subtitle: 'para tu peludito amigo.',
    image: require('../../assets/images/mascotas.png'),
  };

  const BANNER_WIDTH = Dimensions.get('window').width - 40; // 20px padding on each side

  // Determinar qué banners mostrar (dinámicos o default)
  const displayBanners = dynamicBanners.length > 0 ? dynamicBanners : [defaultBanner];

  // Auto-play del carrusel de banners
  useEffect(() => {
    if (!isVendor && displayBanners.length > 1) {
      const interval = setInterval(() => {
        setCurrentBannerIndex((prevIndex) => {
          const nextIndex = (prevIndex + 1) % displayBanners.length;
          bannerScrollRef.current?.scrollTo({
            x: nextIndex * BANNER_WIDTH,
            animated: true,
          });
          return nextIndex;
        });
      }, 4000); // Cambiar banner cada 4 segundos

      return () => clearInterval(interval);
    }
  }, [isVendor, displayBanners.length]);

  // Solicitar permisos y obtener ubicación del dispositivo
  useEffect(() => {
    const getDeviceLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({});
          setDeviceLocation(location);
          console.log('📍 Ubicación del dispositivo obtenida:', location.coords);
        } else {
          console.log('⚠️ Permiso de ubicación denegado');
        }
      } catch (error) {
        console.error('❌ Error obteniendo ubicación:', error);
      }
    };

    getDeviceLocation();
  }, []);

  // Centrar el mapa en la ubicación del usuario cuando se obtiene (solo para clientes)
  useEffect(() => {
    if (!isVendor && deviceLocation && mapRef.current && MapView) {
      // Pequeño delay para asegurar que el mapa esté completamente montado
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.animateToRegion({
            latitude: deviceLocation.coords.latitude,
            longitude: deviceLocation.coords.longitude,
            latitudeDelta: 0.05, // Radio más cercano (~5km)
            longitudeDelta: 0.05,
          }, 1000);
        }
      }, 500); // Aumentar delay para asegurar que el mapa esté montado
    }
  }, [deviceLocation, isVendor]);

  useEffect(() => {
    if (isVendor) {
      fetchVendorData();
    } else {
      fetchClientData();
    }
  }, [user?.role]);

  // Refrescar productos del vendedor cuando vuelve a la pantalla (después de editar/eliminar)
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 HomeScreen - useFocusEffect ejecutado');
      console.log('👤 Es vendedor:', isVendor);
      console.log('🏪 MyShop ID:', myShop?.id);

      // Solo refrescar productos si es vendedor y ya tiene tienda cargada
      if (isVendor && myShop?.id) {
        console.log('📦 Refrescando productos del vendedor...');
        const refreshProducts = async () => {
          try {
            const shopId = myShop.id;
            const productsRes = await productService.getByShop(shopId, { page: 1, limit: 5 });
            console.log('✅ Productos refrescados:', productsRes.data.length);
            console.log('📦 IDs de productos refrescados:', productsRes.data.map((p: any) => p.id));
            setMyProducts(productsRes.data);
            setTotalProducts(productsRes.pagination?.total || productsRes.data.length);

            // IMPORTANTE: Actualizar también myShop.products para mantener sincronización
            setMyShop(prev => prev ? { ...prev, products: productsRes.data } : prev);
          } catch (e) {
            console.error('❌ Error refreshing products:', e);
          }
        };
        refreshProducts();
      }
    }, [isVendor, myShop?.id])
  );

  // Fetch data para clientes
  const fetchClientData = async () => {
    try {
      setLoading(true);

      // Configuración de radio de búsqueda
      const SEARCH_RADIUS_KM = 20; // Radio de búsqueda: 20km

      // Cargar banners activos
      try {
        const activeBanners = await bannerService.getActiveBanners();
        setDynamicBanners(activeBanners);
        console.log('🎨 Banners activos cargados:', activeBanners.length);
      } catch (bannerError) {
        console.log('⚠️ No se pudieron cargar banners:', bannerError);
        setDynamicBanners([]);
      }

      // Obtener tiendas SIN filtro de coordenadas (el backend solo devuelve todas las tiendas)
      const [nearbyRes, featuredRes] = await Promise.all([
        shopService.getAll({
          page: 1,
          limit: 100, // Aumentar límite para obtener más tiendas y filtrar localmente
          status: 'active',
        }),
        shopService.getAll({
          page: 1,
          limit: 100,
          status: 'active',
        }),
      ]);

      // Convertir coordenadas del usuario a números
      const userLat = user?.latitude ? (typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude) : null;
      const userLng = user?.longitude ? (typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude) : null;

      console.log('📍 Calculating distances for shops:', {
        userLat,
        userLng,
        totalShops: nearbyRes.data.length,
        searchRadius: `${SEARCH_RADIUS_KM}km`,
      });

      // Calcular distancias, filtrar por radio y ordenar en el frontend
      const shopsWithDistance = addDistanceAndSort(nearbyRes.data, userLat, userLng, SEARCH_RADIUS_KM);
      const featuredShopsWithDistance = addDistanceAndSort(featuredRes.data, userLat, userLng, SEARCH_RADIUS_KM);

      console.log('📊 Shops filtered by radius:', {
        totalInDB: nearbyRes.data.length,
        withinRadius: shopsWithDistance.length,
        radius: `${SEARCH_RADIUS_KM}km`,
      });

      // Guardar estadísticas
      setTotalShops(nearbyRes.pagination?.total || nearbyRes.data.length); // Total en la BD
      setTotalShopsInRadius(shopsWithDistance.length); // Total dentro del radio

      // Tomar solo las primeras para mostrar
      setNearbyShops(shopsWithDistance.slice(0, 10));
      setFeaturedShops(featuredShopsWithDistance.slice(0, 5));

      console.log('✅ Shops loaded and sorted by distance', {
        showing: {
          nearby: Math.min(10, shopsWithDistance.length),
          featured: Math.min(5, featuredShopsWithDistance.length),
        }
      });
    } catch (error: any) {
      console.error('❌ Error fetching client data:', error);
      console.error('Error details:', {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch data para vendedores
  const fetchVendorData = async () => {
    try {
      setLoading(true);

      // Intentar obtener la tienda del usuario
      try {
        const shopData = await shopService.getMyShop();
        setMyShop(shopData);
        setHasShop(true);

        // Obtener productos de la tienda
        try {
          const productsRes = await productService.getByShop(shopData.id, { page: 1, limit: 5 });
          setMyProducts(productsRes.data);
          setTotalProducts(productsRes.pagination?.total || productsRes.data.length);
        } catch (e) {
          console.log('No products yet');
          setTotalProducts(0);
        }

        // Obtener suscripción
        try {
          const subData = await subscriptionService.getByShop(shopData.id);
          setMySubscription(subData);
        } catch (e: any) {
          // Backend puede devolver 404 o 500 cuando no hay suscripción
          const status = e.response?.status;
          if (status !== 404 && status !== 500) {
            console.log('Error fetching subscription:', e);
          }
          // Silenciar errores 404 y 500 (no hay suscripción)
          setMySubscription(null);
        }
      } catch (error: any) {
        const status = error.response?.status;
        if (status === 404) {
          // Solo 404 significa "no hay tienda"
          setHasShop(false);
        } else {
          // Otros errores (incluido 500) son problemas del backend
          // NO asumir que no hay tienda
          console.error('Error fetching shop:', error);
          console.error('⚠️ Error del backend al cargar tienda - la tienda podría existir pero el servidor falló');
        }
      }
    } catch (error) {
      console.error('Error fetching vendor data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchData = async () => {
    if (isVendor) {
      await fetchVendorData();
    } else {
      await fetchClientData();
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 20) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const handleBannerScroll = (event: any) => {
    const scrollPosition = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollPosition / BANNER_WIDTH);
    setCurrentBannerIndex(index);
  };

  const handleBannerPress = (banner: any) => {
    // Si es un banner dinámico con linkUrl, navegar a la tienda
    if (banner.linkUrl) {
      // Si el linkUrl contiene un shopId, navegar a ShopDetail
      const shopIdMatch = banner.linkUrl.match(/shop\/([a-zA-Z0-9-]+)/);
      if (shopIdMatch) {
        navigation.navigate('ShopDetail', { shopId: shopIdMatch[1] });
      }
    } else if (banner.shopId) {
      // Si tiene shopId, navegar directamente a la tienda
      navigation.navigate('ShopDetail', { shopId: banner.shopId });
    }
  };

  const navigateToMap = () => {
    // Navigate to Map tab using nested navigation
    navigation.navigate('HomeTabs', { screen: 'Mapa' } as any);
  };

  const getShopStatusInfo = () => {
    if (!myShop) return null;

    const statusMap: Record<string, { label: string; color: string; icon: string }> = {
      'active': { label: 'Activa', color: '#4CAF50', icon: 'checkmark-circle' },
      'pending_payment': { label: 'Pendiente de pago', color: '#FF9800', icon: 'time' },
      'expired': { label: 'Suscripción expirada', color: '#F44336', icon: 'alert-circle' },
      'suspended': { label: 'Suspendida', color: '#F44336', icon: 'ban' },
    };

    return statusMap[myShop.status] || statusMap['pending_payment'];
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // ============ DASHBOARD PARA VENDEDORES ============
  if (isVendor) {
    return (
      <View style={styles.wrapper}>
        <ScrollView
          style={styles.container}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        >
          {/* Header Vendedor */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <View style={styles.vendorBadge}>
                <Ionicons name="storefront" size={16} color="#fff" />
                <Text style={styles.vendorBadgeText}>
                  {user?.role === 'retailer' ? 'Minorista' : 'Mayorista'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.cartButton}
                onPress={() => navigation.navigate('Cart')}
              >
                <Ionicons name="notifications-outline" size={26} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={styles.welcomeSection}>
              <Text style={styles.greetingText}>{getGreeting()},</Text>
              <Text style={styles.welcomeText}>{user?.name?.split(' ')[0] || 'Usuario'}!</Text>
            </View>
          </View>

          {/* Si no tiene tienda */}
          {hasShop === false && (
            <View style={styles.noShopCard}>
              <View style={styles.noShopIcon}>
                <Ionicons name="storefront-outline" size={48} color={COLORS.primary} />
              </View>
              <Text style={styles.noShopTitle}>Crea tu tienda</Text>
              <Text style={styles.noShopText}>
                Configura tu tienda para empezar a vender y aparecer en el mapa
              </Text>
              <TouchableOpacity
                style={styles.createShopBtn}
                onPress={() => navigation.navigate('CreateShop')}
              >
                <Ionicons name="add-circle" size={22} color="#fff" />
                <Text style={styles.createShopBtnText}>Crear mi tienda</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Si tiene tienda */}
          {hasShop === true && myShop && (
            <>
              {/* Card de estado de la tienda */}
              <View style={styles.shopStatusCard}>
                <View style={styles.shopStatusHeader}>
                  <View style={styles.shopLogoContainer}>
                    {myShop.logo ? (
                      <Image source={{ uri: myShop.logo }} style={styles.shopLogo} />
                    ) : (
                      <View style={styles.shopLogoPlaceholder}>
                        <Ionicons name="storefront" size={28} color={COLORS.primary} />
                      </View>
                    )}
                  </View>
                  <View style={styles.shopInfoContainer}>
                    <Text style={styles.shopName} numberOfLines={1}>{myShop.name}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getShopStatusInfo()?.color + '20' }]}>
                      <Ionicons
                        name={getShopStatusInfo()?.icon as any}
                        size={14}
                        color={getShopStatusInfo()?.color}
                      />
                      <Text style={[styles.statusBadgeText, { color: getShopStatusInfo()?.color }]}>
                        {getShopStatusInfo()?.label}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.editShopBtn}
                    onPress={() => navigation.navigate('ProductList', {
                      shopId: myShop.id,
                      title: 'Mis Productos',
                      shopName: myShop.name,
                    })}
                  >
                    <Ionicons name="chevron-forward" size={24} color={COLORS.gray} />
                  </TouchableOpacity>
                </View>

                {/* Alerta si necesita suscripción */}
                {myShop.status !== 'active' && (
                  <TouchableOpacity
                    style={styles.subscriptionAlert}
                    onPress={() => navigation.navigate('Subscription')}
                  >
                    <Ionicons name="warning" size={20} color="#FF9800" />
                    <Text style={styles.subscriptionAlertText}>
                      {myShop.status === 'pending_payment'
                        ? 'Suscríbete para aparecer en el mapa'
                        : 'Renueva tu suscripción para seguir visible'}
                    </Text>
                    <Ionicons name="chevron-forward" size={20} color="#FF9800" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Estadísticas rápidas */}
              <View style={styles.vendorStatsSection}>
                <Text style={styles.sectionTitle}>Resumen</Text>
                <View style={styles.statsRow}>
                  <View style={styles.statCard}>
                    <Ionicons name="cube-outline" size={28} color={COLORS.primary} />
                    <Text style={styles.statNumber}>{`${totalProducts}`}</Text>
                    <Text style={styles.statLabel}>Productos</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Ionicons name="eye-outline" size={28} color={COLORS.primary} />
                    <Text style={styles.statNumber}>{'0'}</Text>
                    <Text style={styles.statLabel}>Visitas</Text>
                  </View>
                  <View style={styles.statCard}>
                    <Ionicons name="star-outline" size={28} color={COLORS.primary} />
                    <Text style={styles.statNumber}>{'5.0'}</Text>
                    <Text style={styles.statLabel}>Rating</Text>
                  </View>
                </View>
              </View>

              {/* Acciones rápidas */}
              <View style={styles.quickActionsSection}>
                <Text style={styles.sectionTitle}>Acciones rápidas</Text>
                <View style={styles.quickActionsGrid}>
                  <TouchableOpacity
                    style={styles.quickActionCard}
                    onPress={() => navigation.navigate('CreateProduct', { shopId: myShop.id })}
                  >
                    <View style={[styles.quickActionIcon, { backgroundColor: '#E3F2FD' }]}>
                      <Ionicons name="add-circle" size={28} color="#2196F3" />
                    </View>
                    <Text style={styles.quickActionText}>Agregar Producto</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.quickActionCard}
                    onPress={() => navigation.navigate('ProductList', {
                      shopId: myShop.id,
                      title: 'Mis Productos',
                      shopName: myShop.name,
                    })}
                  >
                    <View style={[styles.quickActionIcon, { backgroundColor: '#E8F5E9' }]}>
                      <Ionicons name="storefront" size={28} color="#4CAF50" />
                    </View>
                    <Text style={styles.quickActionText}>Mis Productos</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.quickActionCard}
                    onPress={() => navigation.navigate('Subscription')}
                  >
                    <View style={[styles.quickActionIcon, { backgroundColor: '#FFF3E0' }]}>
                      <Ionicons name="card" size={28} color="#FF9800" />
                    </View>
                    <Text style={styles.quickActionText}>Suscripción</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.quickActionCard}
                    onPress={() => navigation.navigate('ShopDetail', { shopId: myShop.id })}
                  >
                    <View style={[styles.quickActionIcon, { backgroundColor: '#F3E5F5' }]}>
                      <Ionicons name="eye" size={28} color="#9C27B0" />
                    </View>
                    <Text style={styles.quickActionText}>Ver como cliente</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Mis productos recientes */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Mis productos</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('ProductList', {
                    shopId: myShop.id,
                    title: 'Mis Productos',
                    shopName: myShop.name,
                  })}>
                    <Text style={styles.seeAllText}>Ver todos</Text>
                  </TouchableOpacity>
                </View>

                {myProducts.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.productsScrollContent}
                  >
                    {myProducts.map((product) => (
                      <TouchableOpacity
                        key={product.id}
                        style={styles.productCard}
                        onPress={() => navigation.navigate('EditProduct', { productId: product.id })}
                      >
                        <ImageWithFallback
                          uri={product.images[0]}
                          style={styles.productImage}
                        />
                        <View style={styles.productInfo}>
                          <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                          <Text style={styles.productPrice}>
                            {`$${parseFloat(product.priceRetail).toLocaleString('es-AR')}`}
                          </Text>
                          <View style={styles.productStock}>
                            <Ionicons
                              name={product.stock > 0 ? 'checkmark-circle' : 'close-circle'}
                              size={14}
                              color={product.stock > 0 ? '#4CAF50' : '#F44336'}
                            />
                            <Text style={[
                              styles.productStockText,
                              { color: product.stock > 0 ? '#4CAF50' : '#F44336' }
                            ]}>
                              {`${product.stock > 0 ? `Stock: ${product.stock}` : 'Sin stock'}`}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    ))}

                    {/* Botón agregar producto */}
                    <TouchableOpacity
                      style={styles.addProductCard}
                      onPress={() => navigation.navigate('CreateProduct', { shopId: myShop.id })}
                    >
                      <Ionicons name="add-circle-outline" size={40} color={COLORS.primary} />
                      <Text style={styles.addProductText}>Agregar producto</Text>
                    </TouchableOpacity>
                  </ScrollView>
                ) : (
                  <View style={styles.noProductsCard}>
                    <Ionicons name="cube-outline" size={48} color={COLORS.gray} />
                    <Text style={styles.noProductsText}>Aún no tienes productos</Text>
                    <TouchableOpacity
                      style={styles.addFirstProductBtn}
                      onPress={() => navigation.navigate('CreateProduct', { shopId: myShop.id })}
                    >
                      <Ionicons name="add" size={20} color="#fff" />
                      <Text style={styles.addFirstProductBtnText}>Agregar primer producto</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Info de suscripción */}
              {mySubscription && mySubscription.status === 'active' && (
                <View style={styles.subscriptionInfoCard}>
                  <View style={styles.subscriptionInfoHeader}>
                    <Ionicons name="shield-checkmark" size={24} color="#4CAF50" />
                    <Text style={styles.subscriptionInfoTitle}>Suscripción activa</Text>
                  </View>
                  <Text style={styles.subscriptionInfoText}>
                    Tu tienda es visible en el mapa hasta el{' '}
                    {new Date(mySubscription.endDate).toLocaleDateString('es-AR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </Text>
                </View>
              )}
            </>
          )}

          <View style={styles.bottomPadding} />
        </ScrollView>
      </View>
    );
  }

  // ============ HOME PARA CLIENTES ============
  return (
    <View style={styles.wrapper}>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Header */}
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
              <TouchableOpacity
                style={styles.locationButton}
                onPress={() => {
                  if (!user?.province || !user?.city) {
                    Alert.alert(
                      'Configurar ubicación',
                      'Por favor, configura tu ubicación para ver tiendas cercanas',
                      [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Configurar', onPress: () => navigation.navigate('EditProfile') }
                      ]
                    );
                  }
                }}
              >
                <Image
                  source={require('../../assets/images/icon-ubicacion.png')}
                  style={styles.locationIcon}
                  resizeMode="contain"
                />
                <Text style={styles.locationText}>
                  {user?.province && user?.city
                    ? `${user.province}, ${user.city}`
                    : 'Configurar ubicación'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cartButton}
                onPress={() => navigation.navigate('Cart')}
              >
                <Ionicons name="cart-outline" size={28} color="#fff" />
                {getTotalItems() > 0 && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{`${getTotalItems()}`}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.welcomeSection}>
              <View style={styles.welcomeRow}>
                <Image
                  source={require('../../assets/images/patita.png')}
                  style={styles.pawIcon}
                  resizeMode="contain"
                />
                <Text style={styles.welcomeText}>
                  ¡Bienvenido, {user?.name?.split(' ')[0] || 'Usuario'}!
                </Text>
              </View>
              <Text style={styles.subtitle}>
                Tu marketplace de confianza para todo lo que tu mascota necesita
              </Text>
            </View>
          </View>
        </View>

        {/* Banner promocional con carrusel */}
        <View style={styles.bannerSection}>
          <ScrollView
            ref={bannerScrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleBannerScroll}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={BANNER_WIDTH}
            snapToAlignment="center"
            contentContainerStyle={styles.bannerScrollContent}
          >
            {displayBanners.map((banner: any) => (
              <TouchableOpacity
                key={banner.id}
                activeOpacity={banner.shopId || banner.linkUrl ? 0.8 : 1}
                onPress={() => handleBannerPress(banner)}
              >
                {/* Banner dinámico (con imagen del admin) */}
                {banner.imageUrl ? (
                  <View style={styles.banner}>
                    <ImageBackground
                      source={{ uri: banner.imageUrl }}
                      style={styles.dynamicBannerImage}
                      imageStyle={{ borderRadius: 16 }}
                    >
                      <LinearGradient
                        colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.3)']}
                        style={styles.dynamicBannerOverlay}
                      >
                        <View style={styles.dynamicBannerContent}>
                          <Text style={styles.dynamicBannerTitle} numberOfLines={2}>
                            {banner.title}
                          </Text>
                          {banner.description && (
                            <Text style={styles.dynamicBannerSubtitle} numberOfLines={2}>
                              {banner.description}
                            </Text>
                          )}
                          {banner.shop?.name && (
                            <View style={styles.dynamicBannerShop}>
                              <Ionicons name="storefront" size={12} color="#fff" />
                              <Text style={styles.dynamicBannerShopName}>
                                {banner.shop.name}
                              </Text>
                            </View>
                          )}
                        </View>
                      </LinearGradient>
                    </ImageBackground>
                  </View>
                ) : (
                  /* Banner por defecto (estático) */
                  <LinearGradient
                    colors={[COLORS.primary, '#FFFFFF']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.banner}
                  >
                    <View style={styles.bannerTextContent}>
                      <Text style={styles.bannerTitle}>
                        {banner.title}
                      </Text>
                      <Text style={styles.bannerProductsText}>
                        {banner.highlightText}
                      </Text>
                      <Text style={styles.bannerSubtitle}>
                        {banner.subtitle}
                      </Text>
                    </View>
                    <Image
                      source={banner.image}
                      style={styles.bannerImage}
                      resizeMode="contain"
                    />
                  </LinearGradient>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Pagination Dots */}
          {displayBanners.length > 1 && (
            <View style={styles.bannerPagination}>
              {displayBanners.map((_: any, index: number) => (
                <View
                  key={index}
                  style={[
                    styles.bannerDot,
                    index === currentBannerIndex && styles.bannerDotActive,
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        {/* Mapa interactivo */}
        <View style={styles.mapSection}>
          <View style={styles.mapPreview}>
            {MapView ? (
              <MapView
                ref={mapRef}
                provider={PROVIDER_GOOGLE}
                style={styles.miniMap}
                initialRegion={{
                  latitude: deviceLocation?.coords.latitude || (typeof user?.latitude === 'string' ? parseFloat(user.latitude) : (user?.latitude || -32.4827)),
                  longitude: deviceLocation?.coords.longitude || (typeof user?.longitude === 'string' ? parseFloat(user.longitude) : (user?.longitude || -58.2363)),
                  latitudeDelta: 0.05, // Radio más cercano (~5km)
                  longitudeDelta: 0.05,
                }}
                scrollEnabled={true}
                zoomEnabled={true}
                rotateEnabled={true}
                pitchEnabled={true}
                // Ocultar todos los elementos de Google Maps
                showsPointsOfInterest={false}
                showsBuildings={false}
                showsTraffic={false}
                showsIndoors={false}
                showsMyLocationButton={false}
                showsCompass={false}
                toolbarEnabled={false}
                mapType="standard"
                customMapStyle={cleanMapStyle}
              >
                {/* Marcador de ubicación del usuario */}
                {(deviceLocation || (user?.latitude && user?.longitude)) && (
                  <Marker
                    coordinate={{
                      latitude: deviceLocation?.coords.latitude || (typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude),
                      longitude: deviceLocation?.coords.longitude || (typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude),
                    }}
                    title="Tu ubicación"
                    pinColor="#4285F4"
                  />
                )}

                {/* Marcadores de tiendas cercanas con callouts */}
                {nearbyShops.map((shop) => {
                  if (!shop.latitude || !shop.longitude) {
                    console.warn('⚠️ Shop without coordinates:', shop.name);
                    return null;
                  }

                  const shopLat = typeof shop.latitude === 'string' ? parseFloat(shop.latitude) : shop.latitude;
                  const shopLng = typeof shop.longitude === 'string' ? parseFloat(shop.longitude) : shop.longitude;

                  if (isNaN(shopLat) || isNaN(shopLng)) {
                    console.warn('⚠️ Invalid coordinates for shop:', shop.name, { lat: shop.latitude, lng: shop.longitude });
                    return null;
                  }

                  console.log('📍 Rendering marker for:', shop.name, { lat: shopLat, lng: shopLng });

                  return (
                    <Marker
                      key={shop.id}
                      coordinate={{
                        latitude: shopLat,
                        longitude: shopLng,
                      }}
                      pinColor={COLORS.primary}
                      onPress={() => navigation.navigate('ShopDetail', { shopId: shop.id })}
                    >
                      {Callout && (
                        <Callout tooltip>
                          <TouchableOpacity
                            style={styles.calloutContainer}
                            onPress={() => navigation.navigate('ShopDetail', { shopId: shop.id })}
                            activeOpacity={0.8}
                          >
                            {/* Header con logo y nombre */}
                            <View style={styles.calloutHeader}>
                              {shop.logo ? (
                                <ImageWithFallback
                                  uri={shop.logo}
                                  style={styles.calloutLogo}
                                />
                              ) : (
                                <View style={styles.calloutLogoPlaceholder}>
                                  <Ionicons name="storefront" size={24} color={COLORS.primary} />
                                </View>
                              )}
                              <View style={styles.calloutInfo}>
                                <Text style={styles.calloutTitle} numberOfLines={1}>
                                  {shop.name || 'Tienda'}
                                </Text>
                                {shop.type && (
                                  <Text style={styles.calloutType}>
                                    {shop.type === 'retailer' ? 'Minorista' : 'Mayorista'}
                                  </Text>
                                )}
                              </View>
                            </View>

                            {/* Detalles de la tienda */}
                            <View style={styles.calloutDetails}>
                              {typeof shop.distance === 'number' && !isNaN(shop.distance) && (
                                <View style={styles.calloutDetailRow}>
                                  <Ionicons name="location" size={14} color={COLORS.primary} />
                                  <Text style={styles.calloutDistance}>
                                    {`${shop.distance.toFixed(1)} km`}
                                  </Text>
                                </View>
                              )}
                              {typeof shop.productCount === 'number' && (
                                <View style={styles.calloutDetailRow}>
                                  <Ionicons name="cube" size={14} color={COLORS.primary} />
                                  <Text style={styles.calloutProducts}>
                                    {`${shop.productCount} productos`}
                                  </Text>
                                </View>
                              )}
                              {shop.phone && (
                                <View style={styles.calloutDetailRow}>
                                  <Ionicons name="call" size={14} color={COLORS.primary} />
                                  <Text style={styles.calloutPhone} numberOfLines={1}>
                                    {shop.phone}
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* Botón de acción */}
                            <View style={styles.calloutButton}>
                              <Text style={styles.calloutButtonText}>Ver tienda</Text>
                              <Ionicons name="chevron-forward" size={14} color="#fff" />
                            </View>
                          </TouchableOpacity>
                        </Callout>
                      )}
                    </Marker>
                  );
                })}
              </MapView>
            ) : (
              /* Placeholder para Expo Go */
              <View style={styles.mapPlaceholder}>
                <Ionicons name="map-outline" size={48} color={COLORS.primary} />
                <Text style={styles.mapPlaceholderText}>
                  Mapa disponible en build nativo
                </Text>
              </View>
            )}
          </View>

          <View style={styles.mapHeader}>
            <View style={styles.mapHeaderContent}>
              <Ionicons name="map" size={20} color={COLORS.primary} />
              <Text style={styles.mapHeaderTitle}>Explora las tiendas</Text>
            </View>
            <TouchableOpacity
              style={styles.fullMapButton}
              onPress={navigateToMap}
            >
              <Ionicons name="expand" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsSection}>
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Ionicons name="storefront-outline" size={28} color={COLORS.primary} />
              <Text style={styles.statNumber}>{`${totalShops}`}</Text>
              <Text style={styles.statLabel}>Tiendas</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="location-outline" size={28} color={COLORS.primary} />
              <Text style={styles.statNumber}>{`${totalShopsInRadius}`}</Text>
              <Text style={styles.statLabel}>A 20km</Text>
            </View>
          </View>
        </View>

        {/* Tiendas cercanas */}
        {nearbyShops.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Cerca de vos</Text>
              <TouchableOpacity onPress={navigateToMap}>
                <Text style={styles.seeAllText}>Ver mapa</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.shopsScrollContent}
            >
              {nearbyShops.map((shop) => (
                <NearbyShopCard
                  key={shop.id}
                  shop={shop}
                  onPress={() => navigation.navigate('ShopDetail', { shopId: shop.id })}
                  distance={shop.distance ? `${shop.distance.toFixed(1)}Km` : undefined}
                  productCount={shop.productCount}
                  categories={shop.categories?.map(c => c.name) || []}
                />
              ))}
            </ScrollView>
          </View>
        )}


        {/* Tiendas destacadas */}
        {featuredShops.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="star" size={20} color="#FFA500" />
                <Text style={styles.sectionTitle}>Tiendas Destacadas</Text>
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.shopsScrollContent}
            >
              {featuredShops.map((shop) => (
                <NearbyShopCard
                  key={shop.id}
                  shop={shop}
                  onPress={() => navigation.navigate('ShopDetail', { shopId: shop.id })}
                  distance={shop.distance ? `${shop.distance.toFixed(1)}Km` : undefined}
                  productCount={shop.productCount}
                  categories={shop.categories?.map(c => c.name) || []}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Empty state si no hay tiendas */}
        {nearbyShops.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="storefront-outline" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No hay tiendas disponibles</Text>
            <Text style={styles.emptySubtitle}>
              Aún no hay tiendas registradas en tu zona
            </Text>
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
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
  greetingText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 2,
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
  bannerSection: {
    marginHorizontal: 20,
    marginTop: 15,
    marginBottom: 25,
  },
  bannerScrollContent: {
    paddingHorizontal: 0,
  },
  banner: {
    width: Dimensions.get('window').width - 40,
    borderRadius: 16,
    paddingLeft: 20,
    marginBottom: 5,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    overflow: 'hidden',
    minHeight: 120,
    marginRight: 0,
  },
  bannerTextContent: {
    flex: 1,
    paddingRight: 8,
    paddingVertical: 20,
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 23,
    fontWeight: '600',
    color: '#fff',
    lineHeight: 26,
  },
  bannerProductsText: {
    fontSize: 23,
    fontWeight: 'bold',
    color: '#000',
    lineHeight: 26,
  },
  bannerSubtitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    lineHeight: 26,
  },
  bannerImage: {
    width: 120,
    height: '100%',
  },
  bannerPagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  bannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D0D0D0',
  },
  bannerDotActive: {
    width: 24,
    backgroundColor: COLORS.primary,
  },
  statsSection: {
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  seeAllText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  shopsScrollContent: {
    paddingHorizontal: 20,
    gap: 16,
  },
  mapSection: {
    marginHorizontal: 20,
    marginBottom: 24,
    backgroundColor: '#E8F5F0',
    borderRadius: 16,
    overflow: 'hidden',
    height: 400,
  },
  mapPreview: {
    width: '100%',
    height: '100%',
    backgroundColor: '#D4F1E8',
    position: 'relative',
  },
  miniMap: {
    width: '100%',
    height: '100%',
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E8F5F0',
  },
  mapPlaceholderText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
  },
  mapHeader: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  mapHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mapHeaderTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  fullMapButton: {
    padding: 8,
    backgroundColor: '#F0F9F6',
    borderRadius: 8,
  },
  calloutContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    minWidth: 220,
    maxWidth: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  calloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  calloutLogo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f5f5f5',
  },
  calloutLogoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F0F9F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calloutInfo: {
    flex: 1,
  },
  calloutTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 2,
  },
  calloutType: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '500',
  },
  calloutDetails: {
    marginBottom: 12,
    gap: 6,
  },
  calloutDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calloutDistance: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '600',
  },
  calloutProducts: {
    fontSize: 12,
    color: COLORS.text,
  },
  calloutPhone: {
    fontSize: 11,
    color: COLORS.text,
    flex: 1,
  },
  calloutButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  calloutButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  bottomPadding: {
    height: 100,
  },
  // ============ ESTILOS VENDEDOR ============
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
  noShopCard: {
    margin: 20,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  noShopIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F0F9F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  noShopTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  noShopText: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  createShopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
  },
  createShopBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  shopStatusCard: {
    margin: 20,
    marginBottom: 0,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  shopStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shopLogoContainer: {
    marginRight: 12,
  },
  shopLogo: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  shopLogoPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F0F9F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shopInfoContainer: {
    flex: 1,
  },
  shopName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  editShopBtn: {
    padding: 8,
  },
  subscriptionAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  subscriptionAlertText: {
    flex: 1,
    fontSize: 13,
    color: '#F57C00',
    fontWeight: '500',
  },
  vendorStatsSection: {
    marginHorizontal: 20,
    marginTop: 20,
  },
  quickActionsSection: {
    marginHorizontal: 20,
    marginTop: 24,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  quickActionCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  quickActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
  productsScrollContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  productCard: {
    width: 140,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  productImage: {
    width: '100%',
    height: 100,
    backgroundColor: '#f5f5f5',
  },
  productInfo: {
    padding: 10,
  },
  productName: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 4,
  },
  productStock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  productStockText: {
    fontSize: 11,
    fontWeight: '500',
  },
  addProductCard: {
    width: 140,
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
  },
  addProductText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 8,
    textAlign: 'center',
  },
  noProductsCard: {
    marginHorizontal: 20,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  noProductsText: {
    fontSize: 15,
    color: COLORS.gray,
    marginTop: 12,
    marginBottom: 20,
  },
  addFirstProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 6,
  },
  addFirstProductBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  subscriptionInfoCard: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#E8F5E9',
    borderRadius: 16,
    padding: 16,
  },
  subscriptionInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  subscriptionInfoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2E7D32',
  },
  subscriptionInfoText: {
    fontSize: 14,
    color: '#388E3C',
    lineHeight: 20,
  },
  // ============ ESTILOS BANNERS DINÁMICOS ============
  dynamicBannerImage: {
    width: Dimensions.get('window').width - 40,
    height: 160,
    justifyContent: 'flex-end',
  },
  dynamicBannerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
    borderRadius: 16,
  },
  dynamicBannerContent: {
    gap: 4,
  },
  dynamicBannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  dynamicBannerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  dynamicBannerShop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  dynamicBannerShopName: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});

export default HomeScreen;
