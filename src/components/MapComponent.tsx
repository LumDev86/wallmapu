import React, { forwardRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import {
  FALLBACK_COORDINATES,
  MAP_ZOOM,
  CLEAN_MAP_STYLE,
  MARKER_COLORS,
  getMarkerColor
} from '../constants/map';
import { Shop } from '../types/product.types';
import ImageWithFallback from './ImageWithFallback';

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
  console.log('react-native-maps no disponible');
}

interface ShopWithDistance extends Shop {
  distance?: number;
  isOpenNow?: boolean;
}

interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface UserLocation {
  latitude: number;
  longitude: number;
}

interface MapComponentProps {
  shops: ShopWithDistance[];
  userLocation?: UserLocation | null;
  userRole?: 'client' | 'retailer' | 'wholesaler'; // Rol del usuario
  userHasShop?: boolean; // Si el usuario tiene tienda creada
  userShopCategory?: string; // Categoría de la tienda del usuario (si tiene)
  initialRegion?: MapRegion;
  region?: MapRegion; // Region controlada (fuerza el zoom/posición)
  style?: any;
  onShopPress?: (shop: ShopWithDistance) => void;
  onMapPress?: () => void;
  onRegionChangeComplete?: (region: MapRegion) => void;
  onMapReady?: () => void;
  showCallouts?: boolean;
  selectedShopId?: string | null;
  myShopId?: string | null;
  scrollEnabled?: boolean;
  zoomEnabled?: boolean;
  pitchEnabled?: boolean;
  rotateEnabled?: boolean;
}

const MapComponent = forwardRef<any, MapComponentProps>(({
  shops,
  userLocation,
  userRole = 'client',
  userHasShop = false,
  userShopCategory,
  initialRegion,
  region,
  style,
  onShopPress,
  onMapPress,
  onRegionChangeComplete,
  onMapReady,
  showCallouts = true,
  selectedShopId,
  myShopId = null,
  scrollEnabled = true,
  zoomEnabled = true,
  pitchEnabled = true,
  rotateEnabled = true,
}, ref) => {

  // El usuario es dueño de tienda solo si tiene una tienda creada
  // Un comerciante sin tienda debe ver su ubicación como usuario normal
  const isShopOwner = userHasShop;
  const userMarkerColor = isShopOwner
    ? getMarkerColor(userShopCategory, true)
    : MARKER_COLORS.user;

  const defaultRegion: MapRegion = {
    latitude: userLocation?.latitude || FALLBACK_COORDINATES.latitude,
    longitude: userLocation?.longitude || FALLBACK_COORDINATES.longitude,
    latitudeDelta: MAP_ZOOM.default,
    longitudeDelta: MAP_ZOOM.default,
  };

  if (!MapView) {
    return (
      <View style={[styles.placeholder, style]}>
        <Ionicons name="map-outline" size={48} color={COLORS.primary} />
        <Text style={styles.placeholderText}>
          Mapa disponible en build nativo
        </Text>
      </View>
    );
  }

  return (
    <MapView
      ref={ref}
      provider={PROVIDER_GOOGLE}
      style={[styles.map, style]}
      initialRegion={initialRegion || defaultRegion}
      region={region}
      onRegionChangeComplete={onRegionChangeComplete}
      scrollEnabled={scrollEnabled}
      zoomEnabled={zoomEnabled}
      rotateEnabled={rotateEnabled}
      pitchEnabled={pitchEnabled}
      showsPointsOfInterest={false}
      showsBuildings={false}
      showsTraffic={false}
      showsIndoors={false}
      showsMyLocationButton={false}
      showsCompass={false}
      toolbarEnabled={false}
      mapType="standard"
      customMapStyle={CLEAN_MAP_STYLE}
      onMapReady={onMapReady}
      onPress={onMapPress}
    >
      {/* Marcador de ubicación del usuario */}
      {userLocation && (
        <Marker
          coordinate={{
            latitude: userLocation.latitude,
            longitude: userLocation.longitude,
          }}
          title={isShopOwner ? "Mi tienda" : "Tu ubicación"}
          anchor={{ x: 0.5, y: 1 }}
        >
          <View style={styles.userMarkerContainer}>
            <View style={[styles.userMarker, { backgroundColor: userMarkerColor }]}>
              <Ionicons
                name={isShopOwner ? "storefront" : "person"}
                size={16}
                color={COLORS.white}
              />
            </View>
            <View style={[styles.userMarkerTail, { borderTopColor: userMarkerColor }]} />
          </View>
        </Marker>
      )}

      {/* Marcadores de tiendas */}
      {shops.map((shop) => {
        if (!shop.latitude || !shop.longitude) return null;

        const lat = typeof shop.latitude === 'string' ? parseFloat(shop.latitude) : shop.latitude;
        const lng = typeof shop.longitude === 'string' ? parseFloat(shop.longitude) : shop.longitude;

        if (isNaN(lat) || isNaN(lng)) return null;

        const isSelected = selectedShopId === shop.id;
        const isMyShop = myShopId === shop.id;
        const markerColor = isMyShop ? '#4285F4' : getMarkerColor(shop.category, shop.isOpenNow !== false);

        return (
          <Marker
            key={shop.id}
            coordinate={{ latitude: lat, longitude: lng }}
            onPress={() => onShopPress?.(shop)}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={styles.shopMarkerContainer}>
              <View style={[
                styles.shopMarker,
                { backgroundColor: isSelected ? MARKER_COLORS.selected : markerColor },
                isSelected && styles.shopMarkerSelected,
                isMyShop && styles.myShopMarker,
              ]}>
                <Ionicons
                  name={isMyShop ? 'home' : 'storefront'}
                  size={isSelected || isMyShop ? 18 : 14}
                  color={COLORS.white}
                />
              </View>
              <View style={[
                styles.shopMarkerTail,
                { borderTopColor: isSelected ? MARKER_COLORS.selected : markerColor },
              ]} />
            </View>

            {showCallouts && (
              <Callout tooltip onPress={() => onShopPress?.(shop)}>
                <View style={styles.calloutContainer}>
                  <View style={styles.calloutContent}>
                    <ImageWithFallback
                      uri={shop.logo}
                      style={styles.calloutLogo}
                    />
                    <View style={styles.calloutInfo}>
                      <Text style={styles.calloutName} numberOfLines={1}>
                        {isMyShop ? 'Mi tienda' : shop.name}
                      </Text>
                      <Text style={styles.calloutType}>
                        {isMyShop ? shop.name : (shop.type === 'retailer' ? 'Minorista' : 'Mayorista')}
                      </Text>
                      {shop.distance !== undefined && (
                        <Text style={styles.calloutDistance}>
                          {shop.distance < 1
                            ? `${Math.round(shop.distance * 1000)}m`
                            : `${shop.distance.toFixed(1)}km`}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
                  </View>
                </View>
              </Callout>
            )}
          </Marker>
        );
      })}
    </MapView>
  );
});

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
  },
  placeholderText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
  },
  // Marcador de usuario
  userMarkerContainer: {
    alignItems: 'center',
  },
  userMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4285F4', // Azul estilo Google Maps
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  userMarkerTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#4285F4', // Azul estilo Google Maps
    marginTop: -2,
  },
  // Marcador de tienda
  shopMarkerContainer: {
    alignItems: 'center',
  },
  shopMarker: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  shopMarkerSelected: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
  },
  myShopMarker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  shopMarkerTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -2,
  },
  // Callout
  calloutContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    minWidth: 200,
    maxWidth: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  calloutContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calloutLogo: {
    width: 44,
    height: 44,
    borderRadius: 8,
    marginRight: 10,
  },
  calloutInfo: {
    flex: 1,
  },
  calloutName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  calloutType: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 2,
  },
  calloutDistance: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
});

export default MapComponent;
