import React, { useEffect, useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { MainStackNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ToastAndroid,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { productService, cartService } from '../services/api';
import { Product } from '../types/product.types';
import { COLORS } from '../constants/colors';
import { getProductDisplayPrice } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ImageWithFallback from '../components/ImageWithFallback';
import { screenWidth as width, moderateScale as ms, scale as s } from '../utils/responsive';

interface ProductDetailScreenProps {
  navigation: MainStackNavigationProp<any>;
  route: any;
}

const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({ navigation, route }) => {
  const { productId } = route.params;
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const insets = useSafeAreaInsets();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);

  // Cualquier usuario logueado puede comprar, excepto mayoristas (solo venden)
  const canAddToCart = !!user && user.role !== 'wholesaler';
  console.log('[ProductDetail] user.role:', user?.role, 'canAddToCart:', canAddToCart);

  useEffect(() => {
    fetchProduct();
  }, [productId]);

  // Refrescar producto cuando vuelve a la pantalla (después de editar)
  useFocusEffect(
    useCallback(() => {
      fetchProduct();
    }, [productId])
  );

  const fetchProduct = async () => {
    try {
      setLoading(true);
      const response = await productService.getById(productId);
      setProduct(response);
    } catch (error: any) {
      if (error.response?.status === 404) {
        Alert.alert(
          'Producto no disponible',
          'Este producto ya no está disponible.',
          [{ text: 'Volver', onPress: () => navigation.goBack() }]
        );
      } else {
        const errorMessage = error.response?.data?.message || error.message || 'No se pudo cargar el producto';
        Alert.alert(
          'Error',
          `No se pudo cargar el producto.\n\n${errorMessage}`,
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async () => {
    if (!product) return;

    try {
      setAddingToCart(true);
      await cartService.addToCart({
        productId: product.id,
        quantity: 1,
      });

      // Refrescar el contador del carrito
      await refreshCart();

      Alert.alert(
        'Agregado al carrito',
        `${product.name} se agregó correctamente al carrito`,
        [
          { text: 'Seguir comprando', style: 'cancel' },
          {
            text: 'Ver carrito',
            onPress: () => navigation.navigate('Cart'),
          },
        ]
      );
    } catch (error: any) {

      // Verificar si es error de tienda diferente
      if (error.response?.data?.data?.code === 'DIFFERENT_SHOP') {
        const { existingShopName, newShopName } = error.response.data.data;

        Alert.alert(
          'Carrito de otra tienda',
          `Ya tienes productos de "${existingShopName}" en tu carrito.\n\n` +
          `Para agregar productos de "${newShopName}", debes vaciar tu carrito actual.\n\n` +
          `¿Deseas vaciar el carrito y agregar este producto?`,
          [
            {
              text: 'Cancelar',
              style: 'cancel',
            },
            {
              text: 'Vaciar y agregar',
              style: 'destructive',
              onPress: async () => {
                try {
                  setAddingToCart(true);

                  // Vaciar carrito
                  await cartService.clearCart();

                  // Agregar nuevo producto
                  await cartService.addToCart({
                    productId: product.id,
                    quantity: 1,
                  });

                  // Refrescar el contador del carrito
                  await refreshCart();

                  Alert.alert(
                    'Éxito',
                    `${product.name} se agregó correctamente al carrito`,
                    [
                      { text: 'Seguir comprando', style: 'cancel' },
                      {
                        text: 'Ver carrito',
                        onPress: () => navigation.navigate('Cart'),
                      },
                    ]
                  );
                } catch (clearError: any) {
                  const errorMessage = clearError.response?.data?.message || 'No se pudo procesar la operación';
                  Alert.alert('Error', errorMessage);
                } finally {
                  setAddingToCart(false);
                }
              },
            },
          ]
        );
      } else {
        // Otros errores
        const errorMessage = error.response?.data?.message || 'No se pudo agregar el producto al carrito';
        Alert.alert('Error', errorMessage);
      }
    } finally {
      setAddingToCart(false);
    }
  };

  const handleContactShop = () => {
    if (!product?.shop) return;
    const phone = product.shop.phone?.replace(/\D/g, '');
    if (!phone) {
      Alert.alert('Sin teléfono', 'Esta tienda no tiene número de teléfono registrado.');
      return;
    }
    const message = `Hola! Me interesa el producto "${product.name}" que vi en Wallmapu.`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'No se pudo abrir WhatsApp.');
    });
  };

  const handleEditProduct = () => {
    if (product) {
      navigation.navigate('EditProduct', { productId: product.id });
    }
  };

  const handleDeleteProduct = () => {
    if (!product) return;

    Alert.alert(
      'Eliminar Producto',
      `¿Estás seguro de que deseas eliminar "${product.name}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await productService.delete(product.id);
              Alert.alert(
                'Eliminado',
                'El producto se eliminó correctamente',
                [
                  {
                    text: 'OK',
                    onPress: () => navigation.goBack(),
                  },
                ]
              );
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.message || 'No se pudo eliminar el producto');
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // Verificar si el usuario actual es dueño del producto
  const isOwner = user && product?.shop?.owner?.id === user.id;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Producto no encontrado</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        {isOwner ? (
          <View style={styles.ownerActions}>
            <TouchableOpacity style={styles.editButton} onPress={handleEditProduct}>
              <Ionicons name="create-outline" size={24} color={COLORS.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteProduct}>
              <Ionicons name="trash-outline" size={24} color={COLORS.error} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.favoriteButton}>
            <Ionicons name="heart-outline" size={24} color={COLORS.text} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        {/* Imágenes */}
        <View style={styles.imageContainer}>
          <ImageWithFallback
            uri={product.images[selectedImage]}
            style={styles.mainImage}
            resizeMode="contain"
          />

          {product.images.length > 1 && (
            <ScrollView horizontal style={styles.thumbnailContainer} showsHorizontalScrollIndicator={false}>
              {product.images.map((img, index) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => setSelectedImage(index)}
                  style={[
                    styles.thumbnail,
                    selectedImage === index && styles.selectedThumbnail,
                  ]}
                >
                  <Image source={{ uri: img }} style={styles.thumbnailImage} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Información del producto */}
        <View style={styles.contentContainer}>
          {/* Título y marca */}
          <View style={styles.titleContainer}>
            <Text style={styles.brand}>{product.brand}</Text>
            <Text style={styles.title}>{product.name}</Text>
          </View>

          {/* Precio */}
          <View style={styles.priceContainer}>
            {(() => {
              const { mainPrice, suggestedPrice } = getProductDisplayPrice(product);
              return (
                <View>
                  <Text style={styles.price}>{mainPrice}</Text>
                  {suggestedPrice && (
                    <Text style={styles.suggestedPrice}>PVP sugerido {suggestedPrice}</Text>
                  )}
                </View>
              );
            })()}
            <View style={styles.stockBadge}>
              <Ionicons
                name={product.stock > 0 ? 'checkmark-circle' : 'close-circle'}
                size={16}
                color={product.stock > 0 ? '#4CAF50' : '#FF3B30'}
              />
              <Text style={[
                styles.stockText,
                { color: product.stock > 0 ? '#4CAF50' : '#FF3B30' }
              ]}>
                {product.stock > 0 ? `${product.stock} disponibles` : 'Sin stock'}
              </Text>
            </View>
          </View>

          {/* Descripción */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Descripción</Text>
            <Text style={styles.description}>{product.description || 'Sin descripción disponible'}</Text>
          </View>

          {/* Información del producto */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Información del Producto</Text>
            {product.shopCode && product.productCode && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Código:</Text>
                <Text style={styles.infoValue}>{product.shopCode}-{product.productCode}</Text>
              </View>
            )}
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>SKU:</Text>
              <Text style={styles.infoValue}>{product.sku || 'N/A'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Código de barras:</Text>
              <Text style={styles.infoValue}>{product.barcode || 'N/A'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Categoría:</Text>
              <Text style={styles.infoValue}>{product.category?.name || 'N/A'}</Text>
            </View>
          </View>

          {/* Información de la tienda */}
          {product.shop && (
            <TouchableOpacity
              style={styles.shopContainer}
              onPress={() => navigation.navigate('ShopDetail', { shopId: product.shop.id })}
            >
              <View style={styles.shopInfo}>
                <ImageWithFallback
                  uri={product.shop.logo}
                  style={styles.shopLogo}
                />
                <View style={styles.shopDetails}>
                  <Text style={styles.shopName}>{product.shop.name}</Text>
                  <Text style={styles.shopType}>
                    {product.shop.type === 'retailer' ? 'Minorista' : 'Mayorista'}
                  </Text>
                  <Text style={styles.shopAddress}>{product.shop.address}</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={24} color={COLORS.gray} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Footer con botones - Solo visible si NO es el dueño */}
      {!isOwner && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {canAddToCart ? (
            <TouchableOpacity
              style={[
                styles.addButton,
                { flex: 1 },
                (product.stock === 0 || addingToCart) && styles.disabledButton
              ]}
              onPress={handleAddToCart}
              disabled={product.stock === 0 || addingToCart}
            >
              {addingToCart ? (
                <>
                  <ActivityIndicator size="small" color={COLORS.white} />
                  <Text style={styles.addButtonText}>Agregando...</Text>
                </>
              ) : product.stock === 0 ? (
                <>
                  <Ionicons name="close-circle-outline" size={20} color={COLORS.white} />
                  <Text style={styles.addButtonText}>Sin stock</Text>
                </>
              ) : (
                <>
                  <Ionicons name="cart-outline" size={20} color={COLORS.white} />
                  <Text style={styles.addButtonText}>Agregar al Carrito</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.contactButton, { flex: 1 }]}
              onPress={handleContactShop}
            >
              <Ionicons name="logo-whatsapp" size={20} color={COLORS.primary} />
              <Text style={styles.contactButtonText}>Contactar por WhatsApp</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 10,
    backgroundColor: COLORS.white,
  },
  backButton: {
    padding: 8,
  },
  favoriteButton: {
    padding: 8,
  },
  ownerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  editButton: {
    padding: 8,
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
  },
  deleteButton: {
    padding: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
  },
  imageContainer: {
    backgroundColor: '#F5F5F5',
    paddingVertical: 20,
    alignItems: 'center',
  },
  mainImage: {
    width: width * 0.7,
    height: 250,
  },
  thumbnailContainer: {
    paddingHorizontal: 16,
    marginTop: 10,
  },
  thumbnail: {
    width: 60,
    height: 60,
    marginRight: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  selectedThumbnail: {
    borderColor: COLORS.primary,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  contentContainer: {
    padding: 16,
  },
  titleContainer: {
    marginBottom: 12,
  },
  brand: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  price: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  suggestedPrice: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stockText: {
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    color: COLORS.gray,
    lineHeight: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  infoLabel: {
    fontSize: 14,
    color: COLORS.gray,
  },
  infoValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  shopContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F8F8',
    padding: 12,
    borderRadius: 12,
    marginTop: 10,
  },
  shopInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  shopLogo: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  shopDetails: {
    flex: 1,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  shopType: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 2,
  },
  shopAddress: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    gap: 12,
  },
  contactButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.primary,
    gap: 6,
  },
  contactButtonFullWidth: {
    flex: 1,
  },
  contactButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  addButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    gap: 6,
  },
  disabledButton: {
    backgroundColor: COLORS.gray,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default ProductDetailScreen;
