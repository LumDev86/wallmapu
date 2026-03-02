import React, { useEffect, useState, useCallback, useRef } from 'react';
import { MainStackNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { productService, categoryService } from '../services/api';
import { Category, Product } from '../types/product.types';
import { COLORS } from '../constants/colors';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import ImageWithFallback from '../components/ImageWithFallback';
import { getProductDisplayPrice } from '../utils/formatters';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - 32 - CARD_GAP) / 2;
const PAGE_LIMIT = 20;

interface ShopCatalogScreenProps {
  navigation: MainStackNavigationProp<any>;
  route: any;
}

const ShopCatalogScreen: React.FC<ShopCatalogScreenProps> = ({ navigation, route }) => {
  const { shopId, shopName, shopType } = route.params;
  const { user } = useAuth();
  const { addItem } = useCart();
  const canAddToCart = user?.role === 'client' || user?.role === 'retailer';
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalProducts, setTotalProducts] = useState(0);
  const searchQueryRef = useRef('');

  useEffect(() => {
    fetchData();
  }, [shopId]);

  const fetchProducts = async (page: number, reset: boolean = false) => {
    try {
      const productsRes = await productService.getByShop(shopId, { page, limit: PAGE_LIMIT, inStock: true });
      const productsList = (productsRes.data || []).filter(p => p.isActive !== false);
      const pagination = productsRes.pagination;

      if (reset) {
        setProducts(productsList);
      } else {
        setProducts(prev => [...prev, ...productsList]);
      }

      setCurrentPage(page);
      setHasMore(pagination?.hasNextPage ?? false);
      setTotalProducts(pagination?.total ?? productsList.length);

      return productsList;
    } catch (e) {
      console.log('Error loading products:', e);
      if (reset) {
        setProducts([]);
        setTotalProducts(0);
      }
      setHasMore(false);
      return [];
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [categoriesRes, productsList] = await Promise.all([
        categoryService.getAll(),
        fetchProducts(1, true),
      ]);

      const usedSubcategoryIds = new Set<string>();
      productsList.forEach((p: Product) => {
        if (p.categoryId) usedSubcategoryIds.add(p.categoryId);
        if (p.category?.id) usedSubcategoryIds.add(p.category.id);
      });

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
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleLoadMore = useCallback(() => {
    if (!hasMore || loadingMore || loading) return;
    setLoadingMore(true);
    fetchProducts(currentPage + 1).finally(() => setLoadingMore(false));
  }, [hasMore, loadingMore, loading, currentPage]);

  const query = searchQuery.toLowerCase().trim();
  const filteredCategories = query
    ? categories.filter(c => c.name.toLowerCase().includes(query))
    : categories;
  const filteredProducts = query
    ? products.filter(p =>
        p.name.toLowerCase().includes(query) ||
        (p.brand && p.brand.toLowerCase().includes(query))
      )
    : products;

  const handleAddToCart = (product: Product) => {
    const price = shopType === 'wholesaler' && product.priceWholesale
      ? parseFloat(String(product.priceWholesale))
      : parseFloat(String(product.priceRetail));
    addItem({
      id: product.id,
      name: product.name,
      price,
      image: product.images?.[0],
      shopId: product.shopId,
      shopName: shopName,
      stock: product.stock,
    });
  };

  const renderProductItem = useCallback(({ item: product }: { item: Product }) => (
    <TouchableOpacity
      style={styles.productCard}
      activeOpacity={0.85}
      onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
    >
      <ImageWithFallback
        uri={product.images?.[0]}
        style={styles.productImage}
        resizeMode="cover"
      />
      {product.stock <= 0 && (
        <View style={styles.outOfStockBadge}>
          <Text style={styles.outOfStockText}>Agotado</Text>
        </View>
      )}
      <View style={styles.productInfo}>
        <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
        {product.brand ? (
          <Text style={styles.productBrand} numberOfLines={1}>{product.brand}</Text>
        ) : null}
        {(() => {
          const { mainPrice, suggestedPrice } = getProductDisplayPrice(product, shopType);
          return (
            <View style={styles.productPriceRow}>
              <View>
                <Text style={styles.productPrice}>{mainPrice}</Text>
                {suggestedPrice && (
                  <Text style={styles.suggestedPriceText}>PVP sug. {suggestedPrice}</Text>
                )}
              </View>
              {canAddToCart && product.stock > 0 && (
                <TouchableOpacity
                  style={styles.addButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleAddToCart(product);
                  }}
                >
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              )}
            </View>
          );
        })()}
      </View>
    </TouchableOpacity>
  ), [canAddToCart, navigation]);

  const renderHeader = useCallback(() => (
    <>
      {filteredCategories.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Ionicons name="pricetags-outline" size={18} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>Categorías</Text>
          </View>
          <View style={styles.categoryCardsContainer}>
            {filteredCategories.map((category) => (
              <TouchableOpacity
                key={category.id}
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('ProductList', {
                    shopId,
                    title: category.name,
                    shopName,
                    categoryId: category.id,
                    shopType,
                  })
                }
              >
                <LinearGradient
                  colors={[COLORS.primary, '#C8956C']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.categoryCard}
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
        </>
      )}

      {filteredProducts.length > 0 && (
        <View style={[styles.sectionHeader, { marginTop: 24 }]}>
          <Ionicons name="bag-outline" size={18} color={COLORS.primary} />
          <Text style={styles.sectionTitle}>Productos</Text>
          <Text style={styles.sectionCount}>
            {query ? filteredProducts.length : totalProducts} producto{(query ? filteredProducts.length : totalProducts) !== 1 ? 's' : ''}
          </Text>
        </View>
      )}
    </>
  ), [filteredCategories, filteredProducts.length, totalProducts, query]);

  const renderFooter = useCallback(() => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={COLORS.primary} />
        <Text style={styles.loadingMoreText}>Cargando más productos...</Text>
      </View>
    );
  }, [loadingMore]);

  const renderEmpty = useCallback(() => {
    if (filteredCategories.length > 0) return null;
    return (
      <View style={styles.noCategoriesContainer}>
        <Ionicons name={query ? 'search-outline' : 'folder-open-outline'} size={40} color="#ccc" />
        <Text style={styles.noCategoriesText}>
          {query ? 'No se encontraron resultados' : 'No hay productos disponibles'}
        </Text>
      </View>
    );
  }, [filteredCategories.length, query]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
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
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle}>Catálogo</Text>
          <Text style={styles.headerSubtitle}>{shopName}</Text>
        </View>
      </View>

      {/* Buscador */}
      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={20} color="#999" />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar productos o categorías..."
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#999" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filteredProducts}
        renderItem={renderProductItem}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        onEndReached={query ? undefined : handleLoadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      />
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
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    paddingVertical: 12,
  },
  scrollContent: {
    padding: 16,
  },
  columnWrapper: {
    gap: CARD_GAP,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  sectionCount: {
    fontSize: 12,
    color: '#999',
    marginLeft: 'auto',
  },
  categoryCardsContainer: {
    gap: 12,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 90,
    borderRadius: 12,
    paddingLeft: 20,
    overflow: 'hidden',
  },
  categoryCardText: {
    fontSize: 18,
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
  productCard: {
    width: CARD_WIDTH,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: CARD_GAP,
  },
  productImage: {
    width: '100%',
    height: 140,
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
  },
  outOfStockText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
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
  productBrand: {
    fontSize: 11,
    color: '#999',
    marginBottom: 6,
  },
  productPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  productPrice: {
    fontSize: 15,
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
  suggestedPriceText: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
  },
  noCategoriesContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  noCategoriesText: {
    marginTop: 10,
    fontSize: 14,
    color: '#999',
  },
  footerLoader: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  loadingMoreText: {
    fontSize: 14,
    color: '#666',
  },
});

export default ShopCatalogScreen;
