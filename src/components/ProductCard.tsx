import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '../types/product.types';
import { COLORS } from '../constants/colors';
import ImageWithFallback from './ImageWithFallback';
import { getProductDisplayPrice } from '../utils/formatters';

interface ProductCardProps {
  product: Product;
  onPress: () => void;
  onAddToCart?: () => void;
  showShopName?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  onAddToCart,
  showShopName = false
}) => {
  const handleAddToCart = (e: any) => {
    e.stopPropagation();
    if (onAddToCart && product.stock > 0) {
      onAddToCart();
    }
  };

  const { mainPrice, suggestedPrice } = getProductDisplayPrice(product);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <ImageWithFallback
        uri={product.images?.[0]}
        style={styles.image}
        resizeMode="cover"
      />
      {product.stock <= 0 && (
        <View style={styles.outOfStockBadge}>
          <Text style={styles.outOfStockText}>Agotado</Text>
        </View>
      )}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
        {product.shopCode && product.productCode && (
          <Text style={styles.productCode}>{product.shopCode}-{product.productCode}</Text>
        )}
        {showShopName && product.shop?.name && (
          <Text style={styles.shopName} numberOfLines={1}>{product.shop.name}</Text>
        )}
        {product.brand && (
          <Text style={styles.brand} numberOfLines={1}>{product.brand}</Text>
        )}
        <View style={styles.priceContainer}>
          <View>
            <Text style={styles.price}>{mainPrice}</Text>
            {suggestedPrice && (
              <Text style={styles.suggestedPrice}>PVP sug. {suggestedPrice}</Text>
            )}
          </View>
          {onAddToCart && (
            product.stock > 0 ? (
              <TouchableOpacity
                style={styles.addButton}
                onPress={handleAddToCart}
              >
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            ) : (
              <View style={[styles.addButton, styles.addButtonDisabled]}>
                <Ionicons name="close" size={16} color="#999" />
              </View>
            )
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginRight: 16,
    width: 160,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 120,
    backgroundColor: '#f0f0f0',
  },
  outOfStockBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    zIndex: 1,
  },
  outOfStockText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  info: {
    padding: 12,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  shopName: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
  },
  productCode: {
    fontSize: 10,
    color: '#999',
    marginBottom: 2,
  },
  brand: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  suggestedPrice: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
  },
});
