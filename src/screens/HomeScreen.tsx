import React, { useState, useEffect } from 'react';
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
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../types/navigation.types';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { COLORS } from '../constants/colors';
import { FALLBACK_COORDINATES, MAP_ZOOM, SEARCH_RADIUS_KM } from '../constants/map';
import { NearbyShopCard } from '../components/NearbyShopCard';
import { shopService, bannerService } from '../services/api';
import { Shop } from '../types/product.types';
import { Banner } from '../types/banner.types';
import ImageWithFallback from '../components/ImageWithFallback';
import HomeHeader from '../components/HomeHeader';
import MapComponent from '../components/MapComponent';
import { addDistanceAndSort } from '../utils/geolocation';
import * as Location from 'expo-location';
import logger from '../utils/logger';

type NavigationProp = NativeStackNavigationProp<MainStackParamList>;

const HomeScreen = () => {
  const { user, hasActiveSubscription } = useAuth();
  const { getTotalItems } = useCart();
  const navigation = useNavigation<NavigationProp>();

  // Estados para las tiendas
  const [nearbyShops, setNearbyShops] = useState<Shop[]>([]);
  const [featuredShops, setFeaturedShops] = useState<Shop[]>([]);
  const [totalShops, setTotalShops] = useState(0);
  const [totalShopsInRadius, setTotalShopsInRadius] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Determinar rol del usuario
  const isRetailer = user?.role === 'retailer';
  const isWholesaler = user?.role === 'wholesaler';

  // Estados para el carrusel de banners
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [dynamicBanners, setDynamicBanners] = useState<Banner[]>([]);
  const bannerScrollRef = React.useRef<ScrollView>(null);

  // Estado para la ubicación del dispositivo
  const [deviceLocation, setDeviceLocation] = useState<Location.LocationObject | null>(null);
  const [userShopCategory, setUserShopCategory] = useState<string | undefined>(undefined);
  const [userShopLocation, setUserShopLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [myShop, setMyShop] = useState<Shop | null>(null);
  const mapRef = React.useRef<any>(null);

  // Obtener la tienda del usuario si es minorista o mayorista
  useEffect(() => {
    const fetchUserShop = async () => {
      if (user?.role === 'retailer' || user?.role === 'wholesaler') {
        try {
          const fetchedShop = await shopService.getMyShop();
          if (fetchedShop?.category) {
            setUserShopCategory(fetchedShop.category);
          }
          setMyShop(fetchedShop || null);
          // Guardar la ubicación de la tienda
          if (fetchedShop?.latitude && fetchedShop?.longitude) {
            setUserShopLocation({
              latitude: typeof fetchedShop.latitude === 'string' ? parseFloat(fetchedShop.latitude) : fetchedShop.latitude,
              longitude: typeof fetchedShop.longitude === 'string' ? parseFloat(fetchedShop.longitude) : fetchedShop.longitude,
            });
            logger.debug('📍 Ubicación de la tienda del usuario:', fetchedShop.latitude, fetchedShop.longitude);
          }
        } catch (error) {
          logger.debug('No se pudo obtener la tienda del usuario (puede que no tenga tienda aún)');
          setUserShopLocation(null);
        }
      }
    };
    fetchUserShop();
  }, [user?.role]);

  // Banner por defecto cuando no hay banners dinámicos (personalizado según rol)
  const defaultBanner = isRetailer
    ? {
        id: 'default',
        title: 'Encuentra',
        highlightText: 'mayoristas',
        subtitle: 'y abastece tu negocio.',
        image: require('../../assets/images/mascotas.png'),
      }
    : isWholesaler
    ? {
        id: 'default',
        title: 'Conectá con',
        highlightText: 'minoristas',
        subtitle: 'y hacé crecer tu distribución.',
        image: require('../../assets/images/mascotas.png'),
      }
    : {
        id: 'default',
        title: 'Accede a miles de',
        highlightText: 'productos',
        subtitle: 'para tu peludito amigo.',
        image: require('../../assets/images/mascotas.png'),
      };

  const BANNER_GAP = 12;
  const BANNER_WIDTH = Dimensions.get('window').width - 40; // 20px padding on each side
  const BANNER_SNAP = BANNER_WIDTH + BANNER_GAP;

  // Determinar qué banners mostrar (dinámicos o default)
  const displayBanners = dynamicBanners.length > 0 ? dynamicBanners : [defaultBanner];

  // Auto-play del carrusel de banners con duración por banner
  useEffect(() => {
    if (displayBanners.length <= 1) return;

    const currentBanner = displayBanners[currentBannerIndex];
    const rawDuration = Number(currentBanner?.displayDuration) || 5;
    const duration = Math.max(2, Math.min(30, rawDuration)) * 1000;

    const timeout = setTimeout(() => {
      const nextIndex = (currentBannerIndex + 1) % displayBanners.length;
      bannerScrollRef.current?.scrollTo({
        x: nextIndex * BANNER_SNAP,
        animated: true,
      });
      setCurrentBannerIndex(nextIndex);
    }, duration);

    return () => clearTimeout(timeout);
  }, [displayBanners.length, currentBannerIndex]);

  // Solicitar permisos y obtener ubicación del dispositivo
  const getDeviceLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        // 1. Intentar obtener ubicación en caché primero (instantáneo)
        const cachedLocation = await Location.getLastKnownPositionAsync();
        if (cachedLocation) {
          logger.debug('📍 Ubicación en caché obtenida instantáneamente');
          setDeviceLocation(cachedLocation);

          // 2. En segundo plano, obtener ubicación precisa del GPS (sin bloquear)
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }).then((preciseLocation) => {
            logger.debug('📍 Ubicación precisa del GPS obtenida');
            setDeviceLocation(preciseLocation);
          }).catch((error) => {
            logger.debug('Error obteniendo ubicación precisa:', error);
          });
        } else {
          // Si no hay caché, esperar la ubicación del GPS
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Low,
          });
          setDeviceLocation(location);
          logger.debug('📍 Ubicación del dispositivo obtenida:', location.coords);
        }
      } else {
        logger.warn('⚠️ Permiso de ubicación denegado');
      }
    } catch (error) {
      logger.error('❌ Error obteniendo ubicación:', error);
    }
  };

  useEffect(() => {
    getDeviceLocation();
  }, []);

  // Controlar si el mapa ya está listo para recibir animaciones
  const mapReady = React.useRef(false);

  // Animar el mapa a la ubicación del usuario
  const animateToUserLocation = React.useCallback((coords: { latitude: number; longitude: number }) => {
    if (mapRef.current && mapReady.current) {
      mapRef.current.animateToRegion({
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: MAP_ZOOM.default,
        longitudeDelta: MAP_ZOOM.default,
      }, 600);
    }
  }, []);

  // Cuando el mapa está listo, centrar en la ubicación del usuario si ya la tenemos
  const handleMapReady = React.useCallback(() => {
    mapReady.current = true;
    if (deviceLocation) {
      animateToUserLocation(deviceLocation.coords);
    }
  }, [deviceLocation, animateToUserLocation]);

  // Cuando llega la ubicación GPS, animar al punto si el mapa ya está listo
  useEffect(() => {
    if (!deviceLocation) return;
    animateToUserLocation(deviceLocation.coords);
    logger.debug('📍 Ubicación GPS del usuario obtenida, animando mapa');
  }, [deviceLocation, animateToUserLocation]);

  useEffect(() => {
    // Cargar datos cuando cambie el rol, ubicación GPS o tienda propia
    fetchClientData();
  }, [user?.role, deviceLocation, myShop]);

  // Fetch data para home
  const fetchClientData = async () => {
    try {
      setLoading(true);

      // Configuración de radio de búsqueda
      // Usar radio de búsqueda de constantes

      // Cargar banners activos según el rol del usuario
      // - Clientes ven banners de minoristas
      // - Minoristas ven banners de mayoristas
      try {
        const viewerRole = user?.role || 'client';
        const activeBanners = await bannerService.getActiveBanners(viewerRole, 'home', user?.province, user?.city);
        setDynamicBanners(activeBanners);
        logger.debug('🎨 Banners activos cargados:', activeBanners.length, 'para rol:', viewerRole);
      } catch (bannerError) {
        logger.warn('⚠️ No se pudieron cargar banners:', bannerError);
        setDynamicBanners([]);
      }

      // Obtener tiendas según el rol del usuario
      const shopParams: any = {
        page: 1,
        limit: 100,
        status: 'active',
      };

      // Filtrar tiendas según el rol del usuario
      // Todos ven tiendas gratis. Solo tiendas con suscripción activa aparecen (status: 'active')
      if (isRetailer) {
        shopParams.type = 'wholesaler';
        logger.debug('👤 Usuario minorista - mostrando tiendas mayoristas');
      } else {
        shopParams.type = 'retailer';
        logger.debug(`👤 Usuario ${isWholesaler ? 'mayorista' : 'cliente'} - mostrando tiendas minoristas`);
      }

      const nearbyRes = await shopService.getAll(shopParams);

      let featuredRes = { data: [] as Shop[] };
      if (!isWholesaler) {
        const featuredParams = {
          ...shopParams,
          isHighlighted: true,
        };
        featuredRes = await shopService.getAll(featuredParams);
        logger.debug('🌟 Fetching highlighted shops with params:', featuredParams);
      }

      // Usar ubicación GPS del dispositivo primero, si no las coordenadas del perfil del usuario
      const userLat = deviceLocation?.coords.latitude
        || (user?.latitude ? (typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude) : null);
      const userLng = deviceLocation?.coords.longitude
        || (user?.longitude ? (typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude) : null);

      logger.debug('📍 Calculating distances for shops:', {
        userLat,
        userLng,
        totalShops: nearbyRes.data.length,
        searchRadius: `${SEARCH_RADIUS_KM}km`,
        userRole: user?.role,
      });

      // Calcular distancias, filtrar por radio y ordenar en el frontend
      const shopsWithDistance = addDistanceAndSort(nearbyRes.data, userLat, userLng, SEARCH_RADIUS_KM);
      const featuredShopsWithDistance = addDistanceAndSort(featuredRes.data, userLat, userLng, SEARCH_RADIUS_KM);

      logger.debug('📊 Shops filtered by radius:', {
        totalInDB: nearbyRes.data.length,
        withinRadius: shopsWithDistance.length,
        radius: `${SEARCH_RADIUS_KM}km`,
      });

      // Excluir la tienda propia del usuario del listado de tiendas cercanas
      const filteredShops = myShop
        ? shopsWithDistance.filter((s: any) => s.id !== myShop.id)
        : shopsWithDistance;

      // Guardar estadísticas (sin contar la tienda propia)
      const totalFromApi = nearbyRes.pagination?.total || nearbyRes.data.length;
      setTotalShops(myShop ? Math.max(0, totalFromApi - 1) : totalFromApi);
      setTotalShopsInRadius(filteredShops.length);

      // Tomar solo las primeras para mostrar
      setNearbyShops(filteredShops.slice(0, 10));
      setFeaturedShops(featuredShopsWithDistance.slice(0, 5));

      logger.debug('✅ Shops loaded and sorted by distance', {
        showing: {
          nearby: Math.min(10, shopsWithDistance.length),
          featured: Math.min(5, featuredShopsWithDistance.length),
        }
      });
    } catch (error: any) {
      logger.error('❌ Error fetching data:', error);
      logger.error('Error details:', {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
      });
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchClientData();
    setRefreshing(false);
  };

  const handleBannerScroll = (event: any) => {
    const scrollPosition = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollPosition / BANNER_SNAP);
    setCurrentBannerIndex(index);
  };

  const handleBannerPress = (banner: any) => {
    // Solo navegar si el banner tiene destino
    const shopId = banner.shopId || banner.linkUrl?.match(/shop\/([a-zA-Z0-9-]+)/)?.[1];
    if (shopId) {
      navigation.navigate('ShopDetail', { shopId });
    }
  };

  const navigateToMap = () => {
    // Navigate to Map tab using nested navigation
    navigation.navigate('HomeTabs', { screen: 'Mapa' } as any);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // ============ HOME (CLIENTES Y MINORISTAS) ============
  return (
    <View style={styles.wrapper}>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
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
        <HomeHeader
          userType={isRetailer || isWholesaler ? 'vendor' : 'client'}
          userName={user?.name?.split(' ')[0] || 'Usuario'}
          userRole={isRetailer ? 'retailer' : isWholesaler ? 'wholesaler' : undefined}
          userLocation={{ province: user?.province, city: user?.city }}
          cartItemCount={getTotalItems()}
          onCartPress={() => navigation.navigate('Cart')}
          navigation={navigation}
          isHomeScreen={true}
        />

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
            snapToInterval={BANNER_SNAP}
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
            <MapComponent
              ref={mapRef}
              shops={nearbyShops}
              userLocation={
                // Ubicación GPS en tiempo real del usuario
                deviceLocation ? {
                    latitude: deviceLocation.coords.latitude,
                    longitude: deviceLocation.coords.longitude,
                  }
                : (user?.latitude && user?.longitude ? {
                    latitude: typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude,
                    longitude: typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude,
                  } : undefined)
              }
              userRole={user?.role}
              userShopCategory={userShopCategory}
              initialRegion={{
                latitude: user?.latitude
                  ? (typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude)
                  : FALLBACK_COORDINATES.latitude,
                longitude: user?.longitude
                  ? (typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude)
                  : FALLBACK_COORDINATES.longitude,
                latitudeDelta: MAP_ZOOM.default,
                longitudeDelta: MAP_ZOOM.default,
              }}
              myShopId={myShop?.id || null}
              style={styles.miniMap}
              onShopPress={(shop) => navigation.navigate('ShopDetail', { shopId: shop.id })}
              onMapReady={handleMapReady}
              showCallouts={true}
            />
            <TouchableOpacity
              style={styles.recenterButton}
              onPress={async () => {
                if (deviceLocation) {
                  const region = {
                    latitude: deviceLocation.coords.latitude,
                    longitude: deviceLocation.coords.longitude,
                    latitudeDelta: MAP_ZOOM.default,
                    longitudeDelta: MAP_ZOOM.default,
                  };
                  mapRef.current?.animateToRegion(region, 500);
                } else {
                  await getDeviceLocation();
                }
              }}
            >
              <Ionicons name="locate" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.mapHeader}
            onPress={navigateToMap}
            activeOpacity={0.8}
          >
            <View style={styles.mapHeaderContent}>
              <Ionicons name="map" size={20} color={COLORS.primary} />
              <Text style={styles.mapHeaderTitle}>{isRetailer ? 'Explora las distribuidoras' : 'Explora las tiendas'}</Text>
            </View>
            <View style={styles.fullMapButton}>
              <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={styles.statsSection}>
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Ionicons name="storefront-outline" size={28} color={COLORS.primary} />
              <Text style={styles.statNumber}>{`${totalShops}`}</Text>
              <Text style={styles.statLabel}>{isRetailer ? 'Distribuidoras' : 'Tiendas'}</Text>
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
              <Text style={styles.sectionTitle}>{isRetailer ? 'Distribuidoras cerca tuyo' : 'Cerca tuyo'}</Text>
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

                />
              ))}
            </ScrollView>
          </View>
        )}


        {/* Tiendas destacadas (para clientes y minoristas) */}
        {!isWholesaler && featuredShops.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="star" size={20} color="#FFA500" />
                <Text style={styles.sectionTitle}>
                  {isRetailer ? 'Mayoristas Destacados' : 'Tiendas Destacadas'}
                </Text>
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

                />
              ))}
            </ScrollView>
          </View>
        )}


        {/* Empty state si no hay tiendas */}
        {nearbyShops.length === 0 && !loading && (
          !deviceLocation && !user?.latitude ? (
            <TouchableOpacity style={styles.emptyState} onPress={getDeviceLocation}>
              <Ionicons name="location-outline" size={64} color={COLORS.primary} />
              <Text style={styles.emptyTitle}>Activá tu ubicación</Text>
              <Text style={styles.emptySubtitle}>
                Necesitamos tu ubicación para mostrarte las tiendas cercanas
              </Text>
              <View style={styles.locationButton}>
                <Ionicons name="navigate" size={18} color="#fff" />
                <Text style={styles.locationButtonText}>Activar ubicación</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="storefront-outline" size={64} color="#ccc" />
              <Text style={styles.emptyTitle}>{isRetailer ? 'No hay distribuidoras disponibles' : 'No hay tiendas disponibles'}</Text>
              <Text style={styles.emptySubtitle}>
                {isRetailer ? 'Aún no hay distribuidoras registradas en tu zona' : 'Aún no hay tiendas registradas en tu zona'}
              </Text>
            </View>
          )
        )}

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
    marginRight: 12,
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
    marginTop: 12,
    marginBottom: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
    marginTop: 1,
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
  recenterButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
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
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 16,
  },
  locationButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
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
