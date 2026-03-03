import { ApiProperty } from '@nestjs/swagger';
import { Shop, ShopType, ShopStatus, ShopCategory } from '../entities/shop.entity';

// DTO para Owner en respuestas de Shop (todos los campos para Swagger)
export class OwnerBasicDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  phone?: string;

  @ApiProperty({ required: false })
  province?: string;

  @ApiProperty({ required: false })
  city?: string;

  @ApiProperty({ required: false })
  address?: string;

  @ApiProperty({ required: false })
  postalCode?: string;

  @ApiProperty({ required: false })
  latitude?: number;

  @ApiProperty({ required: false })
  longitude?: number;

  @ApiProperty()
  role: string;

  @ApiProperty()
  isEmailVerified: boolean;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromEntity(user: any): OwnerBasicDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      province: user.province,
      city: user.city,
      address: user.address,
      postalCode: user.postalCode,
      latitude: user.latitude,
      longitude: user.longitude,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}

// DTO simplificado para Product en respuestas de Shop
export class ProductBasicDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  priceRetail: number;

  @ApiProperty({ required: false })
  priceWholesale?: number;

  @ApiProperty()
  stock: number;

  @ApiProperty({ type: [String] })
  images: string[];

  static fromEntity(product: any): ProductBasicDto {
    return {
      id: product.id,
      name: product.name,
      priceRetail: product.priceRetail,
      priceWholesale: product.priceWholesale,
      stock: product.stock,
      images: product.images || [],
    };
  }
}

// DTO de respuesta para Shop individual
export class ShopResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty()
  address: string;

  @ApiProperty({ required: false })
  province?: string;

  @ApiProperty({ required: false })
  city?: string;

  @ApiProperty()
  postalCode: string;

  @ApiProperty()
  latitude: number;

  @ApiProperty()
  longitude: number;

  @ApiProperty({ enum: ShopType })
  type: ShopType;

  @ApiProperty({ enum: ShopCategory, required: false })
  category?: ShopCategory;

  @ApiProperty({ enum: ShopStatus })
  status: ShopStatus;

  @ApiProperty({ required: false })
  isOpenNow?: boolean;

  @ApiProperty({ required: false })
  phone?: string;

  @ApiProperty({ required: false })
  email?: string;

  @ApiProperty({ required: false })
  website?: string;

  @ApiProperty({ required: false, type: Object })
  schedule?: any;

  @ApiProperty({ required: false })
  logo?: string;

  @ApiProperty({ required: false })
  banner?: string;

  @ApiProperty()
  isActive: boolean;

  // Múltiples cuentas bancarias
  @ApiProperty({ required: false, type: [Object], description: 'Lista de cuentas bancarias' })
  bankAccounts?: {
    id: string;
    bankName: string;
    bankAccount: string;
    bankAlias: string;
    accountHolder: string;
    isDefault: boolean;
  }[];

  // Legacy (retrocompatibilidad)
  @ApiProperty({ required: false })
  bankAccount?: string;

  @ApiProperty({ required: false })
  bankAlias?: string;

  @ApiProperty({ required: false })
  accountHolder?: string;

  @ApiProperty({ required: false })
  bankName?: string;

  // Datos fiscales (públicos)
  @ApiProperty({ required: false })
  businessName?: string;

  @ApiProperty({ required: false })
  cuit?: string;

  @ApiProperty({ required: false })
  taxType?: string;

  @ApiProperty({ required: false })
  fiscalAddress?: string;

  @ApiProperty({ required: false, description: 'Código de autorización para distribuidores' })
  distributorCode?: string;

  @ApiProperty({ required: false, description: 'Número de inscripción en Ingresos Brutos' })
  iibb?: string;

  @ApiProperty({ required: false, description: 'Inscripto en Convenio Multilateral' })
  convenioMultilateral?: boolean;

  @ApiProperty({ type: () => OwnerBasicDto, required: false })
  owner?: OwnerBasicDto;

  @ApiProperty({ type: [ProductBasicDto], required: false })
  products?: ProductBasicDto[];

  // Estadísticas de la tienda
  @ApiProperty({ description: 'Número de visitas/clicks al perfil de la tienda' })
  clickCount: number;

  @ApiProperty({ description: 'Rating promedio de la tienda (1-5)', required: false })
  averageRating?: number;

  @ApiProperty({ description: 'Número total de reseñas', required: false })
  reviewCount?: number;

  // Acceso gratuito y features
  @ApiProperty({ required: false, description: 'Si la tienda tiene acceso gratuito' })
  isFreeAccess?: boolean;

  @ApiProperty({ required: false, description: 'Si la tienda tiene estadísticas avanzadas habilitadas' })
  hasAdvancedStats?: boolean;

  // Código único de tienda
  @ApiProperty({ required: false, description: 'Código único de tienda (generado al pagar suscripción)' })
  shopCode?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  // Helper: normaliza un día de schedule a array de shifts (retrocompatible)
  private static normalizeShifts(dayData: any): { open: string; close: string }[] {
    if (!dayData) return [];
    if (dayData.shifts && Array.isArray(dayData.shifts)) {
      return dayData.shifts;
    }
    if (dayData.open && dayData.close) {
      return [{ open: dayData.open, close: dayData.close }];
    }
    return [];
  }

  // Método helper para calcular si está abierto
  private static calculateIsOpenNow(schedule: any): boolean {
    if (!schedule) return false;

    const now = new Date();
    const argentinaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Buenos_Aires' }));
    const currentDay = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][argentinaTime.getDay()];
    const currentTime = argentinaTime.toTimeString().slice(0, 5); // HH:MM format

    const shifts = this.normalizeShifts(schedule[currentDay]);
    return shifts.some(shift => currentTime >= shift.open && currentTime <= shift.close);
  }

  // Retrocompatibilidad: si bankAccounts está vacío pero existen campos legacy, crear entrada
  private static resolveBankAccounts(shop: Shop): ShopResponseDto['bankAccounts'] {
    if (shop.bankAccounts && shop.bankAccounts.length > 0) {
      return shop.bankAccounts;
    }
    // Migrar campos legacy a array
    if (shop.bankAccount || shop.bankAlias) {
      return [{
        id: 'legacy',
        bankName: shop.bankName || '',
        bankAccount: shop.bankAccount || '',
        bankAlias: shop.bankAlias || '',
        accountHolder: shop.accountHolder || '',
        isDefault: true,
      }];
    }
    return [];
  }

  static fromEntity(shop: Shop, includeOwner = false, includeProducts = false): ShopResponseDto {
    // Calcular rating promedio si hay reviews
    let averageRating: number | undefined;
    let reviewCount = 0;

    if (shop.reviews && shop.reviews.length > 0) {
      reviewCount = shop.reviews.length;
      const totalRating = shop.reviews.reduce((sum, review) => sum + review.rating, 0);
      averageRating = Math.round((totalRating / reviewCount) * 10) / 10; // Redondear a 1 decimal
    }

    const dto: ShopResponseDto = {
      id: shop.id,
      name: shop.name,
      description: shop.description,
      address: shop.address,
      province: shop.province,
      city: shop.city,
      postalCode: shop.postalCode,
      latitude: shop.latitude,
      longitude: shop.longitude,
      type: shop.type,
      category: shop.category,
      status: shop.status,
      isOpenNow: this.calculateIsOpenNow(shop.schedule),
      phone: shop.phone,
      email: shop.email,
      website: shop.website,
      schedule: shop.schedule,
      logo: shop.logo,
      banner: shop.banner,
      isActive: shop.isActive,
      bankAccounts: this.resolveBankAccounts(shop),
      bankAccount: shop.bankAccount,
      bankAlias: shop.bankAlias,
      accountHolder: shop.accountHolder,
      bankName: shop.bankName,
      businessName: shop.businessName,
      cuit: shop.cuit,
      taxType: shop.taxType,
      fiscalAddress: shop.fiscalAddress,
      distributorCode: shop.distributorCode,
      iibb: shop.iibb,
      convenioMultilateral: shop.convenioMultilateral,
      // Estadísticas
      clickCount: shop.clickCount || 0,
      averageRating,
      reviewCount,
      isFreeAccess: shop.isFreeAccess || false,
      hasAdvancedStats: shop.hasAdvancedStats || false,
      shopCode: shop.shopCode,
      createdAt: shop.createdAt,
      updatedAt: shop.updatedAt,
    };

    if (includeOwner && shop.owner) {
      dto.owner = OwnerBasicDto.fromEntity(shop.owner);
    }

    if (includeProducts && shop.products) {
      dto.products = shop.products.map((p) => ProductBasicDto.fromEntity(p));
    }

    return dto;
  }
}

// DTO de respuesta para lista de shops
export class ShopListResponseDto {
  @ApiProperty({ type: [ShopResponseDto] })
  data: ShopResponseDto[];

  @ApiProperty({
    type: 'object',
    properties: {
      total: { type: 'number' },
      page: { type: 'number' },
      limit: { type: 'number' },
      totalPages: { type: 'number' },
      hasNextPage: { type: 'boolean' },
      hasPrevPage: { type: 'boolean' },
    },
  })
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}
