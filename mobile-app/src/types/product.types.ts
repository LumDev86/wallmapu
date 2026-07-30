export interface Product {
  id: string;
  name: string;
  description: string;
  priceRetail: string;
  priceWholesale: string;
  stock: number;
  stockMinimum?: number;
  sku: string;
  barcode: string;
  brand: string;
  images: string[];
  isActive: boolean;
  shopId: string;
  shopCode?: string;
  productCode?: string;
  categoryId: string;
  createdAt: string;
  updatedAt: string;
  shop: Shop;
  category: Category;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  image?: string;
  order: number;
  isActive: boolean;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  subcategories?: Category[];
}

// Categorías de tienda
export type ShopCategory = 'petshop' | 'forrajeria' | 'veterinaria' | 'peluqueria' | 'servicios' | 'distribuidor';

export interface BankAccount {
  id: string;
  bankName: string;
  bankAccount: string; // CBU/CVU
  bankAlias: string;
  accountHolder: string;
  isDefault: boolean;
}

export interface Shop {
  id: string;
  name: string;
  description: string;
  address: string;
  province: string;
  city: string;
  postalCode: string;
  latitude: string;
  longitude: string;
  type: 'retailer' | 'wholesaler';
  category?: ShopCategory;
  status: string;
  phone: string;
  whatsapp?: string;
  email: string;
  notificationEmail?: string;
  website: string;
  schedule: Schedule;
  logo: string;
  banner: string | null;
  promotionalBanner?: {
    title: string;
    subtitle: string;
    imageUrl: string;
    isActive: boolean;
    createdAt: string;
  } | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  owner?: Owner;
  isOpenNow?: boolean;
  // Datos fiscales
  businessName?: string;
  cuit?: string;
  taxType?: TaxType;
  fiscalAddress?: string;
  // Datos bancarios para recibir pagos (múltiples cuentas)
  bankAccounts?: BankAccount[];
  // Legacy
  bankAccount?: string;
  bankAlias?: string;
  accountHolder?: string;
  bankName?: string;
  // Distribuidor
  distributorCode?: string;
  iibb?: string;
  convenioMultilateral?: boolean;
  // Optional fields that may come from API
  distance?: number;
  productCount?: number;
  categories?: Category[];
  // Código único de tienda (generado al pagar suscripción)
  shopCode?: string;
  shopCodeGeneratedAt?: string;
  // Estadísticas de la tienda
  clickCount?: number;
  averageRating?: number;
  reviewCount?: number;
}

export interface Shift {
  open: string;
  close: string;
}

export interface Schedule {
  [key: string]: {
    shifts: Shift[];
  } | {
    open: string;
    close: string;
  };
}

/**
 * Horario de un día con opción de cerrado y múltiples turnos (para formularios)
 */
export interface DaySchedule {
  shifts: Shift[];
  closed?: boolean;
  splitShift?: boolean; // indica si tiene horario cortado
}

// =============================================================================
// FORM TYPES
// =============================================================================

/**
 * Datos del formulario de producto (crear/editar)
 */
export interface ProductFormData {
  name: string;
  description: string;
  priceRetail: string;
  priceWholesale: string;
  stock: string;
  stockMinimum: string;
  sku: string;
  barcode: string;
  brand: string;
  categoryId: string;
  parentCategoryId: string;
  subcategoryId: string;
}

/**
 * Errores de validación del formulario de producto
 */
export interface ProductFormErrors {
  name?: string;
  priceRetail?: string;
  stock?: string;
  categoryId?: string;
}

export interface Owner {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: string;
  isEmailVerified: boolean;
  passwordResetExpires: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductsResponse {
  data: Product[];
  pagination: Pagination;
}

export interface CategoriesResponse {
  total: number;
  categories: Category[];
}

export interface ShopsResponse {
  data: Shop[];
  pagination: Pagination;
  filters: {
    byRole: string | null;
    showingType: string;
  };
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// =============================================================================
// REQUEST TYPES
// =============================================================================

export interface ImageFile {
  uri: string;
  type?: string;
  name?: string;
}

export interface CreateProductRequest {
  name: string;
  description?: string;
  priceRetail: number;
  priceWholesale?: number;
  stock: number;
  stockMinimum?: number;
  sku?: string;
  barcode?: string;
  brand?: string;
  categoryId: string;
  images?: ImageFile[];
}

export interface UpdateProductRequest {
  name?: string;
  description?: string;
  priceRetail?: number;
  priceWholesale?: number;
  stock?: number;
  stockMinimum?: number;
  sku?: string;
  barcode?: string;
  brand?: string;
  categoryId?: string;
  images?: ImageFile[];
  isActive?: boolean;
}

export type TaxType = 'responsable_inscripto' | 'monotributista' | 'exento';

export interface CreateShopRequest {
  name: string;
  description?: string;
  address: string;
  province: string;
  city: string;
  postalCode: string;
  type: 'retailer' | 'wholesaler';
  category?: ShopCategory;
  phone?: string;
  whatsapp?: string;
  email?: string;
  notificationEmail?: string;
  website?: string;
  latitude?: number;
  longitude?: number;
  schedule?: Schedule;
  logo?: ImageFile;
  banner?: ImageFile;
  // Datos fiscales
  businessName?: string;
  cuit?: string;
  taxType?: TaxType;
  fiscalAddress?: string;
  // Datos bancarios
  bankAccounts?: BankAccount[];
  bankAccount?: string;
  bankAlias?: string;
  accountHolder?: string;
  bankName?: string;
  // Código de distribuidor
  distributorCode?: string;
  iibb?: string;
  convenioMultilateral?: boolean;
}

export interface UpdateShopRequest {
  name?: string;
  description?: string;
  address?: string;
  province?: string;
  city?: string;
  postalCode?: string;
  type?: 'retailer' | 'wholesaler';
  category?: ShopCategory;
  phone?: string;
  whatsapp?: string;
  email?: string;
  notificationEmail?: string;
  website?: string;
  latitude?: number;
  longitude?: number;
  schedule?: Schedule;
  logo?: ImageFile;
  banner?: ImageFile;
  // Datos fiscales
  businessName?: string;
  cuit?: string;
  taxType?: TaxType;
  fiscalAddress?: string;
  // Datos bancarios
  bankAccounts?: BankAccount[];
  bankAccount?: string;
  bankAlias?: string;
  accountHolder?: string;
  bankName?: string;
  // Código distribuidor
  distributorCode?: string;
  iibb?: string;
  convenioMultilateral?: boolean;
}

// =============================================================================
// SEARCH RESPONSE TYPES
// =============================================================================

export interface SearchProductShop {
  id: string;
  name: string;
  type?: string;
  rating?: number;
  reviewCount?: number;
  distance?: number;
}

export interface SearchProduct {
  id: string;
  name: string;
  description: string;
  brand: string;
  priceRetail: number;
  priceWholesale: number;
  stock: number;
  images: string[];
  category: {
    id: string;
    name: string;
  };
  shop: SearchProductShop;
}

export interface SearchProductsResponse {
  data: SearchProduct[];
  total: number;
  query: string;
  cached: boolean;
}
