import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Shop } from '../types/product.types';
import { COLORS } from '../constants/colors';
import { MARKER_COLORS } from '../constants/map';
import ImageWithFallback from './ImageWithFallback';

const CATEGORY_LABELS: Record<string, { label: string; icon: string }> = {
  petshop: { label: 'Pet Shop', icon: 'storefront-outline' },
  forrajeria: { label: 'Forrajería', icon: 'leaf-outline' },
  veterinaria: { label: 'Veterinaria', icon: 'medkit-outline' },
  peluqueria: { label: 'Peluquería', icon: 'cut-outline' },
  servicios: { label: 'Servicios', icon: 'construct-outline' },
  distribuidor: { label: 'Distribuidor', icon: 'cube-outline' },
};

interface NearbyShopCardProps {
  shop: Shop;
  onPress: () => void;
  distance?: string;
  productCount?: number;
}

export const NearbyShopCard: React.FC<NearbyShopCardProps> = ({
  shop,
  onPress,
  distance,
  productCount = 0,
}) => {
  const isOpen = shop.isOpenNow === true;

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={styles.iconContainer}>
        <ImageWithFallback
          uri={shop.logo}
          style={styles.icon}
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>
          {shop.name}
        </Text>

        {shop.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {shop.description}
          </Text>
        ) : null}

        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, isOpen ? styles.openBadge : styles.closedBadge]}>
            <View style={[styles.statusDot, isOpen ? styles.openDot : styles.closedDot]} />
            <Text style={[styles.statusText, isOpen ? styles.openText : styles.closedText]}>
              {isOpen ? 'Abierto' : 'Cerrado'}
            </Text>
          </View>
        </View>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={16} color="#666" />
          <Text style={styles.distance}>{distance ?? '—'}</Text>
        </View>

        <Text style={styles.productCount}>{`+${productCount} Productos`}</Text>

        {shop.category && CATEGORY_LABELS[shop.category] && (
          <View style={[styles.categoryBadge, { backgroundColor: (MARKER_COLORS[shop.category as keyof typeof MARKER_COLORS] || MARKER_COLORS.default) + '15' }]}>
            <Ionicons
              name={CATEGORY_LABELS[shop.category].icon as any}
              size={13}
              color={MARKER_COLORS[shop.category as keyof typeof MARKER_COLORS] || MARKER_COLORS.default}
            />
            <Text style={[styles.categoryText, { color: MARKER_COLORS[shop.category as keyof typeof MARKER_COLORS] || MARKER_COLORS.default }]}>
              {CATEGORY_LABELS[shop.category].label}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginRight: 16,
    width: 240,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  iconContainer: {
    width: 80,
    height: 80,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    alignSelf: 'center',
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  icon: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  content: {
    gap: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    textAlign: 'left',
  },
  description: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  openBadge: {
    backgroundColor: '#E8F5E9',
  },
  closedBadge: {
    backgroundColor: '#FFEBEE',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  openDot: {
    backgroundColor: '#4CAF50',
  },
  closedDot: {
    backgroundColor: '#F44336',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  openText: {
    color: '#4CAF50',
  },
  closedText: {
    color: '#F44336',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  distance: {
    fontSize: 13,
    color: '#666',
  },
  productCount: {
    fontSize: 13,
    color: '#999',
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
