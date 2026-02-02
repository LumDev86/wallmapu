import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Shop } from '../types/product.types';
import { COLORS } from '../constants/colors';
import ImageWithFallback from './ImageWithFallback';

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
      <View style={styles.header}>
        <ImageWithFallback
          uri={shop.logo}
          style={styles.logo}
        />
        <View style={styles.headerInfo}>
          <Text style={styles.name} numberOfLines={1}>{shop.name}</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusBadge, isOpen ? styles.openBadge : styles.closedBadge]}>
              <View style={[styles.statusDot, isOpen ? styles.openDot : styles.closedDot]} />
              <Text style={[styles.statusText, isOpen ? styles.openText : styles.closedText]}>
                {isOpen ? 'Abierto' : 'Cerrado'}
              </Text>
            </View>
            {distance && (
              <View style={styles.distanceRow}>
                <Ionicons name="location-outline" size={13} color="#999" />
                <Text style={styles.distanceText}>{distance}</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {shop.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {shop.description}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.productCountRow}>
          <Ionicons name="cube-outline" size={14} color="#999" />
          <Text style={styles.productCountText}>{productCount} productos</Text>
        </View>
        <View style={styles.typeBadge}>
          <Text style={styles.typeText}>
            {shop.type === 'wholesaler' ? 'Mayorista' : 'Minorista'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    marginRight: 16,
    width: 250,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
  },
  headerInfo: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  distanceText: {
    fontSize: 12,
    color: '#999',
  },
  description: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  productCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  productCountText: {
    fontSize: 12,
    color: '#999',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: '#F0F9F6',
  },
  typeText: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '600',
  },
});
