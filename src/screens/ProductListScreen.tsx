import React, { useState, useEffect, useCallback } from 'react';
import { MainStackNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  TextInput,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import type { MainStackParamList } from '../types/navigation.types';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { COLORS } from '../constants/colors';
import { getProductDisplayPrice } from '../utils/formatters';
import { productService, categoryService, shopService, cartService } from '../services/api';
import { Product, Category } from '../types/product.types';

interface ProductListScreenProps {
  navigation: MainStackNavigationProp<any>;
  route: any;
}

const PRODUCTS_PER_PAGE = 20;

const ProductListScreen: React.FC<ProductListScreenProps> = ({ navigation, route }) => {
  const screenNavigation = useNavigation<MainStackNavigationProp<any>>();
  const { user } = useAuth();
  const { getTotalItems, addItem } = useCart();
  const { title, categoryId, categoryName, shopId, shopName, shopType } = route.params || {};

  // Solo los mayoristas NO deben ver el carrito (solo venden)
  // Los minoristas SÍ pueden comprar (de mayoristas)
  const canAddToCart = user?.role === 'client' || user?.role === 'retailer';

  // Verificar si el usuario es vendedor (para ownership check)
  const isVendor = user?.role === 'retailer' || user?.role === 'wholesaler';

  // Verificar si el usuario es dueño de la tienda que está viendo
  const [isOwner, setIsOwner] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategoryIds, setSubcategoryIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalProducts, setTotalProducts] = useState(0);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);

  // Categoría efectiva para filtrar:
  // - Subcategoría seleccionada → filtrar por esa subcategoría
  // - Categoría padre con subcategorías y ninguna seleccionada → sin filtro de categoría
  //   (los productos están asignados a subcategorías, no a la padre)
  // - Sin categoryId (catálogo completo) → sin filtro
  const effectiveCategoryId = (selectedSubcategory && selectedSubcategory !== '__all__') ? selectedSubcategory : null;

  // Obtener los IDs de subcategorías de una categoría padre seleccionada
  // (para filtrar client-side cuando se selecciona una categoría padre desde los chips)
  const [selectedParentSubcategoryIds, setSelectedParentSubcategoryIds] = useState<string[]>([]);

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (categoriesLoaded) {
      fetchProducts(1, true);
    }
  }, [selectedSubcategory, searchQuery, categoriesLoaded]);

  // Verificar si el usuario es dueño de esta tienda
  useEffect(() => {
    const checkOwnership = async () => {
      if (!shopId || !isVendor) {
        setIsOwner(false);
        return;
      }

      try {
        const myShop = await shopService.getMyShop();
        setIsOwner(myShop.id === shopId);
      } catch (error) {
        setIsOwner(false);
      }
    };

    checkOwnership();
  }, [shopId, isVendor]);

  const fetchCategories = async () => {
    try {
      const response = await categoryService.getAll();
      const allCategories = response.categories || [];

      if (categoryId) {
        // Viniendo desde una categoría padre: buscar sus subcategorías
        const parentCategory = allCategories.find(cat => cat.id === categoryId);

        // isActive puede venir como undefined desde el backend, en ese caso se asume activa
        let subcategories = parentCategory?.subcategories?.filter(sub => sub.isActive !== false).sort((a, b) => a.order - b.order) || [];

        // Fallback: buscar en la lista plana por parentId
        if (subcategories.length === 0) {
          subcategories = allCategories
            .filter(cat => cat.parentId === categoryId && cat.isActive !== false)
            .sort((a, b) => a.order - b.order);
        }
        setCategories(subcategories);
        setSubcategoryIds(subcategories.map(s => s.id));
      } else {
        // Catálogo completo: mostrar categorías principales
        const mainCategories = allCategories.filter(cat => !cat.parentId && cat.isActive).sort((a, b) => a.order - b.order);
        setCategories(mainCategories);
        setSubcategoryIds([]);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    } finally {
      setCategoriesLoaded(true);
    }
  };

  const fetchProducts = async (page: number = 1, reset: boolean = false) => {
    if (loading && !reset) return;
    if (loadingMore) return;

    try {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      // Si se seleccionó una categoría padre (tiene subcategorías), no enviar categoryId
      // al backend — se filtrará client-side por subcategorías
      const shouldSendCategoryId = effectiveCategoryId && selectedParentSubcategoryIds.length === 0;

      // Determinar shopType para filtrar productos según rol del usuario
      // Client → ver solo productos de tiendas retailer
      // Retailer → ver solo productos de tiendas wholesaler
      const getShopTypeFilter = (): string | undefined => {
        if (shopId) return undefined; // No filtrar si estamos dentro de una tienda específica
        if (user?.role === 'client') return 'retailer';
        if (user?.role === 'retailer') return 'wholesaler';
        return undefined;
      };

      const params: any = {
        page,
        limit: PRODUCTS_PER_PAGE,
        ...(shouldSendCategoryId && { categoryId: effectiveCategoryId }),
        ...(searchQuery && { search: searchQuery }),
        ...(isOwner && { includeInactive: true }),
        ...(getShopTypeFilter() && { shopType: getShopTypeFilter() }),
      };

      let response;
      if (shopId) {
        response = await productService.getByShop(shopId, params);
      } else {
        response = await productService.getAll(params);
      }

      let newProducts = response.data || [];
      let total = response.pagination?.total || newProducts.length;

      // Si estamos en una categoría padre sin subcategoría seleccionada,
      // filtrar client-side para mostrar solo productos de sus subcategorías
      if (categoryId && !selectedSubcategory && subcategoryIds.length > 0) {
        const filtered = newProducts.filter(p =>
          subcategoryIds.includes(p.categoryId) || subcategoryIds.includes(p.category?.id)
        );
        newProducts = filtered;
        total = newProducts.length;
      }

      // Si se seleccionó una categoría padre desde los chips (catálogo completo),
      // filtrar client-side por sus subcategorías
      if (selectedParentSubcategoryIds.length > 0) {
        const filtered = newProducts.filter(p =>
          selectedParentSubcategoryIds.includes(p.categoryId) || selectedParentSubcategoryIds.includes(p.category?.id)
        );
        newProducts = filtered;
        total = newProducts.length;
      }

      if (reset) {
        setProducts(newProducts);
        setCurrentPage(1);
      } else {
        setProducts((prev) => [...prev, ...newProducts]);
      }

      setTotalProducts(total);
      setHasMore(newProducts.length === PRODUCTS_PER_PAGE && products.length + newProducts.length < total);
      setCurrentPage(page);
    } catch (error: any) {
      console.error('Error fetching products:', error);
      if (error.response?.status === 404 && shopId) {
        Alert.alert(
          'Tienda no disponible',
          'Esta tienda ya no está disponible.',
          [{ text: 'Volver', onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert('Error', 'No se pudieron cargar los productos');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && !loading) {
      fetchProducts(currentPage + 1, false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchProducts(1, true);
  }, [selectedSubcategory, searchQuery, selectedParentSubcategoryIds]);

  const handleCategoryPress = (catId: string | null) => {
    if (selectedSubcategory === catId) {
      setSelectedSubcategory(null);
      setSelectedParentSubcategoryIds([]);
      return;
    }
    setSelectedSubcategory(catId);

    // Si no hay categoryId en route (catálogo completo), el chip puede ser una categoría padre.
    // Buscar sus subcategorías para filtrar client-side.
    if (!categoryId && catId) {
      const selected = categories.find(c => c.id === catId);
      const subIds = selected?.subcategories
        ?.filter(s => s.isActive !== false)
        .map(s => s.id) || [];
      setSelectedParentSubcategoryIds(subIds);
    } else {
      setSelectedParentSubcategoryIds([]);
    }
  };

  const handleDeleteProduct = (productId: string) => {
    Alert.alert(
      'Eliminar producto',
      '¿Estás seguro de que deseas eliminar este producto? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await productService.delete(productId);
              setProducts(prev => prev.filter(p => p.id !== productId));
              setTotalProducts(prev => prev - 1);
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.message || 'No se pudo eliminar el producto');
            }
          },
        },
      ]
    );
  };

  const handleToggleActive = async (product: Product) => {
    try {
      const updated = await productService.update(product.id, { isActive: !product.isActive });
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: !p.isActive } : p));
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'No se pudo actualizar el producto');
    }
  };

  const handleAddToCart = async (product: Product) => {
    try {
      await addItem(product, 1);
      Alert.alert('Agregado', `${product.name} se agregó al carrito`);
    } catch (error: any) {
      console.error('❌ Error al agregar al carrito:', error);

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
                  // Vaciar carrito
                  await cartService.clearCart();

                  // Agregar nuevo producto
                  await addItem(product, 1);

                  Alert.alert('Éxito', `${product.name} se agregó correctamente al carrito`);
                } catch (clearError: any) {
                  console.error('❌ Error al vaciar y agregar:', clearError);
                  const errorMessage = clearError.response?.data?.message || 'No se pudo procesar la operación';
                  Alert.alert('Error', errorMessage);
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
    }
  };

  const renderProductCard = ({ item: product }: { item: Product }) => (
    <TouchableOpacity
      style={[styles.productCard, isOwner && product.isActive === false && styles.productCardInactive]}
      onPress={() => {
        if (!product.id) {
          Alert.alert('Error', 'Este producto no tiene un identificador válido');
          return;
        }

        navigation.navigate('ProductDetail', { productId: product.id });
      }}
    >
      <View style={styles.productImageContainer}>
        <Image
          source={{ uri: product.images?.[0] }}
          style={styles.productImage}
          resizeMode="contain"
        />
      </View>
      {product.isActive === false && isOwner && (
        <View style={styles.inactiveBadge}>
          <Text style={styles.inactiveBadgeText}>Inactivo</Text>
        </View>
      )}
      {product.stock <= 0 && product.isActive !== false && (
        <View style={styles.outOfStockBadge}>
          <Text style={styles.outOfStockText}>Agotado</Text>
        </View>
      )}
      <Text style={styles.productName} numberOfLines={2}>
        {product.name}
      </Text>
      {product.category?.name && (
        <Text style={styles.categoryName} numberOfLines={1}>
          {product.category.name}
        </Text>
      )}
      {!shopId && product.shop?.name && (
        <Text style={styles.shopName} numberOfLines={1}>
          {product.shop.name}
        </Text>
      )}
      {product.brand && (
        <Text style={styles.brandName} numberOfLines={1}>
          {product.brand}
        </Text>
      )}
      {(() => {
        const { mainPrice, suggestedPrice } = getProductDisplayPrice(product, shopType);
        return (
          <>
            <Text style={styles.productPrice}>{mainPrice}</Text>
            {suggestedPrice && (
              <Text style={styles.suggestedPrice}>PVP sug. {suggestedPrice}</Text>
            )}
          </>
        );
      })()}
      {isOwner ? (
        <View style={styles.ownerActions}>
          <TouchableOpacity
            style={styles.ownerActionBtn}
            onPress={(e) => {
              e.stopPropagation?.();
              navigation.navigate('EditProduct', { productId: product.id });
            }}
          >
            <Ionicons name="create-outline" size={18} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.ownerActionBtn}
            onPress={(e) => {
              e.stopPropagation?.();
              handleToggleActive(product);
            }}
          >
            <Ionicons
              name={product.isActive === false ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={product.isActive === false ? '#FF9800' : '#4CAF50'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.ownerActionBtn}
            onPress={(e) => {
              e.stopPropagation?.();
              handleDeleteProduct(product.id);
            }}
          >
            <Ionicons name="trash-outline" size={18} color="#F44336" />
          </TouchableOpacity>
        </View>
      ) : canAddToCart && (
        product.stock > 0 ? (
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => handleAddToCart(product)}
          >
            <Ionicons name="add" size={24} color="#fff" />
          </TouchableOpacity>
        ) : (
          <View style={[styles.addButton, styles.addButtonDisabled]}>
            <Ionicons name="close" size={20} color="#999" />
          </View>
        )
      )}
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View>
      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search-outline" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder={shopId ? `Buscar en ${shopName || 'esta tienda'}...` : 'Buscar productos...'}
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Subcategories / Categories Filter */}
      {categories.length > 0 && (
        <View style={styles.categoriesSection}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={[{ id: null, name: 'Todos' } as any, ...categories]}
            keyExtractor={(item) => item.id || 'all'}
            contentContainerStyle={styles.categoriesContent}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.categoryChip,
                  selectedSubcategory === item.id && styles.categoryChipActive,
                ]}
                onPress={() => handleCategoryPress(item.id)}
              >
                  {item.icon && (item.icon.startsWith('http') || item.icon.startsWith('/')) ? (
                  <Image source={{ uri: item.icon }} style={{ width: 16, height: 16, borderRadius: 3, marginRight: 4 }} />
                ) : item.image && (item.image.startsWith('http') || item.image.startsWith('/')) ? (
                  <Image source={{ uri: item.image }} style={{ width: 16, height: 16, borderRadius: 3, marginRight: 4 }} />
                ) : null}
                <Text
                  style={[
                    styles.categoryChipText,
                    selectedSubcategory === item.id && styles.categoryChipTextActive,
                  ]}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {/* Results Count */}
      <View style={styles.resultsHeader}>
        <Text style={styles.resultsText}>
          {loading ? 'Cargando...' : `${totalProducts} producto${totalProducts !== 1 ? 's' : ''}`}
        </Text>
        {(selectedSubcategory || searchQuery) && (
          <TouchableOpacity
            onPress={() => {
              setSelectedSubcategory(null);
              setSearchQuery('');
            }}
          >
            <Text style={styles.clearFiltersText}>Limpiar filtros</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={COLORS.primary} />
        <Text style={styles.loadingMoreText}>Cargando más productos...</Text>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="search-outline" size={64} color="#ccc" />
        <Text style={styles.emptyTitle}>No se encontraron productos</Text>
        <Text style={styles.emptySubtitle}>
          {searchQuery
            ? 'Intenta con otros términos de búsqueda'
            : 'Esta tienda aún no tiene productos'}
        </Text>
        {(searchQuery || selectedSubcategory) && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setSelectedSubcategory(null);
              setSearchQuery('');
            }}
          >
            <Text style={styles.clearButtonText}>Limpiar filtros</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title || shopName || categoryName || 'Catálogo'}
          </Text>
          {shopName && <Text style={styles.headerSubtitle}>{shopName}</Text>}
        </View>
        {canAddToCart && (
          <TouchableOpacity
            style={styles.cartButton}
            onPress={() => navigation.navigate('Cart')}
          >
            <Ionicons name="cart-outline" size={28} color="#fff" />
            {getTotalItems() > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{`${getTotalItems()}`}</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Subcategory Grid (intermediate step) */}
      {categoryId && categoriesLoaded && categories.length > 0 && !selectedSubcategory ? (
        <ScrollView
          contentContainerStyle={styles.subcategoryGridContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
        >
          <Text style={styles.subcategoryGridTitle}>Subcategorías</Text>
          <View style={styles.subcategoryGrid}>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.85}
                style={styles.subcategoryGridItem}
                onPress={() => {
                  setSelectedSubcategory(cat.id);
                  setSelectedParentSubcategoryIds([]);
                }}
              >
                <LinearGradient
                  colors={[COLORS.primary, '#C8956C']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.subcategoryGridCard}
                >
                  {cat.image || (cat.icon && (cat.icon.startsWith('http') || cat.icon.startsWith('/'))) ? (
                    <Image
                      source={{ uri: cat.image || cat.icon }}
                      style={styles.subcategoryGridImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons name="grid-outline" size={32} color="rgba(255,255,255,0.85)" />
                  )}
                  <Text style={styles.subcategoryGridText} numberOfLines={2}>{cat.name}</Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
          {/* Ver todo button */}
          <TouchableOpacity
            style={styles.viewAllSubcategoriesBtn}
            onPress={() => {
              // Select a dummy "all" to show all products
              setSelectedSubcategory('__all__');
              setSelectedParentSubcategoryIds([]);
            }}
          >
            <Ionicons name="grid-outline" size={20} color={COLORS.primary} />
            <Text style={styles.viewAllSubcategoriesText}>Ver todos los productos</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
          </TouchableOpacity>
        </ScrollView>
      ) : (
        /* Products List */
        loading && products.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          <FlatList
            data={products}
            renderItem={renderProductCard}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={renderHeader}
            ListFooterComponent={renderFooter}
            ListEmptyComponent={renderEmpty}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[COLORS.primary]}
              />
            }
          />
        )
      )}
    </View>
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
  },
  header: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  backButton: {
    padding: 4,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  cartButton: {
    position: 'relative',
    padding: 4,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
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
  searchSection: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
  },
  categoriesSection: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  categoriesContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    marginRight: 8,
  },
  categoryChipIcon: {
    fontSize: 16,
  },
  categoryChipActive: {
    backgroundColor: COLORS.primary,
  },
  categoryChipText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  resultsText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  clearFiltersText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 100,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 12,
  },
  productCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 12,
  },
  productImageContainer: {
    width: '100%',
    height: 140,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  outOfStockBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  outOfStockText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
    marginHorizontal: 12,
    minHeight: 36,
  },
  shopName: {
    fontSize: 12,
    color: '#999',
    marginHorizontal: 12,
    marginTop: 4,
  },
  brandName: {
    fontSize: 12,
    color: '#666',
    marginHorizontal: 12,
    marginTop: 2,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginHorizontal: 12,
    marginTop: 6,
  },
  suggestedPrice: {
    fontSize: 11,
    color: '#999',
    marginHorizontal: 12,
    marginBottom: 12,
  },
  addButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: COLORS.primary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  addButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  productCardInactive: {
    opacity: 0.6,
  },
  inactiveBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#FF9800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    zIndex: 1,
  },
  inactiveBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  categoryName: {
    fontSize: 11,
    color: COLORS.primary,
    marginHorizontal: 12,
    marginTop: 2,
  },
  ownerActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    marginTop: 8,
  },
  ownerActionBtn: {
    padding: 6,
  },
  footerLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  loadingMoreText: {
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
  clearButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  clearButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
  // Subcategory grid styles
  subcategoryGridContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  subcategoryGridTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
  },
  subcategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  subcategoryGridItem: {
    width: '47%',
  },
  subcategoryGridCard: {
    height: 110,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
    overflow: 'hidden',
  },
  subcategoryGridImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginBottom: 8,
  },
  subcategoryGridText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'center',
  },
  viewAllSubcategoriesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: '#F0F9F6',
  },
  viewAllSubcategoriesText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
  },
});

export default ProductListScreen;
