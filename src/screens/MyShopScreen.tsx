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
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { shopService, productService, subscriptionService } from '../services/api';
import { Shop, Product } from '../types/product.types';
import { Subscription } from '../types/subscription.types';
import { COLORS } from '../constants/colors';
import ImageWithFallback from '../components/ImageWithFallback';
import HomeHeader from '../components/HomeHeader';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getProductDisplayPrice } from '../utils/formatters';

interface MyShopScreenProps {
  navigation: MainStackNavigationProp<any>;
  route?: {
    params?: {
      refresh?: number;
    };
  };
}

const MyShopScreen: React.FC<MyShopScreenProps> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { getTotalItems } = useCart();
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasShop, setHasShop] = useState<boolean | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  // Verificar si tiene suscripción activa
  const hasActiveSubscription = subscription?.status === 'active';
  // Planes que permiten estadísticas avanzadas
  const advancedPlans = ['advanced', 'premium', 'wholesaler'];
  const hasAdvancedStats = hasActiveSubscription && advancedPlans.includes(subscription?.plan || '');
  // Solo mayoristas pueden solicitar banner
  const isWholesaler = user?.role === 'wholesaler';
  const canRequestBanner = isWholesaler && hasAdvancedStats;

  // Handler para solicitar banner
  const handleRequestBanner = () => {
    if (!hasActiveSubscription) {
      Alert.alert(
        'Suscripción requerida',
        'Necesitas una suscripción activa para solicitar un banner publicitario.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ver planes', onPress: () => navigation.navigate('Subscription') },
        ]
      );
      return;
    }
    if (!canRequestBanner) {
      Alert.alert(
        'Plan Avanzado requerido',
        'Necesitas el plan Avanzado o superior para solicitar banners destacados. ¿Deseas actualizar tu plan?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Actualizar plan', onPress: () => navigation.navigate('Subscription') },
        ]
      );
      return;
    }
    navigation.navigate('RequestBanner');
  };

  // Fetch productos
  const fetchProducts = useCallback(async (shopId: string) => {
    try {
      const response = await productService.getByShop(shopId, { page: 1, limit: 5, includeInactive: true });
      setProducts(response.data);
      setTotalProducts(response.pagination?.total || response.data.length);
    } catch (error) {
      console.error('Error fetching products:', error);
      setTotalProducts(0);
    }
  }, []);

  // Fetch suscripción
  const fetchSubscription = useCallback(async (shopId: string) => {
    try {
      const response = await subscriptionService.getByShop(shopId);
      setSubscription(response);
    } catch (error: any) {
      setSubscription(null);
    }
  }, []);

  // Fetch tienda
  const fetchMyShop = useCallback(async () => {
    try {
      setLoading(true);
      const response = await shopService.getMyShop();
      setShop(response);
      setHasShop(true);
      fetchProducts(response.id);
      fetchSubscription(response.id);
    } catch (error: any) {
      const status = error.response?.status;
      if (status === 404) {
        // Usuario no tiene tienda aún - es un caso esperado, no un error
        setHasShop(false);
      } else {
        // Solo loguear errores inesperados
        console.error('Error fetching my shop:', error);
      }
    } finally {
      setLoading(false);
    }
  }, [fetchProducts, fetchSubscription]);

  // Refrescar cuando la pantalla vuelve al foco
  useFocusEffect(
    useCallback(() => {
      fetchMyShop();
    }, [fetchMyShop])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMyShop();
    setRefreshing(false);
  }, [fetchMyShop]);

  const getShopStatusInfo = () => {
    if (!shop) return null;

    const statusMap: Record<string, { label: string; color: string; icon: string }> = {
      'active': { label: 'Activa', color: '#4CAF50', icon: 'checkmark-circle' },
      'pending_payment': { label: 'Pendiente de pago', color: '#FF9800', icon: 'time' },
      'expired': { label: 'Suscripción expirada', color: '#F44336', icon: 'alert-circle' },
      'suspended': { label: 'Suspendida', color: '#F44336', icon: 'ban' },
    };

    return statusMap[shop.status] || statusMap['pending_payment'];
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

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
          userType="vendor"
          userName={user?.name?.split(' ')[0] || 'Usuario'}
          userRole={user?.role as 'retailer' | 'wholesaler'}
          cartItemCount={getTotalItems()}
          onCartPress={() => navigation.navigate('Cart')}
          navigation={navigation}
        />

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
        {hasShop === true && shop && (
          <>
            {/* Card de estado de la tienda */}
            <View style={styles.shopStatusCard}>
              <View style={styles.shopStatusHeader}>
                <View style={styles.shopLogoContainer}>
                  {shop.logo ? (
                    <Image source={{ uri: shop.logo }} style={styles.shopLogo} />
                  ) : (
                    <View style={styles.shopLogoPlaceholder}>
                      <Ionicons name="storefront" size={28} color={COLORS.primary} />
                    </View>
                  )}
                </View>
                <View style={styles.shopInfoContainer}>
                  <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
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
                    shopId: shop.id,
                    shopName: shop.name,
                    title: 'Mis Productos',
                    shopType: shop.type,
                  })}
                >
                  <Ionicons name="chevron-forward" size={24} color={COLORS.gray} />
                </TouchableOpacity>
              </View>

              {/* Alerta si necesita suscripción */}
              {shop.status !== 'active' && (
                <TouchableOpacity
                  style={styles.subscriptionAlert}
                  onPress={() => navigation.navigate('Subscription')}
                >
                  <Ionicons name="warning" size={20} color="#FF9800" />
                  <Text style={styles.subscriptionAlertText}>
                    {shop.status === 'pending_payment'
                      ? 'Suscríbete para aparecer en el mapa'
                      : 'Renueva tu suscripción para seguir visible'}
                  </Text>
                  <Ionicons name="chevron-forward" size={20} color="#FF9800" />
                </TouchableOpacity>
              )}

              {/* Código único de tienda */}
              {shop.shopCode && hasActiveSubscription && (
                <View style={styles.shopCodeBanner}>
                  <View style={styles.shopCodeBannerLeft}>
                    <Ionicons name="qr-code" size={24} color={COLORS.primary} />
                    <View style={styles.shopCodeBannerText}>
                      <Text style={styles.shopCodeBannerLabel}>Código de Tienda</Text>
                      <Text style={styles.shopCodeBannerValue}>{shop.shopCode}</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* Estadísticas rápidas */}
            <View style={styles.vendorStatsSection}>
              <Text style={styles.sectionTitle}>Resumen</Text>
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Ionicons name="cube-outline" size={28} color={COLORS.primary} />
                  <Text style={styles.statNumber}>{totalProducts}</Text>
                  <Text style={styles.statLabel}>Productos</Text>
                </View>
                {/* Estadísticas avanzadas - Plan Avanzado o superior */}
                {canRequestBanner ? (
                  <>
                    <View style={styles.statCard}>
                      <Ionicons name="eye-outline" size={28} color={COLORS.primary} />
                      <Text style={styles.statNumber}>{shop.clickCount || 0}</Text>
                      <Text style={styles.statLabel}>Visitas</Text>
                    </View>
                    <View style={styles.statCard}>
                      <Ionicons name="star-outline" size={28} color={COLORS.primary} />
                      <Text style={styles.statNumber}>
                        {shop.averageRating ? shop.averageRating.toFixed(1) : '-'}
                      </Text>
                      <Text style={styles.statLabel}>
                        Rating {shop.reviewCount ? `(${shop.reviewCount})` : ''}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={[styles.statCard, styles.statCardLocked]}
                      onPress={() => navigation.navigate('Subscription')}
                    >
                      <View style={styles.statLockIcon}>
                        <Ionicons name="lock-closed" size={16} color={COLORS.white} />
                      </View>
                      <Ionicons name="eye-outline" size={28} color={COLORS.gray} />
                      <Text style={[styles.statNumber, styles.statNumberLocked]}>--</Text>
                      <Text style={styles.statLabel}>Visitas</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.statCard, styles.statCardLocked]}
                      onPress={() => navigation.navigate('Subscription')}
                    >
                      <View style={styles.statLockIcon}>
                        <Ionicons name="lock-closed" size={16} color={COLORS.white} />
                      </View>
                      <Ionicons name="star-outline" size={28} color={COLORS.gray} />
                      <Text style={[styles.statNumber, styles.statNumberLocked]}>--</Text>
                      <Text style={styles.statLabel}>Rating</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
              {!canRequestBanner && hasActiveSubscription && (
                <TouchableOpacity
                  style={styles.upgradeHint}
                  onPress={() => navigation.navigate('Subscription')}
                >
                  <Ionicons name="sparkles" size={16} color={COLORS.primary} />
                  <Text style={styles.upgradeHintText}>
                    Mejora al Plan Avanzado para ver estadísticas avanzadas
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Acciones rápidas */}
            <View style={styles.quickActionsSection}>
              <Text style={styles.sectionTitle}>Acciones rápidas</Text>
              <View style={styles.quickActionsGrid}>
                <TouchableOpacity
                  style={styles.quickActionCard}
                  onPress={() => navigation.navigate('CreateProduct', { shopId: shop.id })}
                >
                  <View style={[styles.quickActionIcon, { backgroundColor: '#E3F2FD' }]}>
                    <Ionicons name="add-circle" size={28} color="#2196F3" />
                  </View>
                  <Text style={styles.quickActionText}>Agregar Producto</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.quickActionCard}
                  onPress={() => navigation.navigate('ProductList', {
                    shopId: shop.id,
                    shopName: shop.name,
                    title: 'Mis Productos',
                    shopType: shop.type,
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
                  onPress={() => navigation.navigate('ShopDetail', { shopId: shop.id })}
                >
                  <View style={[styles.quickActionIcon, { backgroundColor: '#F3E5F5' }]}>
                    <Ionicons name="eye" size={28} color="#9C27B0" />
                  </View>
                  <Text style={styles.quickActionText}>Ver como cliente</Text>
                </TouchableOpacity>

              </View>

              {/* Botón Solicitar Banner - solo para mayoristas */}
              {isWholesaler && (
                <TouchableOpacity
                  style={[
                    styles.quickActionCardFull,
                    !canRequestBanner && styles.quickActionCardDisabled
                  ]}
                  onPress={handleRequestBanner}
                >
                  <View style={[styles.quickActionIcon, { backgroundColor: '#E8EAF6', marginBottom: 0 }]}>
                    <Ionicons name="megaphone" size={28} color="#3F51B5" />
                  </View>
                  <View style={styles.quickActionFullTextContainer}>
                    <Text style={styles.quickActionText}>Solicitar Banner</Text>
                    <Text style={styles.quickActionSubtext}>
                      {canRequestBanner ? 'Promociona tu tienda en el Home' : 'Exclusivo Plan Avanzado'}
                    </Text>
                  </View>
                  {!canRequestBanner && (
                    <View style={styles.lockBadge}>
                      <Ionicons name="lock-closed" size={12} color={COLORS.white} />
                    </View>
                  )}
                </TouchableOpacity>
              )}
            </View>

            {/* Mis productos recientes */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionTitle}>Mis productos</Text>
                  <Text style={styles.productCountBadge}>{totalProducts}</Text>
                </View>
                <View style={styles.sectionHeaderActions}>
                  <TouchableOpacity onPress={() => navigation.navigate('ProductList', {
                    shopId: shop.id,
                    shopName: shop.name,
                    title: 'Mis Productos',
                    shopType: shop.type,
                  })}>
                    <Text style={styles.seeAllText}>Ver todos</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {products.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.productsScrollContent}
                >
                  {/* Botón agregar producto al inicio */}
                  <TouchableOpacity
                    style={styles.addProductCard}
                    onPress={() => navigation.navigate('CreateProduct', { shopId: shop.id })}
                  >
                    <Ionicons name="add-circle-outline" size={40} color={COLORS.primary} />
                    <Text style={styles.addProductText}>Agregar producto</Text>
                  </TouchableOpacity>

                  {products.map((product) => (
                    <TouchableOpacity
                      key={product.id}
                      style={[styles.productCard, product.isActive === false && styles.productCardInactive]}
                      onPress={() => navigation.navigate('EditProduct', { productId: product.id })}
                    >
                      <ImageWithFallback
                        uri={product.images?.[0]}
                        style={styles.productImage}
                      />
                      {product.isActive === false && (
                        <View style={styles.inactiveBadge}>
                          <Text style={styles.inactiveBadgeText}>Inactivo</Text>
                        </View>
                      )}
                      <View style={styles.productInfo}>
                        <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                        {(() => {
                          const { mainPrice, suggestedPrice } = getProductDisplayPrice(product, shop?.type);
                          return (
                            <>
                              <Text style={styles.productPrice}>{mainPrice}</Text>
                              {suggestedPrice && (
                                <Text style={styles.suggestedPrice}>PVP sug. {suggestedPrice}</Text>
                              )}
                            </>
                          );
                        })()}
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
                            {product.stock > 0 ? `Stock: ${product.stock}` : 'Sin stock'}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.noProductsCard}>
                  <Ionicons name="cube-outline" size={48} color={COLORS.gray} />
                  <Text style={styles.noProductsText}>Aún no tienes productos</Text>
                  <TouchableOpacity
                    style={styles.addFirstProductBtn}
                    onPress={() => navigation.navigate('CreateProduct', { shopId: shop.id })}
                  >
                    <Ionicons name="add" size={20} color="#fff" />
                    <Text style={styles.addFirstProductBtnText}>Agregar primer producto</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Info de suscripción */}
            {subscription && subscription.status === 'active' && (
              <View style={styles.subscriptionInfoCard}>
                <View style={styles.subscriptionInfoHeader}>
                  <Ionicons name="shield-checkmark" size={24} color="#4CAF50" />
                  <Text style={styles.subscriptionInfoTitle}>Suscripción activa</Text>
                </View>
                <Text style={styles.subscriptionInfoText}>
                  Tu tienda es visible en el mapa hasta el{' '}
                  {new Date(subscription.endDate).toLocaleDateString('es-AR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  // No Shop Card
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
  // Shop Status Card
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
  // Código único de tienda
  shopCodeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  shopCodeBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  shopCodeBannerText: {
    gap: 2,
  },
  shopCodeBannerLabel: {
    fontSize: 12,
    color: COLORS.gray,
  },
  shopCodeBannerValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 2,
  },
  // Stats Section
  vendorStatsSection: {
    marginHorizontal: 20,
    marginTop: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  statCard: {
    flex: 1,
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
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  statCardLocked: {
    opacity: 0.7,
    position: 'relative',
  },
  statNumberLocked: {
    color: COLORS.gray,
  },
  statLockIcon: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.gray,
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  upgradeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9F6',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 8,
  },
  upgradeHintText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '500',
  },
  // Quick Actions Section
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
  quickActionCardDisabled: {
    opacity: 0.6,
  },
  lockBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.gray,
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionCardFull: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  quickActionFullTextContainer: {
    marginLeft: 12,
    alignItems: 'center',
  },
  quickActionSubtext: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  // Section
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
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
  productCountBadge: {
    backgroundColor: COLORS.primary + '20',
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  sectionHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addProductHeaderBtn: {
    backgroundColor: COLORS.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  seeAllText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  // Products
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
  productCardInactive: {
    opacity: 0.6,
  },
  inactiveBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    zIndex: 1,
  },
  inactiveBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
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
    marginBottom: 2,
  },
  suggestedPrice: {
    fontSize: 10,
    color: '#999',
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
    fontSize: 16,
    color: COLORS.gray,
    marginTop: 12,
    marginBottom: 16,
  },
  addFirstProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  addFirstProductBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  // Subscription Info
  subscriptionInfoCard: {
    margin: 20,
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
    fontWeight: '600',
    color: '#2E7D32',
  },
  subscriptionInfoText: {
    fontSize: 14,
    color: '#388E3C',
    lineHeight: 20,
  },
});

export default MyShopScreen;
