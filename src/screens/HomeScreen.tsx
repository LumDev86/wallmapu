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
import { NearbyShopCard } from '../components/NearbyShopCard';
import { shopService, bannerService } from '../services/api';
import { Shop } from '../types/product.types';
import { Banner } from '../types/banner.types';
import ImageWithFallback from '../components/ImageWithFallback';
import HomeHeader from '../components/HomeHeader';
import { addDistanceAndSort } from '../utils/geolocation';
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
  const navigation = useNavigation<NavigationProp>();

  // Estados para las tiendas
  const [nearbyShops, setNearbyShops] = useState<Shop[]>([]);
  const [featuredShops, setFeaturedShops] = useState<Shop[]>([]);
  const [totalShops, setTotalShops] = useState(0);
  const [totalShopsInRadius, setTotalShopsInRadius] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Determinar si el usuario es minorista (para filtrar solo mayoristas)
  const isRetailer = user?.role === 'retailer';

  // Estados para el carrusel de banners
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [dynamicBanners, setDynamicBanners] = useState<Banner[]>([]);
  const bannerScrollRef = React.useRef<ScrollView>(null);

  // Estado para la ubicación del dispositivo
  const [deviceLocation, setDeviceLocation] = useState<Location.LocationObject | null>(null);
  const mapRef = React.useRef<any>(null);

  // Banner por defecto cuando no hay banners dinámicos (personalizado según rol)
  const defaultBanner = isRetailer
    ? {
        id: 'default',
        title: 'Encuentra',
        highlightText: 'mayoristas',
        subtitle: 'y abastece tu negocio.',
        image: require('../../assets/images/mascotas.png'),
      }
    : {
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
    if (displayBanners.length > 1) {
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
  }, [displayBanners.length]);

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

  // Centrar el mapa en la ubicación del usuario cuando se obtiene
  useEffect(() => {
    if (deviceLocation && mapRef.current && MapView) {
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
      }, 500);
    }
  }, [deviceLocation]);

  useEffect(() => {
    fetchClientData();
  }, [user?.role]);

  // Fetch data para home
  const fetchClientData = async () => {
    try {
      setLoading(true);

      // Configuración de radio de búsqueda
      const SEARCH_RADIUS_KM = 20; // Radio de búsqueda: 20km

      // Cargar banners activos según el rol del usuario
      // - Clientes ven banners de minoristas
      // - Minoristas ven banners de mayoristas
      try {
        const viewerRole = user?.role || 'client';
        const activeBanners = await bannerService.getActiveBanners(viewerRole);
        setDynamicBanners(activeBanners);
        console.log('🎨 Banners activos cargados:', activeBanners.length, 'para rol:', viewerRole);
      } catch (bannerError) {
        console.log('⚠️ No se pudieron cargar banners:', bannerError);
        setDynamicBanners([]);
      }

      // Obtener tiendas - si es minorista, filtrar solo mayoristas
      const shopParams: any = {
        page: 1,
        limit: 100,
        status: 'active',
      };

      // Si el usuario es minorista, solo mostrar tiendas mayoristas
      if (isRetailer) {
        shopParams.type = 'wholesaler';
        console.log('👤 Usuario minorista - mostrando solo tiendas mayoristas');
      }

      const [nearbyRes, featuredRes] = await Promise.all([
        shopService.getAll(shopParams),
        shopService.getAll(shopParams),
      ]);

      // Convertir coordenadas del usuario a números
      const userLat = user?.latitude ? (typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude) : null;
      const userLng = user?.longitude ? (typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude) : null;

      console.log('📍 Calculating distances for shops:', {
        userLat,
        userLng,
        totalShops: nearbyRes.data.length,
        searchRadius: `${SEARCH_RADIUS_KM}km`,
        userRole: user?.role,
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
      setTotalShops(nearbyRes.pagination?.total || nearbyRes.data.length);
      setTotalShopsInRadius(shopsWithDistance.length);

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
      console.error('❌ Error fetching data:', error);
      console.error('Error details:', {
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
        <HomeHeader
          userType={isRetailer ? 'vendor' : 'client'}
          userName={user?.name?.split(' ')[0] || 'Usuario'}
          userRole={isRetailer ? 'retailer' : undefined}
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
