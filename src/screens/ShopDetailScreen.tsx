import React, { useEffect, useState } from 'react';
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
  Linking,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { shopService, productService } from '../services/api';
import { Shop } from '../types/product.types';
import { COLORS } from '../constants/colors';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ImageWithFallback from '../components/ImageWithFallback';
import CategoryBanner from '../components/CategoryBanner';
import { CATEGORY_IDS } from '../constants/categories';

interface ShopDetailScreenProps {
  navigation: MainStackNavigationProp<any>;
  route: any;
}

const ShopDetailScreen: React.FC<ShopDetailScreenProps> = ({ navigation, route }) => {
  const { shopId } = route.params;
  const { user } = useAuth();
  const { getTotalItems } = useCart();
  const [shop, setShop] = useState<Shop | null>(null);

  // Solo los mayoristas NO deben ver el carrito (solo venden)
  // Los minoristas SÍ pueden comprar (de mayoristas)
  const canAddToCart = user?.role === 'client' || user?.role === 'retailer';
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchData();
  }, [shopId]);

  // Registrar vista de la tienda (incrementar contador de clicks)
  useEffect(() => {
    const registerShopView = async () => {
      console.log('🟦 [TRACKING] Iniciando registro de vista para shop:', shopId);
      try {
        const result = await shopService.incrementClick(shopId);
        console.log('✅ [TRACKING] Click registrado exitosamente:', JSON.stringify(result, null, 2));
      } catch (error) {
        console.error('❌ [TRACKING] Error registrando vista:', error);
        if (error.response) {
          console.error('❌ [TRACKING] Response data:', error.response.data);
          console.error('❌ [TRACKING] Response status:', error.response.status);
        }
      }
    };

    registerShopView();
  }, [shopId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const shopRes = await shopService.getById(shopId);
      setShop(shopRes);

      // Obtener solo el conteo de productos
      try {
        const productsRes = await productService.getByShop(shopId, { page: 1, limit: 1 });
        setTotalProducts(productsRes.pagination?.total || 0);
      } catch (e) {
        console.log('No products');
        setTotalProducts(0);
      }
    } catch (error) {
      console.error('Error fetching shop:', error);
      Alert.alert('Error', 'No se pudo cargar la tienda');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };


  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleCall = () => {
    if (shop?.phone) {
      Linking.openURL(`tel:${shop.phone}`);
    }
  };

  const handleDirections = () => {
    if (shop?.latitude && shop?.longitude) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`;
      Linking.openURL(url);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!shop) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Tienda no encontrada</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Header con banner */}
        <View style={styles.bannerContainer}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          {canAddToCart && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              style={styles.cartButton}
            >
              <Ionicons name="cart-outline" size={24} color="#fff" />
              {getTotalItems() > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{`${getTotalItems()}`}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          {shop.banner ? (
            <Image source={{ uri: shop.banner }} style={styles.banner} />
          ) : (
            <View style={[styles.banner, { backgroundColor: COLORS.primary }]}>
              <Ionicons name="storefront" size={60} color="rgba(255,255,255,0.3)" />
            </View>
          )}
          <View style={styles.logoContainer}>
            <ImageWithFallback
              uri={shop.logo}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Información de la tienda */}
        <View style={styles.infoContainer}>
          <View style={styles.infoHeader}>
            <View style={styles.infoLeft}>
              <Text style={styles.shopName}>{shop.name}</Text>
              <View style={styles.badgesRow}>
                <View style={styles.typeBadge}>
                  <Text style={styles.typeText}>
                    {shop.type === 'retailer' ? 'Minorista' : 'Mayorista'}
                  </Text>
                </View>
                {shop.isOpenNow && (
                  <View style={styles.openBadge}>
                    <View style={styles.openDot} />
                    <Text style={styles.openText}>Abierto</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
          {shop.description && (
            <Text style={styles.description}>{shop.description}</Text>
          )}

          {/* Botones de acción rápida */}
          <View style={styles.quickActions}>
            <TouchableOpacity style={styles.quickActionButton} onPress={handleCall}>
              <Ionicons name="call" size={20} color={COLORS.primary} />
              <Text style={styles.quickActionText}>Llamar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickActionButton} onPress={handleDirections}>
              <Ionicons name="navigate" size={20} color={COLORS.primary} />
              <Text style={styles.quickActionText}>Cómo llegar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionButton}
              onPress={() => {
                if (shop.phone) Linking.openURL(`https://wa.me/${shop.phone.replace(/\D/g, '')}`);
              }}
            >
              <Ionicons name="logo-whatsapp" size={20} color={COLORS.primary} />
              <Text style={styles.quickActionText}>WhatsApp</Text>
            </TouchableOpacity>
          </View>

          {/* Categorías */}
          <View style={styles.categoriesSection}>
            <Text style={styles.categoriesSectionTitle}>Categorías</Text>
            <CategoryBanner
              title="Alimentos"
              colors={[COLORS.primary, '#FFFFFF']}
              image={require('../../assets/images/alimento.png')}
              onPress={() => {
                navigation.navigate('ProductList', {
                  shopId: shop.id,
                  title: 'Alimentos',
                  shopName: shop.name,
                  categoryId: CATEGORY_IDS.ALIMENTOS,
                });
              }}
            />
            <CategoryBanner
              title="Juguetes"
              colors={[COLORS.primary, '#FFFFFF']}
              image={require('../../assets/images/juguetes.png')}
              onPress={() => {
                navigation.navigate('ProductList', {
                  shopId: shop.id,
                  title: 'Juguetes',
                  shopName: shop.name,
                  categoryId: CATEGORY_IDS.JUGUETES,
                });
              }}
            />
            <CategoryBanner
              title="Higiene y Cuidado"
              colors={[COLORS.primary, '#FFFFFF']}
              image={require('../../assets/images/Higiene.png')}
              onPress={() => {
                navigation.navigate('ProductList', {
                  shopId: shop.id,
                  title: 'Higiene y Cuidado',
                  shopName: shop.name,
                  categoryId: CATEGORY_IDS.HIGIENE_Y_CUIDADO,
                });
              }}
            />
            <CategoryBanner
              title="Salud y Medicamentos"
              colors={[COLORS.primary, '#FFFFFF']}
              image={require('../../assets/images/salud.png')}
              onPress={() => {
                navigation.navigate('ProductList', {
                  shopId: shop.id,
                  title: 'Salud y Medicamentos',
                  shopName: shop.name,
                  categoryId: CATEGORY_IDS.SALUD_Y_MEDICAMENTOS,
                });
              }}
            />

            {/* Botón Ver Catálogo Completo */}
            {totalProducts > 0 && (
              <TouchableOpacity
                style={styles.catalogButton}
                onPress={() =>
                  navigation.navigate('ProductList', {
                    shopId: shop.id,
                    title: `Catálogo de ${shop.name}`,
                    shopName: shop.name,
                  })
                }
              >
                <View style={styles.catalogButtonContent}>
                  <Ionicons name="grid-outline" size={22} color="#fff" />
                  <Text style={styles.catalogButtonText} numberOfLines={1}>Ver Catálogo Completo</Text>
                  <Text style={styles.catalogButtonCount}>
                    {totalProducts} producto{totalProducts !== 1 ? 's' : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Información adicional */}
        <View style={styles.additionalInfo}>
          {/* Horarios */}
          {shop.schedule && Object.keys(shop.schedule).length > 0 && (
            <View style={styles.infoCard}>
              <View style={styles.infoCardHeader}>
                <Ionicons name="time-outline" size={20} color={COLORS.primary} />
                <Text style={styles.infoCardTitle}>Horarios</Text>
              </View>
              {Object.entries(shop.schedule).map(([day, hours]: [string, any]) => (
                <View key={day} style={styles.scheduleRow}>
                  <Text style={styles.scheduleDay}>{getDayName(day)}</Text>
                  <Text style={styles.scheduleHours}>
                    {hours.closed ? 'Cerrado' : `${hours.open} - ${hours.close}`}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Contacto */}
          <View style={styles.infoCard}>
            <View style={styles.infoCardHeader}>
              <Ionicons name="information-circle-outline" size={20} color={COLORS.primary} />
              <Text style={styles.infoCardTitle}>Información de contacto</Text>
            </View>
            <TouchableOpacity style={styles.contactRow} onPress={handleDirections}>
              <Ionicons name="location-outline" size={18} color="#666" />
              <Text style={styles.contactText}>
                {shop.address}, {shop.city}, {shop.province}
              </Text>
            </TouchableOpacity>
            {shop.phone && (
              <TouchableOpacity style={styles.contactRow} onPress={handleCall}>
                <Ionicons name="call-outline" size={18} color="#666" />
                <Text style={styles.contactText}>{shop.phone}</Text>
              </TouchableOpacity>
            )}
            {shop.email && (
              <TouchableOpacity
                style={styles.contactRow}
                onPress={() => Linking.openURL(`mailto:${shop.email}`)}
              >
                <Ionicons name="mail-outline" size={18} color="#666" />
                <Text style={styles.contactText}>{shop.email}</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Información Fiscal */}
          {(shop.businessName || shop.cuit || shop.taxType) && (
            <View style={styles.infoCard}>
              <View style={styles.infoCardHeader}>
                <Ionicons name="document-text-outline" size={20} color={COLORS.primary} />
                <Text style={styles.infoCardTitle}>Información Fiscal</Text>
              </View>
              {shop.businessName && (
                <View style={styles.fiscalRow}>
                  <Text style={styles.fiscalLabel}>Razón Social:</Text>
                  <Text style={styles.fiscalValue}>{shop.businessName}</Text>
                </View>
              )}
              {shop.cuit && (
                <View style={styles.fiscalRow}>
                  <Text style={styles.fiscalLabel}>CUIT:</Text>
                  <Text style={styles.fiscalValue}>{formatCuit(shop.cuit)}</Text>
                </View>
              )}
              {shop.taxType && (
                <View style={styles.fiscalRow}>
                  <Text style={styles.fiscalLabel}>Condición Fiscal:</Text>
                  <Text style={styles.fiscalValue}>{getTaxTypeName(shop.taxType)}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
};

const getDayName = (day: string): string => {
  const days: { [key: string]: string } = {
    monday: 'Lunes',
    tuesday: 'Martes',
    wednesday: 'Miércoles',
    thursday: 'Jueves',
    friday: 'Viernes',
    saturday: 'Sábado',
    sunday: 'Domingo',
  };
  return days[day] || day;
};

const formatCuit = (cuit: string): string => {
  // Remover guiones existentes y agregar formato XX-XXXXXXXX-X
  const cleanCuit = cuit.replace(/\D/g, '');
  if (cleanCuit.length === 11) {
    return `${cleanCuit.slice(0, 2)}-${cleanCuit.slice(2, 10)}-${cleanCuit.slice(10)}`;
  }
  return cuit;
};

const getTaxTypeName = (taxType: string): string => {
  const taxTypes: { [key: string]: string } = {
    responsable_inscripto: 'Responsable Inscripto',
    monotributista: 'Monotributista',
    exento: 'Exento',
  };
  return taxTypes[taxType] || taxType;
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
  bannerContainer: {
    position: 'relative',
    height: 200,
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 20,
  },
  cartButton: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 20,
  },
  cartBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  banner: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    position: 'absolute',
    bottom: -40,
    left: 20,
    backgroundColor: '#fff',
    borderRadius: 50,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  infoContainer: {
    backgroundColor: '#fff',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  infoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  infoLeft: {
    flex: 1,
  },
  shopName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  openBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  openDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  openText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginTop: 12,
  },
  quickActions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 12,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9F6',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  quickActionText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
  },
  categoriesSection: {
    marginTop: 20,
  },
  categoriesSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  catalogButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primary,
    marginTop: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  catalogButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  catalogButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '700',
    flexShrink: 1,
  },
  catalogButtonCount: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  additionalInfo: {
    paddingHorizontal: 20,
    gap: 16,
  },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  infoCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  infoCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  scheduleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  scheduleDay: {
    fontSize: 14,
    color: COLORS.text,
  },
  scheduleHours: {
    fontSize: 14,
    color: '#666',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  contactText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  fiscalRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  fiscalLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
    fontWeight: '500',
  },
  fiscalValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '600',
  },
});

export default ShopDetailScreen;
