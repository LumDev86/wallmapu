import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Image,
  ImageBackground,
  Alert,
  Animated,
  PanResponder,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const BOTTOM_SHEET_MAX_HEIGHT = SCREEN_HEIGHT * 0.5;
const BOTTOM_SHEET_MIN_HEIGHT = 90;
const BOTTOM_SHEET_MID_HEIGHT = 200;
const MAP_BANNER_GAP_CONST = 12;
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../types/navigation.types';
import * as Location from 'expo-location';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { COLORS } from '../constants/colors';
import {
  FALLBACK_COORDINATES,
  MAP_ZOOM,
  SEARCH_RADIUS_KM,
  MAP_ANIMATION_DURATION
} from '../constants/map';
import { shopService, bannerService } from '../services/api';
import { Shop } from '../types/product.types';
import { Banner } from '../types/banner.types';
import MapComponent from '../components/MapComponent';


type NavigationProp = NativeStackNavigationProp<MainStackParamList>;

interface ShopWithDistance extends Shop {
  distance?: number;
  isOpenNow?: boolean;
}

const MapScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { user, hasActiveSubscription } = useAuth();
  const { getTotalItems } = useCart();

  // Solo los mayoristas NO deben ver el carrito (solo venden)
  // Los minoristas SÍ pueden comprar (de mayoristas)
  const canAddToCart = user?.role === 'client' || user?.role === 'retailer';
  const isRetailer = user?.role === 'retailer';

  const [shops, setShops] = useState<ShopWithDistance[]>([]);
  const [loading, setLoading] = useState(false); // No mostrar loading inicialmente
  const [shopsLoading, setShopsLoading] = useState(true);
  const [selectedShop, setSelectedShop] = useState<ShopWithDistance | null>(null);
  const [deviceLocation, setDeviceLocation] = useState<Location.LocationObject | null>(null);
  const [locationPermission, setLocationPermission] = useState(false);
  const [mapRegion, setMapRegion] = useState<{
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  } | undefined>(() => {
    // Usar ubicación del usuario como región inicial si está disponible
    if (user?.latitude && user?.longitude) {
      const lat = typeof user.latitude === 'string' ? parseFloat(user.latitude) : user.latitude;
      const lng = typeof user.longitude === 'string' ? parseFloat(user.longitude) : user.longitude;
      return {
        latitude: lat,
        longitude: lng,
        latitudeDelta: MAP_ZOOM.default,
        longitudeDelta: MAP_ZOOM.default,
      };
    }
    return undefined;
  });
  const [initialRegionSet, setInitialRegionSet] = useState(false);
  const mapReady = useRef(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [currentAddress, setCurrentAddress] = useState<string | null>(null);
  const [userHasShop, setUserHasShop] = useState(false);
  const [userShopCategory, setUserShopCategory] = useState<string | undefined>(undefined);
  const [myShop, setMyShop] = useState<Shop | null>(null);
  const mapRef = useRef<any>(null);

  // Banner overlay state
  const [mapBanners, setMapBanners] = useState<Banner[]>([]);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const bannerScrollRef = useRef<ScrollView>(null);

  const MAP_BANNER_WIDTH = SCREEN_WIDTH - 32;
  const MAP_BANNER_GAP = MAP_BANNER_GAP_CONST;
  const MAP_BANNER_SNAP = MAP_BANNER_WIDTH + MAP_BANNER_GAP;

  // Obtener información de la tienda del usuario si es minorista o mayorista
  useEffect(() => {
    const fetchUserShopInfo = async () => {
      if (user?.role === 'retailer' || user?.role === 'wholesaler') {
        try {
          const myShop = await shopService.getMyShop();
          // Solo si tiene tienda, marcar como dueño de tienda
          if (myShop) {
            setUserHasShop(true);
            setMyShop(myShop);
            if (myShop.category) {
              setUserShopCategory(myShop.category);
            }
          } else {
            setUserHasShop(false);
            setMyShop(null);
          }
        } catch (error) {
          // Si hay error (404 = no tiene tienda), no es dueño de tienda
          console.log('No se pudo obtener la tienda del usuario');
          setUserHasShop(false);
        }
      } else {
        // Clientes no tienen tienda
        setUserHasShop(false);
      }
    };
    fetchUserShopInfo();
  }, [user?.role]);

  // Lista de tiendas incluyendo la propia (si existe)
  const allShops = myShop ? [myShop, ...shops.filter(s => s.id !== myShop.id)] : shops;

  // Fetch map banners (with GPS location first, fallback to user profile)
  useEffect(() => {
    const fetchMapBanners = async () => {
      try {
        const viewerRole = user?.role || 'client';

        // Intentar obtener provincia/ciudad desde GPS
        let bannerProvince = user?.province;
        let bannerCity = user?.city;

        if (deviceLocation) {
          try {
            const [result] = await Location.reverseGeocodeAsync({
              latitude: deviceLocation.coords.latitude,
              longitude: deviceLocation.coords.longitude,
            });
            if (result) {
              const gpsCity = result.subregion || result.city || result.district;
              const gpsProvince = result.region?.replace('Provincia de ', '');
              if (gpsProvince) bannerProvince = gpsProvince;
              if (gpsCity) bannerCity = gpsCity;
            }
          } catch {
            // Fallback a perfil del usuario
          }
        }

        const banners = await bannerService.getActiveBanners(
          viewerRole,
          'map',
          bannerProvince || undefined,
          bannerCity || undefined,
        );
        setMapBanners(banners);
      } catch (error) {
        console.log('No se pudieron cargar banners del mapa:', error);
        setMapBanners([]);
      }
    };
    fetchMapBanners();
  }, [user?.role, user?.province, user?.city, deviceLocation]);

  // Auto-play banner carousel
  useEffect(() => {
    if (mapBanners.length <= 1 || bannerDismissed) return;

    const currentBanner = mapBanners[currentBannerIndex];
    const rawDuration = Number(currentBanner?.displayDuration) || 5;
    const duration = Math.max(2, Math.min(30, rawDuration)) * 1000;

    const timeout = setTimeout(() => {
      const nextIndex = (currentBannerIndex + 1) % mapBanners.length;
      bannerScrollRef.current?.scrollTo({
        x: nextIndex * MAP_BANNER_SNAP,
        animated: true,
      });
      setCurrentBannerIndex(nextIndex);
    }, duration);

    return () => clearTimeout(timeout);
  }, [mapBanners.length, currentBannerIndex, bannerDismissed]);

  const handleMapBannerScroll = (event: any) => {
    const scrollPosition = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollPosition / MAP_BANNER_SNAP);
    setCurrentBannerIndex(index);
  };

  const handleMapBannerPress = (banner: Banner) => {
    const shopId = banner.shopId || banner.linkUrl?.match(/shop\/([a-zA-Z0-9-]+)/)?.[1];
    if (shopId) {
      navigation.navigate('ShopDetail', { shopId });
    }
  };

  // Bottom Sheet Animation
  const bottomSheetHeight = useRef(new Animated.Value(BOTTOM_SHEET_MID_HEIGHT)).current;
  const lastGestureDy = useRef(0);
  const [sheetPosition, setSheetPosition] = useState<'min' | 'mid' | 'max'>('mid');

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dy) > 5;
      },
      onPanResponderGrant: () => {
        // @ts-ignore
        bottomSheetHeight.setOffset(bottomSheetHeight._value);
        bottomSheetHeight.setValue(0);
      },
      onPanResponderMove: (_, gestureState) => {
        // Invertimos el valor porque arrastramos hacia arriba para expandir
        const newValue = -gestureState.dy;
        bottomSheetHeight.setValue(newValue);
        lastGestureDy.current = gestureState.dy;
      },
      onPanResponderRelease: (_, gestureState) => {
        bottomSheetHeight.flattenOffset();

        // @ts-ignore
        const currentHeight = bottomSheetHeight._value;
        const velocity = gestureState.vy;

        let targetHeight = BOTTOM_SHEET_MID_HEIGHT;
        let newPosition: 'min' | 'mid' | 'max' = 'mid';

        // Determinar el destino basado en velocidad y posición
        if (velocity > 0.5) {
          // Deslizando hacia abajo rápido
          if (currentHeight > BOTTOM_SHEET_MID_HEIGHT) {
            targetHeight = BOTTOM_SHEET_MID_HEIGHT;
            newPosition = 'mid';
          } else {
            targetHeight = BOTTOM_SHEET_MIN_HEIGHT;
            newPosition = 'min';
          }
        } else if (velocity < -0.5) {
          // Deslizando hacia arriba rápido
          if (currentHeight < BOTTOM_SHEET_MID_HEIGHT) {
            targetHeight = BOTTOM_SHEET_MID_HEIGHT;
            newPosition = 'mid';
          } else {
            targetHeight = BOTTOM_SHEET_MAX_HEIGHT;
            newPosition = 'max';
          }
        } else {
          // Basado en posición
          if (currentHeight < (BOTTOM_SHEET_MIN_HEIGHT + BOTTOM_SHEET_MID_HEIGHT) / 2) {
            targetHeight = BOTTOM_SHEET_MIN_HEIGHT;
            newPosition = 'min';
          } else if (currentHeight < (BOTTOM_SHEET_MID_HEIGHT + BOTTOM_SHEET_MAX_HEIGHT) / 2) {
            targetHeight = BOTTOM_SHEET_MID_HEIGHT;
            newPosition = 'mid';
          } else {
            targetHeight = BOTTOM_SHEET_MAX_HEIGHT;
            newPosition = 'max';
          }
        }

        Animated.spring(bottomSheetHeight, {
          toValue: targetHeight,
          useNativeDriver: false,
          bounciness: 4,
        }).start();

        setSheetPosition(newPosition);
      },
    })
  ).current;

  const toggleBottomSheet = () => {
    let targetHeight: number;
    let newPosition: 'min' | 'mid' | 'max';

    if (sheetPosition === 'min') {
      targetHeight = BOTTOM_SHEET_MID_HEIGHT;
      newPosition = 'mid';
    } else if (sheetPosition === 'mid') {
      targetHeight = BOTTOM_SHEET_MAX_HEIGHT;
      newPosition = 'max';
    } else {
      targetHeight = BOTTOM_SHEET_MIN_HEIGHT;
      newPosition = 'min';
    }

    Animated.spring(bottomSheetHeight, {
      toValue: targetHeight,
      useNativeDriver: false,
      bounciness: 4,
    }).start();

    setSheetPosition(newPosition);
  };

  useEffect(() => {
    // Primero obtener ubicación, luego cargar tiendas con filtro de distancia
    const initializeMap = async () => {
      // 1. Obtener ubicación del dispositivo primero
      const location = await requestLocationPermission();

      // 2. Cargar tiendas pasando la ubicación obtenida para filtrar por distancia
      await fetchShops(location);
    };

    initializeMap();
  }, []);

  // Centrar el mapa cada vez que se enfoca la pantalla
  useFocusEffect(
    useCallback(() => {
      // Si ya tenemos ubicación y el mapa está listo, centrar
      if (deviceLocation && mapRef.current) {
        console.log('🗺️ MapScreen - Focus: Setting region to user location');
        setMapRegion({
          latitude: deviceLocation.coords.latitude,
          longitude: deviceLocation.coords.longitude,
          latitudeDelta: MAP_ZOOM.default,
          longitudeDelta: MAP_ZOOM.default,
        });
      }
    }, [deviceLocation])
  );

  // Animar el mapa a la ubicación del usuario cuando se obtiene el GPS
  useEffect(() => {
    if (deviceLocation && !initialRegionSet) {
      console.log('🗺️ MapScreen - Setting initial region with zoom:', MAP_ZOOM.default);
      const region = {
        latitude: deviceLocation.coords.latitude,
        longitude: deviceLocation.coords.longitude,
        latitudeDelta: MAP_ZOOM.default,
        longitudeDelta: MAP_ZOOM.default,
      };
      setMapRegion(region);
      setInitialRegionSet(true);
      if (mapRef.current && mapReady.current) {
        mapRef.current.animateToRegion(region, 600);
      }
    }
  }, [deviceLocation, initialRegionSet]);

  const handleMapReady = useCallback(() => {
    mapReady.current = true;
    if (deviceLocation) {
      mapRef.current?.animateToRegion({
        latitude: deviceLocation.coords.latitude,
        longitude: deviceLocation.coords.longitude,
        latitudeDelta: MAP_ZOOM.default,
        longitudeDelta: MAP_ZOOM.default,
      }, 600);
    }
  }, [deviceLocation]);

  // Reverse geocoding cuando cambia la ubicación del dispositivo
  useEffect(() => {
    if (!deviceLocation) return;
    const reverseGeocode = async () => {
      try {
        const [result] = await Location.reverseGeocodeAsync({
          latitude: deviceLocation.coords.latitude,
          longitude: deviceLocation.coords.longitude,
        });
        if (result) {
          // subregion tiene el partido/ciudad real, city suele traer código postal
          const city = result.subregion || result.city || result.district;
          const province = result.region?.replace('Provincia de ', '');
          const parts = [city, province].filter(Boolean);
          setCurrentAddress(parts.join(', ') || 'Ubicación actual');
        }
      } catch {
        setCurrentAddress(null);
      }
    };
    reverseGeocode();
  }, [deviceLocation]);

  // Función para solicitar permisos y obtener ubicación del dispositivo
  const requestLocationPermission = async () => {
    try {
      // Primero verificar si ya tenemos permisos
      let { status } = await Location.getForegroundPermissionsAsync();

      // Solo pedir permisos si no los tenemos
      if (status !== 'granted') {
        const result = await Location.requestForegroundPermissionsAsync();
        status = result.status;
      }

      if (status === 'granted') {
        setLocationPermission(true);

        // 1. Intentar obtener ubicación en caché primero (instantáneo)
        const cachedLocation = await Location.getLastKnownPositionAsync();
        if (cachedLocation) {
          console.log('📍 Ubicación en caché obtenida instantáneamente');
          setDeviceLocation(cachedLocation);

          // 2. En segundo plano, obtener ubicación precisa del GPS (sin bloquear)
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }).then((preciseLocation) => {
            console.log('📍 Ubicación precisa del GPS obtenida');
            setDeviceLocation(preciseLocation);
          }).catch((error) => {
            console.log('Error obteniendo ubicación precisa:', error);
          });

          return cachedLocation;
        }

        // Si no hay caché, esperar la ubicación del GPS
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Low,
        });
        setDeviceLocation(location);
        return location;
      } else {
        Alert.alert('Permiso denegado', 'Necesitamos acceso a tu ubicación para mostrar tiendas cercanas');
        return null;
      }
    } catch (error) {
      console.error('Error getting location:', error);
      return null;
    }
  };

  // Fórmula de Haversine para calcular distancia entre dos coordenadas
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    return Math.round(distance * 10) / 10; // Redondear a 1 decimal
  };

  const fetchShops = async (locationOverride?: Location.LocationObject | null) => {
    try {
      setShopsLoading(true);

      // Todos ven tiendas gratis. Solo tiendas con suscripción activa aparecen (status: 'active')
      const isRetailer = user?.role === 'retailer';
      const shopType = isRetailer ? 'wholesaler' : 'retailer';
      console.log(`👤 MapScreen - mostrando tiendas ${shopType}`);

      const response = await shopService.getAll({
        page: 1,
        limit: 100,
        status: 'active',
        type: shopType
      });

      // Usar ubicación pasada como parámetro, o del estado, o del usuario
      const currentLocation = locationOverride ?? deviceLocation;

      // Calcular distancias y ordenar por proximidad si tenemos ubicación de referencia
      const refLat = currentLocation?.coords.latitude || (typeof user?.latitude === 'string' ? parseFloat(user.latitude) : user?.latitude);
      const refLon = currentLocation?.coords.longitude || (typeof user?.longitude === 'string' ? parseFloat(user.longitude) : user?.longitude);

      console.log('📍 MapScreen - Calculating distances:', {
        refLat,
        refLon,
        totalShops: response.data.length,
        searchRadius: `${SEARCH_RADIUS_KM}km`,
      });

      const shopsWithDistance = response.data.map((shop: Shop) => {
        if (shop.latitude && shop.longitude && refLat && refLon) {
          const shopLat = typeof shop.latitude === 'string' ? parseFloat(shop.latitude) : shop.latitude;
          const shopLon = typeof shop.longitude === 'string' ? parseFloat(shop.longitude) : shop.longitude;

          const distance = calculateDistance(
            refLat,
            refLon,
            shopLat,
            shopLon
          );
          return { ...shop, distance };
        }
        return { ...shop, distance: undefined };
      });

      // Filtrar solo tiendas dentro del radio Y ordenar por distancia
      let filteredShops = shopsWithDistance;
      if (refLat && refLon) {
        filteredShops = shopsWithDistance.filter(shop => {
          if (shop.distance === undefined) return false;
          return shop.distance <= SEARCH_RADIUS_KM;
        });

        filteredShops.sort((a, b) => {
          if (a.distance === undefined) return 1;
          if (b.distance === undefined) return -1;
          return a.distance - b.distance;
        });
      }

      console.log('📊 MapScreen - Shops filtered by radius:', {
        totalInDB: response.data.length,
        withinRadius: filteredShops.length,
        radius: `${SEARCH_RADIUS_KM}km`,
      });

      setShops(filteredShops);
      if (filteredShops.length > 0) {
        setSelectedShop(filteredShops[0]);
      }
    } catch (error) {
      console.error('Error fetching shops:', error);
    } finally {
      setShopsLoading(false);
    }
  };

  // El mapa se muestra inmediatamente, las tiendas se cargan en segundo plano

  // Centrar mapa en tienda seleccionada
  const centerOnShop = (shop: ShopWithDistance) => {
    setSelectedShop(shop);
    if (mapRef.current && shop.latitude && shop.longitude) {
      mapRef.current.animateToRegion({
        latitude: parseFloat(shop.latitude),
        longitude: parseFloat(shop.longitude),
        latitudeDelta: MAP_ZOOM.close,
        longitudeDelta: MAP_ZOOM.close,
      }, MAP_ANIMATION_DURATION.normal);
    }
  };

  return (
    <View style={styles.container}>
      {/* Mapa a pantalla completa usando MapComponent */}
      <View style={styles.fullMapContainer}>
        <MapComponent
          ref={mapRef}
          shops={allShops}
          userLocation={deviceLocation ? {
            latitude: deviceLocation.coords.latitude,
            longitude: deviceLocation.coords.longitude,
          } : null}
          userRole={user?.role === 'admin' ? undefined : user?.role}
          userHasShop={false}
          userShopCategory={undefined}
          myShopId={myShop?.id || null}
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
          onMapReady={handleMapReady}
          style={styles.fullMap}
          onShopPress={(shop) => navigation.navigate('ShopDetail', { shopId: shop.id })}
          showCallouts={true}
          selectedShopId={selectedShop?.id}
        />

        {/* Header flotante sobre el mapa */}
        <View style={styles.floatingHeader}>
          <TouchableOpacity
            style={styles.locationButton}
            onPress={() => {
              if (deviceLocation && mapRef.current) {
                mapRef.current.animateToRegion({
                  latitude: deviceLocation.coords.latitude,
                  longitude: deviceLocation.coords.longitude,
                  latitudeDelta: MAP_ZOOM.close,
                  longitudeDelta: MAP_ZOOM.close,
                }, MAP_ANIMATION_DURATION.normal);
              }
            }}
          >
            <Image
              source={require('../../assets/images/icon-ubicacion.png')}
              style={styles.locationIcon}
              resizeMode="contain"
            />
            <Text style={styles.locationText} numberOfLines={1}>
              {currentAddress || user?.city || user?.province || 'Ubicación'}
            </Text>
          </TouchableOpacity>
          {canAddToCart && (
            <TouchableOpacity
              style={styles.cartButton}
              onPress={() => navigation.navigate('Cart')}
            >
              <Ionicons name="cart-outline" size={24} color="#fff" />
              {getTotalItems() > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{`${getTotalItems()}`}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Buscador flotante removido */}

        {/* Botón Mi ubicación */}
        <TouchableOpacity
          style={styles.myLocationButton}
          onPress={async () => {
            // Si ya tenemos la ubicación, usarla directamente (sin delay)
            if (deviceLocation && mapRef.current) {
              mapRef.current.animateToRegion({
                latitude: deviceLocation.coords.latitude,
                longitude: deviceLocation.coords.longitude,
                latitudeDelta: MAP_ZOOM.close,
                longitudeDelta: MAP_ZOOM.close,
              }, MAP_ANIMATION_DURATION.normal);
            } else {
              // Solo obtener nueva ubicación si no la tenemos
              const location = await requestLocationPermission();
              if (location && mapRef.current) {
                mapRef.current.animateToRegion({
                  latitude: location.coords.latitude,
                  longitude: location.coords.longitude,
                  latitudeDelta: MAP_ZOOM.close,
                  longitudeDelta: MAP_ZOOM.close,
                }, MAP_ANIMATION_DURATION.normal);
              }
            }
          }}
          onLongPress={async () => {
            // Long press para actualizar ubicación manualmente
            if (updatingLocation) return;

            try {
              setUpdatingLocation(true);
              const location = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced, // Más rápido
              });
              setDeviceLocation(location);

              if (mapRef.current) {
                mapRef.current.animateToRegion({
                  latitude: location.coords.latitude,
                  longitude: location.coords.longitude,
                  latitudeDelta: MAP_ZOOM.close,
                  longitudeDelta: MAP_ZOOM.close,
                }, MAP_ANIMATION_DURATION.normal);
              }

              // Actualizar tiendas con nueva ubicación
              await fetchShops(location);
            } catch (error) {
              console.error('Error updating location:', error);
            } finally {
              setUpdatingLocation(false);
            }
          }}
          disabled={updatingLocation}
        >
          {updatingLocation ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="locate" size={22} color={COLORS.primary} />
          )}
        </TouchableOpacity>
      </View>

      {/* Banner Overlay Flotante */}
      {mapBanners.length > 0 && !bannerDismissed && (
        <View style={styles.bannerOverlay}>
          {/* Close button */}
          <TouchableOpacity
            style={styles.bannerCloseButton}
            onPress={() => setBannerDismissed(true)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={18} color="#666" />
          </TouchableOpacity>

          <ScrollView
            ref={bannerScrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleMapBannerScroll}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={MAP_BANNER_SNAP}
            snapToAlignment="center"
          >
            {mapBanners.map((banner) => (
              <TouchableOpacity
                key={banner.id}
                activeOpacity={banner.shopId || banner.linkUrl ? 0.8 : 1}
                onPress={() => handleMapBannerPress(banner)}
                style={styles.mapBannerItem}
              >
                {banner.imageUrl ? (
                  <ImageBackground
                    source={{ uri: banner.imageUrl }}
                    style={styles.mapBannerImage}
                    imageStyle={{ borderRadius: 12 }}
                  >
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.6)']}
                      style={styles.mapBannerGradient}
                    >
                      <Text style={styles.mapBannerTitle} numberOfLines={1}>
                        {banner.title}
                      </Text>
                      {banner.shop?.name && (
                        <View style={styles.mapBannerShopRow}>
                          <Ionicons name="storefront" size={10} color="#fff" />
                          <Text style={styles.mapBannerShopName} numberOfLines={1}>
                            {banner.shop.name}
                          </Text>
                        </View>
                      )}
                    </LinearGradient>
                  </ImageBackground>
                ) : (
                  <View style={[styles.mapBannerImage, { backgroundColor: COLORS.primary, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 16 }]}>
                    <Text style={styles.mapBannerTitle} numberOfLines={1}>
                      {banner.title}
                    </Text>
                    {banner.description && (
                      <Text style={styles.mapBannerDescription} numberOfLines={1}>
                        {banner.description}
                      </Text>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Pagination dots */}
          {mapBanners.length > 1 && (
            <View style={styles.mapBannerPagination}>
              {mapBanners.map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.mapBannerDot,
                    index === currentBannerIndex && styles.mapBannerDotActive,
                  ]}
                />
              ))}
            </View>
          )}
        </View>
      )}

      {/* Bottom Sheet Deslizable */}
      <Animated.View
        style={[
          styles.bottomSheet,
          { height: bottomSheetHeight }
        ]}
      >
        {/* Handle para arrastrar */}
        <View {...panResponder.panHandlers} style={styles.sheetHandleContainer}>
          <View style={styles.sheetHandle} />
        </View>

        <TouchableOpacity
          style={styles.sheetHeader}
          onPress={toggleBottomSheet}
          activeOpacity={0.7}
        >
          <View style={styles.sheetTitleContainer}>
            <Text style={styles.sheetTitle}>{isRetailer ? 'Distribuidoras cerca tuyo' : 'Tiendas Cerca tuyo'}</Text>
            <Text style={styles.sheetSubtitle}>
              {shopsLoading ? 'Cargando...' : `${shops.length} ${isRetailer ? 'distribuidoras encontradas' : 'tiendas encontradas'}`}
            </Text>
          </View>
          <Ionicons
            name={sheetPosition === 'max' ? 'chevron-down' : 'chevron-up'}
            size={24}
            color={COLORS.gray}
          />
        </TouchableOpacity>

        {shopsLoading ? (
          <View style={styles.noLocationContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.noLocationText}>Cargando tiendas...</Text>
          </View>
        ) : shops.length === 0 ? (
          <View style={styles.noLocationContainer}>
            <Ionicons name="storefront-outline" size={48} color="#999" />
            <Text style={styles.noLocationText}>
              {isRetailer ? 'No hay distribuidoras disponibles en este momento' : 'No hay tiendas disponibles en este momento'}
            </Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.shopsListVertical}
            scrollEnabled={sheetPosition !== 'min'}
          >
            {allShops.map((shop) => (
              <ShopCardVertical
                key={shop.id}
                shop={shop}
                isSelected={selectedShop?.id === shop.id}
                isMyShop={myShop?.id === shop.id}
                onPress={() => centerOnShop(shop)}
                onNavigate={() => navigation.navigate('ShopDetail', { shopId: shop.id })}
              />
            ))}
          </ScrollView>
        )}
      </Animated.View>
    </View>
  );
};

interface ShopCardVerticalProps {
  shop: ShopWithDistance;
  isSelected: boolean;
  isMyShop?: boolean;
  onPress: () => void;
  onNavigate: () => void;
}

const ShopCardVertical: React.FC<ShopCardVerticalProps> = ({ shop, isSelected, isMyShop = false, onPress, onNavigate }) => {
  return (
    <TouchableOpacity
      style={[styles.shopCardVertical, isSelected && styles.shopCardVerticalSelected, isMyShop && styles.shopCardVerticalMyShop]}
      onPress={onPress}
      onLongPress={onNavigate}
    >
      <View style={styles.shopLogoContainerVertical}>
        {shop.logo ? (
          <Image source={{ uri: shop.logo }} style={styles.shopLogoVertical} resizeMode="cover" />
        ) : (
          <View style={styles.shopLogoPlaceholder}>
            <Ionicons name={isMyShop ? 'home' : 'storefront'} size={24} color={isMyShop ? '#4285F4' : COLORS.primary} />
          </View>
        )}
      </View>
      <View style={styles.shopInfoVertical}>
        <View style={styles.shopNameRow}>
          <Text style={styles.shopNameVertical} numberOfLines={1}>
            {shop.name}
          </Text>
          {isMyShop && (
            <View style={styles.myShopBadge}>
              <Text style={styles.myShopBadgeText}>Mi tienda</Text>
            </View>
          )}
        </View>
        <Text style={styles.shopTypeVertical} numberOfLines={1}>
          {shop.type === 'retailer' ? 'Minorista' : 'Mayorista'}
        </Text>
        {!isMyShop && (
          <View style={styles.shopMetaRow}>
            <View style={styles.distanceBadge}>
              <Ionicons name="location-outline" size={14} color={COLORS.primary} />
              <Text style={styles.distanceTextVertical}>
                {shop.distance !== undefined ? `${shop.distance} km` : 'N/A'}
              </Text>
            </View>
          </View>
        )}
      </View>
      <TouchableOpacity style={styles.navigateButton} onPress={onNavigate}>
        <Ionicons name="chevron-forward" size={24} color={COLORS.gray} />
      </TouchableOpacity>
    </TouchableOpacity>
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
    backgroundColor: '#F5F5F5',
  },
  // Mapa a pantalla completa
  fullMapContainer: {
    flex: 1,
    position: 'relative',
  },
  fullMap: {
    ...StyleSheet.absoluteFillObject,
  },
  // Header flotante
  floatingHeader: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 6,
    maxWidth: '70%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  locationIcon: {
    width: 18,
    height: 18,
    tintColor: '#fff',
  },
  locationText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cartButton: {
    position: 'relative',
    backgroundColor: COLORS.primary,
    padding: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  cartBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  // Botón mi ubicación - Flotante sobre el mapa
  myLocationButton: {
    position: 'absolute',
    top: 110,
    right: 16,
    backgroundColor: '#fff',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 5,
  },
  // Banner Overlay
  bannerOverlay: {
    position: 'absolute',
    bottom: BOTTOM_SHEET_MID_HEIGHT + 12,
    left: 16,
    right: 16,
    zIndex: 15,
  },
  bannerCloseButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 3,
  },
  mapBannerItem: {
    width: SCREEN_WIDTH - 32,
    height: 100,
    marginRight: MAP_BANNER_GAP_CONST,
  },
  mapBannerImage: {
    width: '100%',
    height: '100%',
  },
  mapBannerGradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 12,
    borderRadius: 12,
  },
  mapBannerTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  mapBannerDescription: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 2,
  },
  mapBannerShopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  mapBannerShopName: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '600',
  },
  mapBannerPagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  mapBannerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  mapBannerDotActive: {
    width: 18,
    backgroundColor: COLORS.primary,
  },
  // Bottom Sheet
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
    overflow: 'hidden',
  },
  sheetHandleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  sheetHandle: {
    width: 40,
    height: 5,
    backgroundColor: '#DDD',
    borderRadius: 3,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  sheetTitleContainer: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  sheetSubtitle: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  noLocationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    paddingHorizontal: 40,
  },
  noLocationText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 20,
  },
  // Lista vertical de tiendas
  shopsListVertical: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  // ShopCard Vertical
  shopCardVertical: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#E8E8E8',
    alignItems: 'center',
  },
  shopCardVerticalSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#F0F9F6',
  },
  shopCardVerticalMyShop: {
    borderColor: '#4285F4',
    backgroundColor: '#EBF3FF',
  },
  shopLogoContainerVertical: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  shopLogoVertical: {
    width: 56,
    height: 56,
  },
  shopLogoPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#E8F5F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shopInfoVertical: {
    flex: 1,
    marginRight: 8,
  },
  shopNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  shopNameVertical: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    flexShrink: 1,
  },
  myShopBadge: {
    backgroundColor: '#4285F4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  myShopBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.white,
  },
  shopTypeVertical: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
  },
  shopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  distanceTextVertical: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '600',
  },
  navigateButton: {
    padding: 8,
  },
});

export default MapScreen;
