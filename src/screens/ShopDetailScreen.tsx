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
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { shopService, productService, categoryService, reviewService } from '../services/api';
import { Shop, Category } from '../types/product.types';
import { COLORS } from '../constants/colors';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ImageWithFallback from '../components/ImageWithFallback';
import { LinearGradient } from 'expo-linear-gradient';
import ReviewSection from '../components/ReviewSection';
import { getDayName, formatCuit, formatScheduleShifts, normalizeShifts } from '../utils/formatters';

interface ShopDetailScreenProps {
  navigation: MainStackNavigationProp<any>;
  route: any;
}

const ShopDetailScreen: React.FC<ShopDetailScreenProps> = ({ navigation, route }) => {
  const { shopId } = route.params;
  const { user } = useAuth();
  const { getTotalItems } = useCart();
  const { height: screenHeight } = useWindowDimensions();
  const isSmallScreen = screenHeight < 700;
  const [shop, setShop] = useState<Shop | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  // Solo los mayoristas NO deben ver el carrito (solo venden)
  // Los minoristas SÍ pueden comprar (de mayoristas)
  const canAddToCart = user?.role === 'client' || user?.role === 'retailer';
  const [totalProducts, setTotalProducts] = useState(0);
  const [shopRating, setShopRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Estados para secciones colapsables
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const [fiscalExpanded, setFiscalExpanded] = useState(false);

  useEffect(() => {
    fetchData();
  }, [shopId]);

  // Registrar vista de la tienda (incrementar contador de clicks)
  // Solo para usuarios que NO son dueños de esta tienda
  useEffect(() => {
    const registerShopView = async () => {
      // Si es vendedor, verificar si es su propia tienda para no inflar métricas
      if (user?.role === 'retailer' || user?.role === 'wholesaler') {
        try {
          const myShop = await shopService.getMyShop();
          if (myShop.id === shopId) {
            console.log('🟦 [TRACKING] Vista de dueño, no se registra click');
            return;
          }
        } catch {
          // No tiene tienda, continuar con el tracking
        }
      }

      try {
        const result = await shopService.incrementClick(shopId);
        console.log('✅ [TRACKING] Click registrado exitosamente:', JSON.stringify(result, null, 2));
      } catch (error) {
        console.error('❌ [TRACKING] Error registrando vista:', error);
      }
    };

    registerShopView();
  }, [shopId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const shopRes = await shopService.getById(shopId);

      // Validar que el usuario puede ver esta tienda según su rol
      const userRole = user?.role || 'client';
      if (shopRes.type && userRole !== 'admin') {
        let restricted = false;

        if (userRole === 'client' && shopRes.type === 'wholesaler') {
          restricted = true;
        } else if (userRole === 'retailer' && shopRes.type === 'retailer') {
          // Retailer puede ver su propia tienda retail
          try {
            const myShop = await shopService.getMyShop();
            if (myShop.id !== shopId) restricted = true;
          } catch {
            restricted = true;
          }
        }

        if (restricted) {
          Alert.alert('Acceso restringido', 'Esta tienda no está disponible para tu perfil.', [
            { text: 'Volver', onPress: () => navigation.goBack() },
          ]);
          return;
        }
      }

      setShop(shopRes);

      // Obtener productos, categorías y reseñas de la tienda
      try {
        const [categoriesRes, productsRes, reviewsRes] = await Promise.all([
          categoryService.getAll(),
          productService.getByShop(shopId, { page: 1, limit: 100 }),
          reviewService.getByShop(shopId).catch(() => null),
        ]);

        setShopRating(reviewsRes?.averageRating ?? null);

        const activeProducts = (productsRes.data || []).filter(p => p.isActive !== false);
        const total = activeProducts.length;
        setTotalProducts(total);

        // Extraer IDs de categorías y subcategorías usadas en los productos de la tienda
        const usedSubcategoryIds = new Set<string>();
        activeProducts.forEach(p => {
          if (p.categoryId) usedSubcategoryIds.add(p.categoryId);
          if (p.category?.id) usedSubcategoryIds.add(p.category.id);
        });

        // Filtrar categorías principales que tengan al menos una subcategoría usada
        const allCategories = categoriesRes.categories || [];
        const mainCategories = allCategories
          .filter(cat => !cat.parentId && cat.isActive !== false)
          .map(cat => {
            const subcategories = (cat.subcategories || [])
              .filter(sub => sub.isActive !== false && usedSubcategoryIds.has(sub.id))
              .sort((a, b) => a.order - b.order);
            return { ...cat, subcategories };
          })
          .filter(cat => cat.subcategories.length > 0 || usedSubcategoryIds.has(cat.id))
          .sort((a, b) => a.order - b.order);

        setCategories(mainCategories);
      } catch (e) {
        console.log('Error loading categories/products:', e);
        setCategories([]);
        setTotalProducts(0);
      }
    } catch (error: any) {
      console.error('Error fetching shop:', error);
      if (error.response?.status === 404) {
        Alert.alert(
          'Tienda no disponible',
          'Esta tienda no está disponible actualmente.',
          [{ text: 'Volver', onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert('Error', 'No se pudo cargar la tienda');
        navigation.goBack();
      }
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

  const handleWhatsApp = async () => {
    if (shop?.phone) {
      const phone = shop.phone.replace(/\D/g, '');
      try {
        await Linking.openURL(`https://wa.me/${phone}`);
      } catch {
        try {
          await Linking.openURL(`whatsapp://send?phone=${phone}`);
        } catch {
          Alert.alert('Error', 'No se pudo abrir WhatsApp. ¿Tenés WhatsApp instalado?');
        }
      }
    }
  };

  const handleDirections = () => {
    if (shop?.latitude && shop?.longitude) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`;
      Linking.openURL(url);
    }
  };

  const handleEmail = () => {
    if (shop?.email) {
      Linking.openURL(`mailto:${shop.email}`);
    }
  };

  // Función para obtener el día actual
  const getCurrentDay = (): string => {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[new Date().getDay()];
  };

  // Función para obtener el horario de hoy (formateado)
  const getTodayScheduleText = (): string | null => {
    const today = getCurrentDay();
    const dayData = shop?.schedule?.[today];
    if (!dayData) return null;
    return formatScheduleShifts(dayData);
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

  const todayScheduleText = getTodayScheduleText();
  const currentDay = getCurrentDay();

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
        {/* Header con banner mejorado */}
        <View style={[styles.bannerSection, isSmallScreen && styles.bannerSectionSmall]}>
          <View style={[styles.bannerContainer, isSmallScreen && styles.bannerContainerSmall]}>
            {shop.banner ? (
              <Image source={{ uri: shop.banner }} style={styles.banner} />
            ) : (
              <View style={[styles.banner, { backgroundColor: COLORS.primary }]}>
                <Ionicons name="storefront" size={isSmallScreen ? 44 : 60} color="rgba(255,255,255,0.3)" />
              </View>
            )}

            {/* Gradient overlay */}
            <LinearGradient
              colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.6)']}
              style={styles.gradientOverlay}
            />

            {/* Botón atrás */}
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>

            {/* Botón carrito */}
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
          </View>

          {/* Logo centrado - posicionado sobre el banner */}
          <View style={[styles.centeredLogoWrapper, isSmallScreen && styles.centeredLogoWrapperSmall]}>
            <View style={styles.centeredLogoContainer}>
              <ImageWithFallback
                uri={shop.logo}
                style={isSmallScreen ? styles.centeredLogoSmall : styles.centeredLogo}
                resizeMode="contain"
              />
            </View>
          </View>
        </View>

        {/* Header centrado con nombre y badges */}
        <View style={[styles.headerContainer, isSmallScreen && styles.headerContainerSmall]}>

          {/* Nombre de la tienda centrado */}
          <Text style={[styles.shopNameCentered, isSmallScreen && styles.shopNameCenteredSmall]}>{shop.name}</Text>

          {/* Badges centrados */}
          <View style={styles.badgesCentered}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeText}>
                {shop.category || (shop.type === 'retailer' ? 'Minorista' : 'Mayorista')}
              </Text>
            </View>
            {shop.isOpenNow && (
              <View style={styles.openBadge}>
                <View style={styles.openDot} />
                <Text style={styles.openText}>Abierto</Text>
              </View>
            )}
            {!shop.isOpenNow && (
              <View style={styles.closedBadge}>
                <View style={styles.closedDot} />
                <Text style={styles.closedText}>Cerrado</Text>
              </View>
            )}
          </View>
        </View>

        {/* Stats + contacto */}
        <View style={[styles.contactButtonsRow, isSmallScreen && styles.contactButtonsRowSmall]}>
          <View style={styles.contactButton}>
            <View style={[styles.contactButtonCircle, isSmallScreen && styles.contactButtonCircleSmall]}>
              <Text style={styles.statNumber}>{totalProducts}</Text>
            </View>
            <Text style={styles.contactButtonText}>Productos</Text>
          </View>

          <View style={styles.contactButton}>
            <View style={[styles.contactButtonCircle, isSmallScreen && styles.contactButtonCircleSmall]}>
              {shopRating ? (
                <Text style={styles.statNumber}>{Number(shopRating).toFixed(1)}</Text>
              ) : (
                <Ionicons name="star-outline" size={isSmallScreen ? 18 : 20} color={COLORS.primary} />
              )}
            </View>
            <Text style={styles.contactButtonText}>{shopRating ? 'Rating' : 'Nuevo'}</Text>
          </View>

          <TouchableOpacity style={styles.contactButton} onPress={handleWhatsApp}>
            <View style={[styles.contactButtonCircle, isSmallScreen && styles.contactButtonCircleSmall]}>
              <Ionicons name="logo-whatsapp" size={isSmallScreen ? 18 : 20} color={COLORS.primary} />
            </View>
            <Text style={styles.contactButtonText}>Contacto</Text>
          </TouchableOpacity>

          {shop.description ? (
            <TouchableOpacity
              style={styles.contactButton}
              onPress={() => Alert.alert(shop.name, shop.description!)}
            >
              <View style={[styles.contactButtonCircle, isSmallScreen && styles.contactButtonCircleSmall]}>
                <Ionicons name="document-text-outline" size={isSmallScreen ? 18 : 20} color={COLORS.primary} />
              </View>
              <Text style={styles.contactButtonText}>Descripción</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Sección de Categorías con cards */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="pricetags-outline" size={20} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>Categorías</Text>
            {totalProducts > 0 && (
              <Text style={styles.sectionSubtitle}>
                {totalProducts} producto{totalProducts !== 1 ? 's' : ''}
              </Text>
            )}
          </View>

          {categories.length > 0 ? (
            <View style={styles.categoryCardsContainer}>
              {categories.slice(0, 4).map((category) => (
                <TouchableOpacity
                  key={category.id}
                  activeOpacity={0.85}
                  onPress={() =>
                    navigation.navigate('ProductList', {
                      shopId: shop.id,
                      title: category.name,
                      shopName: shop.name,
                      categoryId: category.id,
                      shopType: shop.type,
                    })
                  }
                >
                  <LinearGradient
                    colors={[COLORS.primary, '#C8956C']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.categoryCard, isSmallScreen && styles.categoryCardSmall]}
                  >
                    <Text style={styles.categoryCardText}>{category.name}</Text>
                    {category.image || (category.icon && (category.icon.startsWith('http') || category.icon.startsWith('/'))) ? (
                      <Image
                        source={{ uri: category.image || category.icon }}
                        style={styles.categoryCardImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.categoryCardImageFallback}>
                        <Ionicons name="grid-outline" size={32} color="rgba(255,255,255,0.85)" />
                      </View>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.noCategoriesContainer}>
              <Ionicons name="folder-open-outline" size={40} color="#ccc" />
              <Text style={styles.noCategoriesText}>No hay categorías disponibles</Text>
            </View>
          )}

          {/* Botón Ver Catálogo Completo */}
          {totalProducts > 0 && (
            <TouchableOpacity
              style={styles.catalogButton}
              onPress={() =>
                navigation.navigate('ShopCatalog', {
                  shopId: shop.id,
                  shopName: shop.name,
                  shopType: shop.type,
                })
              }
            >
              <View style={styles.catalogButtonLeft}>
                <Ionicons name="grid-outline" size={22} color={COLORS.primary} />
                <View style={styles.catalogButtonTextContainer}>
                  <Text style={styles.catalogButtonText}>Ver Todo el Catálogo</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={24} color={COLORS.primary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Sección de Horarios colapsable */}
        <View style={styles.sectionContainer}>
          <TouchableOpacity
            style={styles.scheduleHeader}
            onPress={() => setScheduleExpanded(!scheduleExpanded)}
          >
            <View style={styles.scheduleHeaderLeft}>
              <Ionicons name="time-outline" size={20} color={COLORS.primary} />
              <View style={styles.scheduleHeaderInfo}>
                <Text style={styles.sectionTitle}>Horarios</Text>
                {todayScheduleText ? (
                  <Text style={styles.todaySchedulePreview}>
                    Hoy: {todayScheduleText}
                  </Text>
                ) : (
                  <Text style={styles.todaySchedulePreview}>
                    Hoy: Cerrado
                  </Text>
                )}
              </View>
            </View>
            <View style={styles.scheduleHeaderRight}>
              {shop.isOpenNow ? (
                <View style={styles.openBadgeSmall}>
                  <Text style={styles.openTextSmall}>Abierto</Text>
                </View>
              ) : (
                <View style={styles.closedBadgeSmall}>
                  <Text style={styles.closedTextSmall}>Cerrado</Text>
                </View>
              )}
              <Ionicons
                name={scheduleExpanded ? 'chevron-up' : 'chevron-down'}
                size={20}
                color="#666"
              />
            </View>
          </TouchableOpacity>

          {scheduleExpanded && (
            <View style={styles.scheduleContent}>
              {shop.schedule && Object.keys(shop.schedule).length > 0 ? (
                ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                  const hours = shop.schedule?.[day];
                  return (
                    <View
                      key={day}
                      style={[
                        styles.scheduleRow,
                        currentDay === day && styles.todayHighlight,
                      ]}
                    >
                      <View style={styles.scheduleDayContainer}>
                        <Text style={[
                          styles.scheduleDay,
                          currentDay === day && styles.scheduleDayToday,
                          !hours && styles.scheduleDayClosed,
                        ]}>
                          {getDayName(day)}
                        </Text>
                        {currentDay === day && (
                          <View style={styles.todayBadge}>
                            <Text style={styles.todayBadgeText}>HOY</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[
                        styles.scheduleHours,
                        currentDay === day && styles.scheduleHoursToday,
                        !hours && styles.scheduleHoursClosed,
                      ]}>
                        {hours ? formatScheduleShifts(hours) : 'Cerrado'}
                      </Text>
                    </View>
                  );
                })
              ) : (
                <View style={styles.noScheduleContainer}>
                  <Ionicons name="time-outline" size={28} color="#ccc" />
                  <Text style={styles.noScheduleText}>Sin horarios definidos</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Información de Contacto */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="information-circle-outline" size={20} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>Información de contacto</Text>
          </View>

          <TouchableOpacity style={styles.contactInfoRow} onPress={handleDirections}>
            <View style={styles.contactInfoLeft}>
              <Ionicons name="location-outline" size={20} color={COLORS.primary} />
              <Text style={styles.contactInfoText} numberOfLines={2}>
                {shop.address}, {shop.city}, {shop.province}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>

          {shop.phone && (
            <>
              <View style={styles.contactSeparator} />
              <TouchableOpacity style={styles.contactInfoRow} onPress={handleCall}>
                <View style={styles.contactInfoLeft}>
                  <Ionicons name="call-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.contactInfoText}>{shop.phone}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#999" />
              </TouchableOpacity>
            </>
          )}

          {shop.email && (
            <>
              <View style={styles.contactSeparator} />
              <TouchableOpacity style={styles.contactInfoRow} onPress={handleEmail}>
                <View style={styles.contactInfoLeft}>
                  <Ionicons name="mail-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.contactInfoText}>{shop.email}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#999" />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Información Fiscal (colapsable) */}
        {(shop.businessName || shop.cuit || shop.taxType) && (
          <View style={styles.sectionContainer}>
            <TouchableOpacity
              style={styles.fiscalHeader}
              onPress={() => setFiscalExpanded(!fiscalExpanded)}
            >
              <View style={styles.fiscalHeaderLeft}>
                <Ionicons name="document-text-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Información Fiscal</Text>
              </View>
              <Ionicons
                name={fiscalExpanded ? 'chevron-up' : 'chevron-down'}
                size={20}
                color="#666"
              />
            </TouchableOpacity>

            {fiscalExpanded && (
              <View style={styles.fiscalContent}>
                {shop.businessName && (
                  <View style={styles.fiscalRow}>
                    <Text style={styles.fiscalLabel}>Razón Social</Text>
                    <Text style={styles.fiscalValue}>{shop.businessName}</Text>
                  </View>
                )}
                {shop.cuit && (
                  <View style={styles.fiscalRow}>
                    <Text style={styles.fiscalLabel}>CUIT</Text>
                    <Text style={styles.fiscalValue}>{formatCuit(shop.cuit)}</Text>
                  </View>
                )}
                {shop.taxType && (
                  <View style={styles.fiscalRow}>
                    <Text style={styles.fiscalLabel}>Condición Fiscal</Text>
                    <Text style={styles.fiscalValue}>{getTaxTypeName(shop.taxType)}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* Sección de Reseñas */}
        <View style={styles.sectionContainer}>
          <ReviewSection shopId={shop.id} shopOwnerId={shop.owner?.id} />
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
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

  // Banner mejorado
  bannerSection: {
    position: 'relative',
    marginBottom: 50,
  },
  bannerSectionSmall: {
    marginBottom: 36,
  },
  bannerContainer: {
    position: 'relative',
    height: 220,
  },
  bannerContainerSmall: {
    height: 160,
  },
  banner: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  centeredLogoWrapper: {
    position: 'absolute',
    bottom: -50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  centeredLogoWrapperSmall: {
    bottom: -36,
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

  // Header centrado
  headerContainer: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 20,
    backgroundColor: '#fff',
  },
  headerContainerSmall: {
    paddingBottom: 12,
  },
  centeredLogoContainer: {
    backgroundColor: '#fff',
    borderRadius: 50,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  centeredLogo: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  centeredLogoSmall: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  shopNameCentered: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 20,
  },
  shopNameCenteredSmall: {
    fontSize: 19,
    marginTop: 8,
  },
  badgesCentered: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  typeBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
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
  closedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  closedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F44336',
  },
  closedText: {
    fontSize: 12,
    color: '#F44336',
    fontWeight: '600',
  },

  // Descripción
  descriptionCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  descriptionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
  },

  // Botones de contacto circulares
  contactButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 20,
    paddingHorizontal: 16,
    backgroundColor: '#F0F9F6',
    marginTop: 12,
  },
  contactButtonsRowSmall: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  contactButton: {
    alignItems: 'center',
  },
  contactButtonCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  contactButtonCircleSmall: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginBottom: 4,
  },
  contactButtonText: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '600',
  },
  statNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.primary,
  },

  // Secciones
  sectionContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#999',
    marginLeft: 'auto',
  },

  // Categorías con cards
  categoryCardsContainer: {
    padding: 16,
    gap: 12,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 100,
    borderRadius: 12,
    paddingLeft: 20,
    overflow: 'hidden',
  },
  categoryCardSmall: {
    height: 80,
    paddingLeft: 16,
  },
  categoryCardText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
  },
  categoryCardImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 8,
  },
  categoryCardImageFallback: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  categoryCardIcon: {
    fontSize: 36,
  },
  noCategoriesContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
  },
  noCategoriesText: {
    marginTop: 10,
    fontSize: 14,
    color: '#999',
  },

  // Botón catálogo
  catalogButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F9F6',
    margin: 16,
    marginTop: 4,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  catalogButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  catalogButtonTextContainer: {
    flex: 1,
  },
  catalogButtonText: {
    fontSize: 15,
    color: COLORS.primary,
    fontWeight: '700',
  },
  catalogButtonCount: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },

  // Horarios colapsables
  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  scheduleHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  scheduleHeaderInfo: {
    flex: 1,
  },
  todaySchedulePreview: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  scheduleHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  openBadgeSmall: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  openTextSmall: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '600',
  },
  closedBadgeSmall: {
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  closedTextSmall: {
    fontSize: 11,
    color: '#F44336',
    fontWeight: '600',
  },
  scheduleContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  scheduleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  todayHighlight: {
    backgroundColor: '#F0F9F6',
  },
  scheduleDayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scheduleDay: {
    fontSize: 14,
    color: COLORS.text,
  },
  scheduleDayToday: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  todayBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  todayBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '700',
  },
  scheduleHours: {
    fontSize: 14,
    color: '#666',
  },
  scheduleHoursToday: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  scheduleDayClosed: {
    color: '#bbb',
  },
  scheduleHoursClosed: {
    color: '#F44336',
    fontStyle: 'italic',
  },
  noScheduleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  noScheduleText: {
    fontSize: 14,
    color: '#999',
  },

  // Información de contacto
  contactInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  contactInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  contactInfoText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  contactSeparator: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginHorizontal: 16,
  },

  // Información fiscal colapsable
  fiscalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  fiscalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fiscalContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  fiscalRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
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
