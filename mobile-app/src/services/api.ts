import axios from 'axios';
import { env } from '../utils/env';
import { secureStorage } from '../utils/secureStorage';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  UpdateLocationRequest,
  UpdateProfileRequest,
  User
} from '../types/auth.types';
import {
  Product,
  ProductsResponse,
  Category,
  CategoriesResponse,
  Shop,
  ShopsResponse,
  CreateProductRequest,
  UpdateProductRequest,
  SearchProductsResponse,
  CreateShopRequest,
  UpdateShopRequest,
} from '../types/product.types';
import {
  Subscription,
  CreateSubscriptionRequest,
  SubscriptionStats,
  PaymentStatusResponse,
  SubscriptionPlanConfig,
} from '../types/subscription.types';
import {
  Cart,
  AddToCartDto,
  UpdateCartItemDto,
  CartActionResponse,
} from '../types/cart.types';
import {
  Order,
  CheckoutResponse,
} from '../types/order.types';
import {
  CheckoutWhatsappDto,
  WhatsappCheckoutResponse,
} from '../types/checkout.types';
import {
  Ticket,
  TicketMessage,
  CreateTicketRequest,
  ReplyToTicketRequest,
  TicketsResponse,
} from '../types/ticket.types';
import {
  Banner,
  RequestBannerData,
  BannerRequestResponse,
} from '../types/banner.types';
import {
  Review,
  ReviewListResponse,
  CreateReviewRequest,
  UpdateReviewRequest,
} from '../types/review.types';
import {
  uploadImage,
  uploadMultipleImages,
  generateTempId,
} from './supabase';

const API_URL = env.API_URL;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar token a todas las peticiones
api.interceptors.request.use(
  async (config) => {
    const token = await secureStorage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// =============================================================================
// AUTH SERVICES
// =============================================================================

export const authService = {
  /**
   * Registrar nuevo usuario
   * POST /api/auth/register
   */
  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', data);
    if (response.data.token) {
      await secureStorage.saveToken(response.data.token);
      await secureStorage.saveUser(response.data.user);
    }
    return response.data;
  },

  /**
   * Iniciar sesión
   * POST /api/auth/login
   */
  login: async (data: LoginRequest): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', data);
    if (response.data.token) {
      await secureStorage.saveToken(response.data.token);
      await secureStorage.saveUser(response.data.user);
    }
    return response.data;
  },

  /**
   * Iniciar sesión con Google
   * POST /api/auth/google
   */
  loginWithGoogle: async (idToken: string, role?: string): Promise<AuthResponse> => {
    const body: Record<string, string> = { idToken };
    if (role) body.role = role;
    const response = await api.post<AuthResponse>('/auth/google', body);
    if (response.data.token) {
      await secureStorage.saveToken(response.data.token);
      await secureStorage.saveUser(response.data.user);
    }
    return response.data;
  },

  /**
   * Enviar email de recuperación de contraseña
   * POST /api/auth/forgot-password
   */
  forgotPassword: async (data: ForgotPasswordRequest): Promise<{ message: string }> => {
    const response = await api.post('/auth/forgot-password', data);
    return response.data;
  },

  /**
   * Restablecer contraseña mediante token
   * POST /api/auth/reset-password
   */
  resetPassword: async (data: ResetPasswordRequest): Promise<{ message: string }> => {
    const response = await api.post('/auth/reset-password', data);
    return response.data;
  },

  /**
   * Obtener usuario autenticado
   * GET /api/auth/me
   */
  getMe: async (): Promise<User> => {
    const response = await api.get<{ user: User }>('/auth/me');
    // Actualizar usuario en AsyncStorage
    await secureStorage.saveUser(response.data.user);
    return response.data.user;
  },

  /**
   * Actualizar ubicación del usuario
   * PATCH /api/auth/location
   */
  updateLocation: async (data: UpdateLocationRequest): Promise<User> => {
    const response = await api.patch<{ message: string; user: User }>('/auth/location', data);
    // Actualizar usuario en AsyncStorage
    await secureStorage.saveUser(response.data.user);
    return response.data.user;
  },

  /**
   * Actualizar perfil del usuario (nombre, teléfono y foto)
   * PATCH /api/users/profile
   *
   * La foto se sube primero a Supabase Storage y luego se envía la URL al backend
   */
  updateProfile: async (data: UpdateProfileRequest & { photoUri?: string; userId?: string }): Promise<User> => {
    let photoUrl: string | undefined;

    // Si hay una nueva foto (URI local), subirla a Supabase
    if (data.photoUri && data.userId) {
      try {
        console.log('📸 Subiendo foto de perfil a Supabase...');
        photoUrl = await uploadImage(data.photoUri, 'user-profile', { userId: data.userId });
        console.log('✅ Foto de perfil subida:', photoUrl);
      } catch (uploadError) {
        console.error('❌ Error al subir foto de perfil:', uploadError);
        throw new Error('Error al subir la foto de perfil. Por favor intenta nuevamente.');
      }
    }

    // Preparar datos para enviar al backend
    const requestBody: UpdateProfileRequest = {};

    if (data.name) requestBody.name = data.name;
    if (data.phone) requestBody.phone = data.phone;
    if (photoUrl) requestBody.photo = photoUrl;
    else if (data.photo) requestBody.photo = data.photo;

    console.log('📤 Request body para backend:', requestBody);

    try {
      const response = await api.patch<{ message: string; user: User }>('/users/profile', requestBody);
      console.log('✅ Response from backend:', response.data);
      // Actualizar usuario en AsyncStorage
      await secureStorage.saveUser(response.data.user);
      return response.data.user;
    } catch (error: any) {
      console.error('❌ API Error en updateProfile:', error);
      console.error('❌ Response status:', error?.response?.status);
      console.error('❌ Response data:', JSON.stringify(error?.response?.data, null, 2));
      throw error;
    }
  },

  /**
   * Registrar push token del dispositivo
   * PATCH /api/auth/push-token
   */
  updatePushToken: async (pushToken: string): Promise<{ message: string }> => {
    const response = await api.patch<{ message: string }>('/auth/push-token', { pushToken });
    return response.data;
  },

  /**
   * Cerrar sesión (local)
   */
  logout: async (): Promise<void> => {
    await secureStorage.deleteToken();
    await secureStorage.deleteUser();
  },

  /**
   * Obtener token almacenado
   */
  getStoredToken: async (): Promise<string | null> => {
    return await secureStorage.getToken();
  },

  /**
   * Obtener usuario almacenado
   */
  getStoredUser: async (): Promise<string | null> => {
    const user = await secureStorage.getUser(); return user ? JSON.stringify(user) : null;
  },

  /**
   * Limpiar todo el AsyncStorage (debugging)
   */
  clearStorage: async (): Promise<void> => {
    await secureStorage.clearAll();
  },
};

// =============================================================================
// CATEGORY SERVICES
// =============================================================================

export const categoryService = {
  /**
   * Listar todas las categorías
   * GET /api/categories
   */
  getAll: async (): Promise<CategoriesResponse> => {
    const response = await api.get<CategoriesResponse>('/categories');
    return response.data;
  },

  /**
   * Obtener detalle de una categoría
   * GET /api/categories/:id
   */
  getById: async (id: string): Promise<Category> => {
    const response = await api.get<Category>(`/categories/${id}`);
    return response.data;
  },

  /**
   * Obtener productos de una categoría (paginados)
   * GET /api/categories/:id/products
   */
  getProductsByCategory: async (
    id: string,
    params?: {
      page?: number;
      limit?: number;
    }
  ): Promise<ProductsResponse> => {
    const response = await api.get<ProductsResponse>(`/categories/${id}/products`, { params });
    return response.data;
  },
};

// =============================================================================
// PRODUCT SERVICES
// =============================================================================

export const productService = {
  /**
   * Listar todos los productos con filtros
   * GET /api/products
   */
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    brand?: string;
    inStock?: boolean;
    minPrice?: number;
    maxPrice?: number;
    shopType?: string;
  }): Promise<ProductsResponse> => {
    const response = await api.get<ProductsResponse>('/products', { params });
    return response.data;
  },

  /**
   * Búsqueda en tiempo real de productos
   * GET /api/products/search
   */
  search: async (params: {
    query: string;
    limit?: number;
    latitude?: number;
    longitude?: number;
    shopType?: string;
  }): Promise<SearchProductsResponse> => {
    const response = await api.get<SearchProductsResponse>('/products/search', { params });
    return response.data;
  },

  /**
   * Obtener detalle de un producto
   * GET /api/products/:id
   */
  getById: async (id: string): Promise<Product> => {
    const response = await api.get<Product>(`/products/${id}`);
    return response.data;
  },

  /**
   * Listar productos de un shop específico
   * GET /api/products/shop/:shopId
   */
  getByShop: async (
    shopId: string,
    params?: {
      page?: number;
      limit?: number;
      search?: string;
      categoryId?: string;
      brand?: string;
      inStock?: boolean;
      minPrice?: number;
      maxPrice?: number;
      includeInactive?: boolean;
    }
  ): Promise<ProductsResponse> => {
    const response = await api.get<ProductsResponse>(`/products/shop/${shopId}`, { params });
    return response.data;
  },

  /**
   * Crear producto con imágenes (solo dueño del shop)
   * POST /api/products/shop/:shopId
   *
   * Las imágenes se suben primero a Supabase Storage y luego se envían las URLs al backend
   */
  create: async (shopId: string, data: CreateProductRequest): Promise<Product> => {
    console.log('🚀 Creando producto en tienda:', shopId);

    // Prepare request body WITHOUT images (backend doesn't accept them in create)
    const requestBody: Record<string, any> = {
      name: data.name,
      priceRetail: data.priceRetail,
      stock: data.stock,
      categoryId: data.categoryId,
    };

    // Optional fields
    if (data.description) requestBody.description = data.description;
    if (data.priceWholesale) requestBody.priceWholesale = data.priceWholesale;
    if (data.sku) requestBody.sku = data.sku;
    if (data.barcode) requestBody.barcode = data.barcode;
    if (data.brand) requestBody.brand = data.brand;

    console.log('📦 Datos del producto:', {
      name: data.name,
      priceRetail: data.priceRetail,
      stock: data.stock,
      categoryId: data.categoryId,
      hasImages: data.images && data.images.length > 0,
    });

    // Create product first without images
    const response = await api.post<any>(`/products/shop/${shopId}`, requestBody, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Extract product from response (backend returns { message, product })
    const product = response.data.product || response.data;
    console.log('✅ Producto creado:', product);
    console.log('📋 ID del producto:', product.id);

    // If there are images, upload them and update the product
    if (data.images && data.images.length > 0 && product.id) {
      try {
        console.log(`📸 Subiendo ${data.images.length} imágenes a Supabase...`);
        const imageUrls = await uploadMultipleImages(
          data.images,
          'product',
          { shopId, productId: product.id }
        );
        console.log('✅ Imágenes subidas a Supabase:', imageUrls);

        // Update product with images
        console.log('🔄 Actualizando producto con imágenes...');
        const updatedResponse = await api.patch<any>(
          `/products/${product.id}`,
          { images: imageUrls },
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );

        const updatedProduct = updatedResponse.data.product || updatedResponse.data;
        console.log('✅ Producto actualizado con imágenes');
        return updatedProduct;
      } catch (imageError: any) {
        console.error('❌❌❌ ERROR AL SUBIR IMÁGENES ❌❌❌');
        console.error('Error completo:', JSON.stringify(imageError, null, 2));
        console.error('Error message:', imageError.message);
        console.error('Error response:', imageError.response?.data);
        console.error('Error status:', imageError.response?.status);
        console.error('Stack trace:', imageError.stack);

        // Show alert to user
        console.error('⚠️ El producto fue creado pero las imágenes no se pudieron subir');

        // Return the product even if image upload fails
        return product;
      }
    }

    return product;
  },

  /**
   * Actualizar producto (solo dueño del shop)
   * PATCH /api/products/:id
   *
   * Las imágenes nuevas se suben a Supabase Storage y se envían las URLs al backend
   */
  update: async (id: string, data: UpdateProductRequest, shopId?: string): Promise<Product> => {
    // Upload new images to Supabase Storage if provided
    let imageUrls: string[] = [];

    try {
      if (data.images && data.images.length > 0) {
        console.log(`📸 Uploading ${data.images.length} new images to Supabase...`);
        imageUrls = await uploadMultipleImages(
          data.images,
          'product',
          { shopId: shopId || 'unknown', productId: id }
        );
        console.log('✅ Images uploaded:', imageUrls);
      }
    } catch (uploadError) {
      console.error('Error uploading images to Supabase:', uploadError);
      throw new Error('Error al subir las imágenes. Por favor intenta nuevamente.');
    }

    // Prepare request body with only modified fields
    const requestBody: Record<string, any> = {};

    if (data.name) requestBody.name = data.name;
    if (data.description) requestBody.description = data.description;
    if (data.priceRetail) requestBody.priceRetail = data.priceRetail;
    if (data.priceWholesale) requestBody.priceWholesale = data.priceWholesale;
    if (data.stock !== undefined) requestBody.stock = data.stock;
    if (data.sku) requestBody.sku = data.sku;
    if (data.barcode) requestBody.barcode = data.barcode;
    if (data.brand) requestBody.brand = data.brand;
    if (data.categoryId) requestBody.categoryId = data.categoryId;
    if (data.isActive !== undefined) requestBody.isActive = data.isActive;

    // Image URLs from Supabase
    if (imageUrls.length > 0) {
      requestBody.images = imageUrls;
    }

    const response = await api.patch<Product>(`/products/${id}`, requestBody, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  },

  /**
   * Eliminar producto (solo dueño del shop)
   * DELETE /api/products/:id
   */
  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/products/${id}`);
    return response.data;
  },
};

// =============================================================================
// SHOP SERVICES
// =============================================================================

export const shopService = {
  /**
   * Listar locales en el mapa con filtros y paginación
   * GET /api/shops
   */
  getAll: async (params?: {
    page?: number;
    limit?: number;
    type?: 'retailer' | 'wholesaler';
    status?: 'pending_payment' | 'active' | 'expired' | 'suspended';
    latitude?: number;
    longitude?: number;
    radius?: number;
    openNow?: boolean;
    product?: string;
    isHighlighted?: boolean;
  }): Promise<ShopsResponse> => {
    const response = await api.get<ShopsResponse>('/shops', { params });
    return response.data;
  },

  /**
   * Obtener detalle de un local con productos paginados
   * GET /api/shops/:id
   */
  getById: async (
    id: string,
    params?: {
      page?: number;
      limit?: number;
    }
  ): Promise<Shop> => {
    const response = await api.get<{ shop: Shop; products: any[]; pagination: any }>(`/shops/${id}`, { params });
    // El backend devuelve { shop: {...}, products: [...], pagination: {...} }
    return response.data.shop;
  },

  /**
   * Obtener mi local (usuario autenticado)
   * GET /api/shops/me
   */
  getMyShop: async (): Promise<Shop> => {
    const response = await api.get<Shop>('/shops/me');
    return response.data;
  },

  /**
   * Registrar un nuevo local
   * POST /api/shops
   *
   * Las imágenes se suben primero a Supabase Storage y luego se envían las URLs al backend
   */
  create: async (data: CreateShopRequest): Promise<Shop> => {
    // Generate a temporary ID for organizing images before shop creation
    const tempShopId = generateTempId();

    console.log('Creating shop with temp ID for images:', tempShopId);

    // Upload images to Supabase Storage first
    let logoUrl: string | undefined;
    let bannerUrl: string | undefined;

    try {
      if (data.logo) {
        console.log('Uploading shop logo to Supabase...');
        logoUrl = await uploadImage(data.logo.uri, 'shop-logo', { shopId: tempShopId });
        console.log('Logo uploaded:', logoUrl);
      }

      if (data.banner) {
        console.log('Uploading shop banner to Supabase...');
        bannerUrl = await uploadImage(data.banner.uri, 'shop-banner', { shopId: tempShopId });
        console.log('Banner uploaded:', bannerUrl);
      }
    } catch (uploadError) {
      console.error('Error uploading images to Supabase:', uploadError);
      throw new Error('Error al subir las imágenes. Por favor intenta nuevamente.');
    }

    // Prepare request body with image URLs
    const requestBody: Record<string, any> = {
      name: data.name,
      address: data.address,
      province: data.province,
      city: data.city,
      type: data.type,
    };

    // Coordinates - required by backend
    if (data.latitude !== undefined) requestBody.latitude = data.latitude;
    if (data.longitude !== undefined) requestBody.longitude = data.longitude;

    // Postal code - required by backend
    if (data.postalCode) requestBody.postalCode = data.postalCode;

    // Optional fields
    if (data.description) requestBody.description = data.description;
    if (data.category) requestBody.category = data.category;
    if (data.phone) requestBody.phone = data.phone;
    if (data.email) requestBody.email = data.email;
    if (data.website) requestBody.website = data.website;
    if (data.schedule) requestBody.schedule = data.schedule;

    // Datos fiscales
    if (data.businessName) requestBody.businessName = data.businessName;
    if (data.cuit) requestBody.cuit = data.cuit;
    if (data.taxType) requestBody.taxType = data.taxType;
    if (data.fiscalAddress) requestBody.fiscalAddress = data.fiscalAddress;
    if (data.iibb) requestBody.iibb = data.iibb;
    if (data.convenioMultilateral !== undefined) requestBody.convenioMultilateral = data.convenioMultilateral;

    // Datos bancarios (múltiples cuentas)
    if (data.bankAccounts && data.bankAccounts.length > 0) {
      requestBody.bankAccounts = data.bankAccounts;
    }
    if (data.bankAccount) requestBody.bankAccount = data.bankAccount;
    if (data.bankAlias) requestBody.bankAlias = data.bankAlias;
    if (data.accountHolder) requestBody.accountHolder = data.accountHolder;
    if (data.bankName) requestBody.bankName = data.bankName;

    // Código distribuidor
    if (data.distributorCode) requestBody.distributorCode = data.distributorCode;

    // Image URLs from Supabase
    if (logoUrl) requestBody.logo = logoUrl;
    if (bannerUrl) requestBody.banner = bannerUrl;

    console.log('Sending shop data to backend:', {
      ...requestBody,
      logo: logoUrl ? 'URL present' : 'absent',
      banner: bannerUrl ? 'URL present' : 'absent',
    });

    const response = await api.post<Shop>('/shops', requestBody, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  },

  /**
   * Actualizar un local (solo dueño)
   * PATCH /api/shops/:id
   *
   * Las imágenes nuevas se suben a Supabase Storage y se envían las URLs al backend
   */
  update: async (id: string, data: UpdateShopRequest): Promise<Shop> => {
    // Upload new images to Supabase Storage if provided
    let logoUrl: string | undefined;
    let bannerUrl: string | undefined;

    try {
      if (data.logo) {
        console.log('Uploading new shop logo to Supabase...');
        logoUrl = await uploadImage(data.logo.uri, 'shop-logo', { shopId: id });
        console.log('Logo uploaded:', logoUrl);
      }

      if (data.banner) {
        console.log('Uploading new shop banner to Supabase...');
        bannerUrl = await uploadImage(data.banner.uri, 'shop-banner', { shopId: id });
        console.log('Banner uploaded:', bannerUrl);
      }
    } catch (uploadError) {
      console.error('Error uploading images to Supabase:', uploadError);
      throw new Error('Error al subir las imágenes. Por favor intenta nuevamente.');
    }

    // Prepare request body with only modified fields
    const requestBody: Record<string, any> = {};

    if (data.name) requestBody.name = data.name;
    if (data.description) requestBody.description = data.description;
    if (data.address) requestBody.address = data.address;
    if (data.province) requestBody.province = data.province;
    if (data.city) requestBody.city = data.city;
    if (data.postalCode) requestBody.postalCode = data.postalCode;
    if (data.type) requestBody.type = data.type;
    if (data.category) requestBody.category = data.category;
    if (data.phone) requestBody.phone = data.phone;
    if (data.email) requestBody.email = data.email;
    if (data.website) requestBody.website = data.website;
    if (data.latitude) requestBody.latitude = data.latitude;
    if (data.longitude) requestBody.longitude = data.longitude;
    if (data.schedule) requestBody.schedule = data.schedule;

    // Datos fiscales
    if (data.businessName !== undefined) requestBody.businessName = data.businessName;
    if (data.cuit !== undefined) requestBody.cuit = data.cuit;
    if (data.taxType !== undefined) requestBody.taxType = data.taxType;
    if (data.fiscalAddress !== undefined) requestBody.fiscalAddress = data.fiscalAddress;
    if (data.iibb !== undefined) requestBody.iibb = data.iibb;
    if (data.convenioMultilateral !== undefined) requestBody.convenioMultilateral = data.convenioMultilateral;

    // Datos bancarios (múltiples cuentas)
    if (data.bankAccounts !== undefined) {
      requestBody.bankAccounts = data.bankAccounts;
    }
    if (data.bankAccount !== undefined) requestBody.bankAccount = data.bankAccount;
    if (data.bankAlias !== undefined) requestBody.bankAlias = data.bankAlias;
    if (data.accountHolder !== undefined) requestBody.accountHolder = data.accountHolder;
    if (data.bankName !== undefined) requestBody.bankName = data.bankName;

    // Código distribuidor
    if (data.distributorCode !== undefined) requestBody.distributorCode = data.distributorCode;

    // Image URLs from Supabase
    if (logoUrl) requestBody.logo = logoUrl;
    if (bannerUrl) requestBody.banner = bannerUrl;

    const response = await api.patch<Shop>(`/shops/${id}`, requestBody, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  },

  /**
   * Eliminar un local (solo dueño)
   * DELETE /api/shops/:id
   */
  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/shops/${id}`);
    return response.data;
  },

  /**
   * Incrementar contador de clicks cuando un usuario visita el perfil de una tienda
   * POST /api/shops/:id/increment-click
   * No requiere autenticación
   */
  incrementClick: async (id: string): Promise<{ message: string; clickCount: number }> => {
    try {
      const response = await api.post(`/shops/${id}/increment-click`);
      return response.data;
    } catch (error) {
      // Silenciar error para no afectar UX
      console.log('Error registrando vista de tienda:', error);
      return { message: 'Error', clickCount: 0 };
    }
  },
};

// =============================================================================
// SUBSCRIPTION SERVICES
// =============================================================================

export const subscriptionService = {
  /**
   * Crear suscripción para el usuario autenticado
   * POST /api/subscriptions
   * El backend asocia la suscripción al shop del usuario basándose en el token
   */
  create: async (data: CreateSubscriptionRequest): Promise<Subscription> => {
    const requestBody: Record<string, any> = {
      plan: data.plan,
    };
    if (data.billingCycle) {
      requestBody.billingCycle = data.billingCycle;
    }
    if (data.autoRenew !== undefined) {
      requestBody.autoRenew = data.autoRenew;
    }
    if (data.launchInstallments !== undefined) {
      requestBody.launchInstallments = data.launchInstallments;
    }

    console.log('Creating subscription with data:', requestBody);
    const response = await api.post<Subscription>('/subscriptions', requestBody);
    return response.data;
  },

  /**
   * Reintentar pago de una suscripción fallida
   * POST /api/subscriptions/:id/retry-payment
   * NOTE: Este endpoint puede no estar implementado en el backend
   */
  retryPayment: async (id: string): Promise<{ message: string; subscription: Subscription }> => {
    try {
      const response = await api.post(`/subscriptions/${id}/retry-payment`);
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        throw new Error('Esta función no está disponible. Contacta al soporte.');
      }
      throw error;
    }
  },

  /**
   * Obtener estado del pago de una suscripción
   * GET /api/subscriptions/:id/payment-status
   * NOTE: Este endpoint puede no estar implementado - usar getMySubscription en su lugar
   */
  getPaymentStatus: async (id: string): Promise<PaymentStatusResponse> => {
    try {
      const response = await api.get<PaymentStatusResponse>(`/subscriptions/${id}/payment-status`);
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        // Fallback: obtener la suscripción y devolver su estado
        const subscription = await subscriptionService.getMySubscription();
        if (subscription) {
          return {
            canRetryPayment: subscription.canRetryPayment,
            attemptsRemaining: subscription.attemptsRemaining,
            status: subscription.status,
            message: `Estado actual: ${subscription.status}`,
            subscription,
          };
        }
        throw new Error('No se encontró la suscripción');
      }
      throw error;
    }
  },

  /**
   * Obtener mi suscripción (del usuario autenticado)
   * GET /api/subscriptions/me
   */
  getMySubscription: async (): Promise<Subscription | null> => {
    try {
      const response = await api.get<Subscription>('/subscriptions/me');
      return response.data;
    } catch (error: any) {
      // Si no hay suscripción, retornar null en lugar de lanzar error
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  /**
   * Obtener suscripción de un shop (deprecated - usar getMySubscription)
   * @deprecated Use getMySubscription instead
   */
  getByShop: async (_shopId: string): Promise<Subscription | null> => {
    // El backend usa /subscriptions/me basado en el token del usuario
    return subscriptionService.getMySubscription();
  },

  /**
   * Cancelar suscripción
   * DELETE /api/subscriptions/:id o DELETE /api/subscriptions/me
   */
  cancel: async (subscriptionId: string): Promise<{ message: string }> => {
    try {
      // Intentar primero con el ID específico
      const response = await api.delete(`/subscriptions/${subscriptionId}`);
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        // Fallback: intentar con /me
        try {
          const response = await api.delete('/subscriptions/me');
          return response.data;
        } catch (fallbackError: any) {
          if (fallbackError.response?.status === 404) {
            throw new Error('No se puede cancelar la suscripción. Contacta al soporte.');
          }
          throw fallbackError;
        }
      }
      throw error;
    }
  },

  /**
   * Obtener planes de suscripción disponibles
   * GET /api/subscriptions/plans
   */
  getPlans: async (targetRole?: string): Promise<SubscriptionPlanConfig[]> => {
    const params: Record<string, string> = {};
    if (targetRole) params.targetRole = targetRole;
    const response = await api.get<{ plans: SubscriptionPlanConfig[] }>('/subscriptions/plans', { params });
    return response.data.plans;
  },

  /**
   * Estadísticas de suscripciones (solo admin)
   * GET /api/subscriptions/stats
   */
  getStats: async (): Promise<SubscriptionStats> => {
    const response = await api.get<SubscriptionStats>('/subscriptions/stats');
    return response.data;
  },
};

// =============================================================================
// USER SERVICES
// =============================================================================

export const userService = {
  /**
   * Actualizar perfil del usuario autenticado
   * PATCH /api/users/profile
   */
  updateProfile: async (data: {
    birthDate?: string;
    gender?: 'female' | 'male' | 'other';
    barrio?: string;
    hasDogs?: boolean;
    hasCats?: boolean;
    hasOtherPets?: boolean;
    pets?: Array<{
      id: string;
      type: 'dog' | 'cat' | 'other';
      name: string;
      breed?: string;
      age?: string;
    }>;
  }): Promise<{ message: string; user: any }> => {
    const response = await api.patch('/users/profile', data);
    return response.data;
  },

  /**
   * Obtener perfil del usuario autenticado
   * GET /api/users/profile
   */
  getProfile: async (): Promise<any> => {
    const response = await api.get('/users/profile');
    return response.data;
  },
};


// =============================================================================
// PROMOTIONAL BANNER SERVICES
// =============================================================================

export const promotionalBannerService = {
  /**
   * Actualizar banner promocional de una tienda (solo plan wholesaler)
   * PATCH /api/shops/:shopId/promotional-banner
   */
  update: async (
    shopId: string,
    data: {
      title: string;
      subtitle: string;
      imageUrl: string;
      isActive?: boolean;
    }
  ): Promise<{ message: string; shop: Shop }> => {
    const response = await api.patch(`/shops/${shopId}/promotional-banner`, data);
    return response.data;
  },

  /**
   * Eliminar banner promocional de una tienda
   * DELETE /api/shops/:shopId/promotional-banner (mediante PATCH con null)
   */
  remove: async (shopId: string): Promise<{ message: string; shop: Shop }> => {
    const response = await api.patch(`/shops/${shopId}/promotional-banner`, {
      title: '',
      subtitle: '',
      imageUrl: '',
      isActive: false,
    });
    return response.data;
  },
};


// =============================================================================
// CART SERVICES
// =============================================================================

export const cartService = {
  /**
   * Obtener el carrito del usuario autenticado
   * GET /api/cart
   */
  getCart: async (): Promise<Cart> => {
    const response = await api.get<Cart>('/cart');
    return response.data;
  },

  /**
   * Agregar producto al carrito
   * POST /api/cart/items
   */
  addToCart: async (data: AddToCartDto): Promise<Cart> => {
    const response = await api.post<CartActionResponse>('/cart/items', data);
    return response.data.cart;
  },

  /**
   * Actualizar cantidad de un ítem del carrito
   * PATCH /api/cart/items/:itemId
   */
  updateCartItem: async (itemId: string, data: UpdateCartItemDto): Promise<Cart> => {
    const response = await api.patch<CartActionResponse>(`/cart/items/${itemId}`, data);
    return response.data.cart;
  },

  /**
   * Eliminar un ítem del carrito
   * DELETE /api/cart/items/:itemId
   */
  removeCartItem: async (itemId: string): Promise<Cart> => {
    const response = await api.delete<CartActionResponse>(`/cart/items/${itemId}`);
    return response.data.cart;
  },

  /**
   * Vaciar el carrito completo
   * DELETE /api/cart
   */
  clearCart: async (): Promise<{ message: string }> => {
    const response = await api.delete<{ message: string; cart: Cart }>('/cart');
    return { message: response.data.message };
  },
};


// =============================================================================
// ORDER SERVICES
// =============================================================================

export const orderService = {
  /**
   * Crear checkout desde el carrito
   * POST /api/orders/checkout
   */
  createCheckout: async (): Promise<CheckoutResponse> => {
    const response = await api.post<CheckoutResponse>('/orders/checkout');
    return response.data;
  },

  /**
   * Crear checkout vía WhatsApp
   * POST /api/orders/checkout/whatsapp
   */
  createWhatsappCheckout: async (data: CheckoutWhatsappDto): Promise<WhatsappCheckoutResponse> => {
    const response = await api.post<WhatsappCheckoutResponse>('/orders/checkout/whatsapp', data);
    return response.data;
  },

  /**
   * Obtener todas las órdenes del usuario
   * GET /api/orders
   */
  getOrders: async (): Promise<Order[]> => {
    const response = await api.get<Order[]>('/orders');
    return response.data;
  },

  /**
   * Obtener detalle de una orden
   * GET /api/orders/:id
   */
  getOrder: async (orderId: string): Promise<Order> => {
    const response = await api.get<Order>(`/orders/${orderId}`);
    return response.data;
  },
};



// =============================================================================
// TICKET SERVICES
// =============================================================================

export const ticketService = {
  /**
   * Crear un nuevo ticket
   * POST /api/tickets
   */
  create: async (data: CreateTicketRequest): Promise<{ message: string; ticket: Ticket }> => {
    const response = await api.post('/tickets', data);
    return response.data;
  },

  /**
   * Obtener todos los tickets del usuario autenticado
   * GET /api/tickets/my-tickets
   */
  getAll: async (params?: {
    status?: string;
    priority?: string;
    category?: string;
    page?: number;
    limit?: number;
  }): Promise<TicketsResponse> => {
    const response = await api.get<TicketsResponse>('/tickets/my-tickets', { params });
    return response.data;
  },

  /**
   * Obtener detalle de un ticket con todos sus mensajes
   * GET /api/tickets/:id
   */
  getById: async (id: string): Promise<Ticket> => {
    const response = await api.get<Ticket>(`/tickets/${id}`);
    return response.data;
  },

  /**
   * Responder a un ticket
   * POST /api/tickets/:id/reply
   */
  reply: async (id: string, data: ReplyToTicketRequest): Promise<{ message: string; reply: TicketMessage }> => {
    const response = await api.post(`/tickets/${id}/reply`, data);
    return response.data;
  },
};


// =============================================================================
// BANNER SERVICES
// =============================================================================

export const bannerService = {
  /**
   * Obtener banners activos para mostrar en Home
   * GET /api/banners/active
   * @param viewerRole - Rol del usuario que visualiza (client, retailer, wholesaler)
   */
  getActiveBanners: async (viewerRole?: string, placement?: string, province?: string, city?: string): Promise<Banner[]> => {
    const params: Record<string, string> = {};
    if (viewerRole) params.viewerRole = viewerRole;
    if (placement) params.placement = placement;
    if (province) params.province = province;
    if (city) params.city = city;
    const response = await api.get<Banner[]>('/banners/active', { params });
    return response.data;
  },

  /**
   * Solicitar un banner publicitario (requiere suscripción activa)
   * POST /api/banners/request
   * Si incluye imagen, se sube primero a Supabase Storage
   */
  requestBanner: async (data: RequestBannerData): Promise<BannerRequestResponse> => {
    let imageUrl: string | undefined;

    // Si hay imagen, subirla a Supabase Storage
    if (data.image) {
      try {
        imageUrl = await uploadImage(data.image.uri, 'banner-request', {});
        console.log('📷 Imagen del banner subida:', imageUrl);
      } catch (error) {
        console.error('Error subiendo imagen del banner:', error);
        throw new Error('No se pudo subir la imagen del banner');
      }
    }

    // Enviar solicitud con la URL de la imagen
    const response = await api.post<BannerRequestResponse>('/banners/request', {
      title: data.title,
      description: data.description,
      requestMessage: data.requestMessage,
      imageUrl: imageUrl,
    });
    return response.data;
  },

  /**
   * Obtener mi solicitud de banner actual
   * GET /api/banners/my-request
   */
  getMyRequest: async (): Promise<Banner | null> => {
    try {
      const response = await api.get<Banner>('/banners/my-request');
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },
};

// =============================================================================
// REVIEW SERVICE
// =============================================================================
export const reviewService = {
  /**
   * Obtener reseñas de una tienda
   * GET /api/reviews/shop/:shopId
   */
  getByShop: async (shopId: string): Promise<ReviewListResponse> => {
    const response = await api.get<ReviewListResponse>(`/reviews/shop/${shopId}`);
    return response.data;
  },

  /**
   * Obtener mi reseña para una tienda
   * GET /api/reviews/shop/:shopId/me
   */
  getMyReview: async (shopId: string): Promise<Review | null> => {
    try {
      const response = await api.get<Review>(`/reviews/shop/${shopId}/me`);
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  /**
   * Crear una reseña
   * POST /api/reviews
   */
  create: async (data: CreateReviewRequest): Promise<Review> => {
    const response = await api.post<Review>('/reviews', data);
    return response.data;
  },

  /**
   * Actualizar una reseña
   * PATCH /api/reviews/:id
   */
  update: async (id: string, data: UpdateReviewRequest): Promise<Review> => {
    const response = await api.patch<Review>(`/reviews/${id}`, data);
    return response.data;
  },

  /**
   * Eliminar una reseña
   * DELETE /api/reviews/:id
   */
  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete<{ message: string }>(`/reviews/${id}`);
    return response.data;
  },
};

export default api;
