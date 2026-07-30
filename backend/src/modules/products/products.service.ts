import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { Product } from './entities/product.entity';
import { CreateProductDto } from './dtos/create-product.dto';
import { UpdateProductDto } from './dtos/update-product.dto';
import { FilterProductsDto } from './dtos/filter-products.dto';
import { SearchProductsDto } from './dtos/search-products.dto';
import { ProductResponseDto } from './dtos/product-response.dto';
import { User } from '../users/entities/user.entity';
import { Shop, ShopStatus } from '../shops/entities/shop.entity';
import { Category } from '../categories/entities/category.entity';
import { RedisService } from '../../common/redis/redis.service';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(Category)
    private categoryRepository: Repository<Category>,
    private redisService: RedisService,
  ) {}

  async create(
    createProductDto: CreateProductDto,
    shopId: string,
    user: User,
  ) {
    const shop = await this.shopRepository.findOne({
      where: { id: shopId },
      relations: ['owner'],
    });

    if (!shop) {
      throw new NotFoundException('Local no encontrado');
    }

    if (shop.owner.id !== user.id) {
      throw new ForbiddenException('No tienes permiso para agregar productos a este local');
    }

    if (shop.status !== ShopStatus.ACTIVE && !shop.isFreeAccess) {
      throw new ForbiddenException(
        'Tu tienda requiere una suscripción activa para crear productos',
      );
    }

    const category = await this.categoryRepository.findOne({
      where: { id: createProductDto.categoryId },
    });

    if (!category) {
      throw new NotFoundException('Categoría no encontrada');
    }

    // Generar productCode secuencial para esta tienda
    const lastProduct = await this.productRepository
      .createQueryBuilder('product')
      .where('product.shopId = :shopId', { shopId })
      .andWhere('product.productCode IS NOT NULL')
      .orderBy('product.productCode', 'DESC')
      .getOne();

    const nextCode = lastProduct?.productCode
      ? String(parseInt(lastProduct.productCode, 10) + 1).padStart(3, '0')
      : '001';

    const product = this.productRepository.create({
      ...createProductDto,
      shopId,
      shopCode: shop.shopCode,
      productCode: nextCode,
    });

    const savedProduct = await this.productRepository.save(product);

    // 🗑️ INVALIDAR CACHE
    await this.redisService.deleteKeysByPattern('products:search:*');
    await this.redisService.deleteKeysByPattern(`products:shop:${shopId}:*`);

    // Cargar relaciones para el DTO
    const productWithRelations = await this.productRepository.findOne({
      where: { id: savedProduct.id },
      relations: ['shop', 'category'],
    });

    if (!productWithRelations) {
      throw new NotFoundException('Error al cargar el producto creado');
    }

    return {
      message: 'Producto creado exitosamente',
      product: ProductResponseDto.fromEntity(productWithRelations, true),
    };
  }

  async findAll(filters: FilterProductsDto) {
    // 🚀 CHECK CACHE PRIMERO
    const cacheKey = `products:all:${JSON.stringify(filters)}`;
    const cached = await this.redisService.getJSON(cacheKey);

    if (cached) {
      return { ...cached, cached: true };
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const query = this.productRepository.createQueryBuilder('product');

    query.andWhere('product.isActive = :isActive', { isActive: true });

    if (filters.search) {
      query.andWhere('LOWER(product.name) LIKE LOWER(:search)', {
        search: `%${filters.search}%`,
      });
    }

    if (filters.categoryId) {
      const filterCategory = await this.categoryRepository.findOne({
        where: { id: filters.categoryId },
        relations: ['subcategories'],
      });

      if (filterCategory) {
        const categoryIds = [filters.categoryId];
        // Si es categoría padre, incluir todas sus subcategorías
        if (!filterCategory.parentId && filterCategory.subcategories?.length > 0) {
          categoryIds.push(...filterCategory.subcategories.map(s => s.id));
        }
        query.andWhere('product.categoryId IN (:...categoryIds)', { categoryIds });
      } else {
        query.andWhere('product.categoryId = :categoryId', {
          categoryId: filters.categoryId,
        });
      }
    }

    if (filters.brand) {
      query.andWhere('LOWER(product.brand) = LOWER(:brand)', {
        brand: filters.brand,
      });
    }

    if (filters.inStock) {
      query.andWhere('product.stock > 0');
    }

    if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
      query.andWhere('product.priceRetail BETWEEN :minPrice AND :maxPrice', {
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
      });
    } else if (filters.minPrice !== undefined) {
      query.andWhere('product.priceRetail >= :minPrice', {
        minPrice: filters.minPrice,
      });
    } else if (filters.maxPrice !== undefined) {
      query.andWhere('product.priceRetail <= :maxPrice', {
        maxPrice: filters.maxPrice,
      });
    }

    query.leftJoinAndSelect('product.shop', 'shop');
    query.leftJoinAndSelect('product.category', 'category');

    // Excluir productos de tiendas suspendidas (excepto las de acceso gratuito)
    query.andWhere('(shop.status = :activeStatus OR shop.isFreeAccess = true)', { activeStatus: ShopStatus.ACTIVE });

    // Filtrar por tipo de tienda (visibilidad según rol del usuario)
    if (filters.shopType) {
      query.andWhere('shop.type = :shopType', { shopType: filters.shopType });
    }

    const total = await query.getCount();

    query.skip(skip).take(limit);

    this.applySorting(query, filters.sortBy || 'brand');

    const products = await query.getMany();

    const totalPages = Math.ceil(total / limit);

    const result = {
      data: products.map((product) => ProductResponseDto.fromEntity(product, true)),
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };

    // 🚀 GUARDAR EN CACHE (5 minutos)
    await this.redisService.setJSON(cacheKey, { ...result, cached: true }, 300);

    return result;
  }

  async findByShop(shopId: string, filters: FilterProductsDto, user?: User | null) {
    // 🚀 CHECK CACHE PRIMERO
    const cacheKey = `products:shop:${shopId}:${JSON.stringify(filters)}`;
    const cached = await this.redisService.getJSON(cacheKey);

    if (cached) {
      return { ...cached, cached: true };
    }

    const shop = await this.shopRepository.findOne({
      where: { id: shopId },
      relations: ['owner'],
    });

    if (!shop) {
      throw new NotFoundException('Local no encontrado');
    }

    // Bloquear acceso público a productos de tiendas suspendidas (excepto dueño y freeAccess)
    const isOwner = user && shop.owner && shop.owner.id === user.id;
    if (shop.status !== ShopStatus.ACTIVE && !shop.isFreeAccess && !isOwner) {
      throw new NotFoundException('Local no encontrado');
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const query = this.productRepository.createQueryBuilder('product');

    query.andWhere('product.shopId = :shopId', { shopId });
    if (!filters.includeInactive) {
      query.andWhere('product.isActive = :isActive', { isActive: true });
    }

    if (filters.inStock) {
      query.andWhere('product.stock > 0');
    }

    if (filters.categoryId) {
      const filterCategory = await this.categoryRepository.findOne({
        where: { id: filters.categoryId },
        relations: ['subcategories'],
      });

      if (filterCategory) {
        const categoryIds = [filters.categoryId];
        if (!filterCategory.parentId && filterCategory.subcategories?.length > 0) {
          categoryIds.push(...filterCategory.subcategories.map(s => s.id));
        }
        query.andWhere('product.categoryId IN (:...categoryIds)', { categoryIds });
      } else {
        query.andWhere('product.categoryId = :categoryId', {
          categoryId: filters.categoryId,
        });
      }
    }

    if (filters.search) {
      query.andWhere('LOWER(product.name) LIKE LOWER(:search)', {
        search: `%${filters.search}%`,
      });
    }

    query.leftJoinAndSelect('product.category', 'category');

    const total = await query.getCount();

    query.skip(skip).take(limit);
    this.applySorting(query, filters.sortBy || 'brand');

    const products = await query.getMany();

    const totalPages = Math.ceil(total / limit);

    const result = {
      data: products.map((product) => ProductResponseDto.fromEntity(product, true)),
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };

    // 🚀 GUARDAR EN CACHE (5 minutos)
    await this.redisService.setJSON(cacheKey, { ...result, cached: true }, 300);

    return result;
  }

  async findOne(id: string) {
    // 🚀 CHECK CACHE PRIMERO
    const cacheKey = `product:${id}`;
    const cached = await this.redisService.getJSON(cacheKey);

    if (cached) {
      return cached;
    }

    const product = await this.productRepository.findOne({
      where: { id },
      relations: ['shop', 'shop.owner', 'category'],
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    // Bloquear acceso a productos de tiendas suspendidas (excepto freeAccess)
    if (product.shop.status !== ShopStatus.ACTIVE && !product.shop.isFreeAccess) {
      throw new NotFoundException('Producto no encontrado');
    }

    const result = ProductResponseDto.fromEntity(product, true);

    // 🚀 GUARDAR EN CACHE (5 minutos)
    await this.redisService.setJSON(cacheKey, result, 300);

    return result;
  }

  /**
   * Búsqueda en tiempo real de productos con información de la tienda
   * Optimizado para autocompletado mientras el usuario tipea
   */
  async searchProducts(searchDto: SearchProductsDto) {
    const limit = searchDto.limit || 10;
    const query = searchDto.query.trim();
    const { latitude, longitude } = searchDto;

    // 🚀 CHECK CACHE PRIMERO (incluir lat/lng en cache key)
    const cacheKey = `products:search:${query}:${limit}:${latitude || 'null'}:${longitude || 'null'}`;
    const cached = await this.redisService.getJSON(cacheKey);

    if (cached) {
      return { ...cached, cached: true };
    }

    // Construcción de query con rating promedio y distancia opcional
    const queryBuilder = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.shop', 'shop')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoin('shop.reviews', 'review')
      .addSelect('COALESCE(ROUND(AVG(review.rating)::numeric, 1), 0)', 'shop_avgRating')
      .addSelect('COUNT(review.id)', 'shop_reviewCount');

    // Si se proporcionan coordenadas, calcular distancia usando Haversine
    if (latitude !== undefined && longitude !== undefined) {
      queryBuilder.addSelect(
        `(
          6371 * acos(
            cos(radians(:latitude)) *
            cos(radians(shop.latitude)) *
            cos(radians(shop.longitude) - radians(:longitude)) +
            sin(radians(:latitude)) *
            sin(radians(shop.latitude))
          )
        )`,
        'shop_distance'
      );
      queryBuilder.setParameter('latitude', latitude);
      queryBuilder.setParameter('longitude', longitude);
    }

    queryBuilder
      .where('product.isActive = :isActive', { isActive: true })
      .andWhere('shop.isActive = :shopIsActive', { shopIsActive: true })
      .andWhere('(shop.status = :shopStatus OR shop.isFreeAccess = true)', { shopStatus: ShopStatus.ACTIVE })
      .andWhere(
        '(LOWER(product.name) LIKE LOWER(:query) OR LOWER(product.brand) LIKE LOWER(:query) OR LOWER(product.description) LIKE LOWER(:query))',
        { query: `%${query}%` }
      );

    // Filtrar por tipo de tienda (visibilidad según rol del usuario)
    if (searchDto.shopType) {
      queryBuilder.andWhere('shop.type = :shopType', { shopType: searchDto.shopType });
    }

    queryBuilder
      .groupBy('product.id')
      .addGroupBy('shop.id')
      .addGroupBy('category.id');

    // Ordenar por distancia si hay coordenadas, sino alfabéticamente
    if (latitude !== undefined && longitude !== undefined) {
      queryBuilder.orderBy('shop_distance', 'ASC');
    } else {
      queryBuilder.orderBy('product.name', 'ASC');
    }

    queryBuilder.take(limit);

    const products = await queryBuilder.getRawAndEntities();

    // Formatear respuesta con información relevante
    const results = products.entities.map((product, index) => {
      const rawData = products.raw[index];
      const shopData: any = {
        id: product.shop.id,
        name: product.shop.name,
        rating: parseFloat(rawData.shop_avgRating) || 0,
        reviewCount: parseInt(rawData.shop_reviewCount) || 0,
      };

      // Agregar distancia solo si se proporcionaron coordenadas
      if (latitude !== undefined && longitude !== undefined && rawData.shop_distance !== undefined) {
        shopData.distance = parseFloat(parseFloat(rawData.shop_distance).toFixed(2)); // en km
      }

      return {
        id: product.id,
        name: product.name,
        description: product.description,
        brand: product.brand,
        priceRetail: product.priceRetail,
        priceWholesale: product.priceWholesale,
        stock: product.stock,
        images: product.images && product.images.length > 0 ? [product.images[0]] : [], // Solo primera imagen
        category: product.category ? {
          id: product.category.id,
          name: product.category.name,
        } : null,
        shop: shopData,
      };
    });

    const result = {
      data: results,
      total: results.length,
      query: query,
    };

    // 🚀 GUARDAR EN CACHE (3 minutos - tiempo más corto para búsquedas)
    await this.redisService.setJSON(cacheKey, result, 180);

    return result;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
    user: User,
  ) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: ['shop', 'shop.owner'],
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    if (product.shop.owner.id !== user.id) {
      throw new ForbiddenException('No tienes permiso para editar este producto');
    }

    if (product.shop.status !== ShopStatus.ACTIVE && !product.shop.isFreeAccess) {
      throw new ForbiddenException(
        'Tu tienda requiere una suscripción activa para editar productos',
      );
    }

    if (updateProductDto.categoryId) {
      const category = await this.categoryRepository.findOne({
        where: { id: updateProductDto.categoryId },
      });

      if (!category) {
        throw new NotFoundException('Categoría no encontrada');
      }
    }

    // Manejar imágenes: prioridad a 'images', fallback a 'imagesBase64'
    if (updateProductDto.images && updateProductDto.images.length > 0) {
      product.images = updateProductDto.images;
    } else if (updateProductDto.imagesBase64 && updateProductDto.imagesBase64.length > 0) {
      product.images = updateProductDto.imagesBase64;
    }

    // Excluir campos de imágenes del assign para evitar duplicados
    const { imagesBase64, images, ...dtoWithoutImages } = updateProductDto;
    Object.assign(product, dtoWithoutImages);
    const savedProduct = await this.productRepository.save(product);

    // 🗑️ INVALIDAR CACHE
    await this.redisService.del(`product:${id}`);
    await this.redisService.deleteKeysByPattern('products:search:*');
    await this.redisService.deleteKeysByPattern(`products:shop:${product.shopId}:*`);

    // Cargar relaciones para el DTO
    const productWithRelations = await this.productRepository.findOne({
      where: { id: savedProduct.id },
      relations: ['shop', 'category'],
    });

    if (!productWithRelations) {
      throw new NotFoundException('Error al cargar el producto actualizado');
    }

    return {
      message: 'Producto actualizado exitosamente',
      product: ProductResponseDto.fromEntity(productWithRelations, true),
    };
  }

  async remove(id: string, user: User) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: ['shop', 'shop.owner'],
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    if (product.shop.owner.id !== user.id) {
      throw new ForbiddenException('No tienes permiso para eliminar este producto');
    }

    product.isActive = false;
    await this.productRepository.save(product);

    // 🗑️ INVALIDAR CACHE
    await this.redisService.del(`product:${id}`);
    await this.redisService.deleteKeysByPattern('products:search:*');
    await this.redisService.deleteKeysByPattern(`products:shop:${product.shopId}:*`);

    return {
      message: 'Producto eliminado exitosamente',
    };
  }

  private applySorting(query: any, sortBy: string) {
    switch (sortBy) {
      case 'brand':
        query.orderBy('product.brand', 'ASC');
        query.addOrderBy('product.name', 'ASC');
        break;
      case 'name':
        query.orderBy('product.name', 'ASC');
        break;
      case 'price_asc':
        query.orderBy('product.priceRetail', 'ASC');
        break;
      case 'price_desc':
        query.orderBy('product.priceRetail', 'DESC');
        break;
      case 'newest':
        query.orderBy('product.createdAt', 'DESC');
        break;
      default:
        query.orderBy('product.brand', 'ASC');
        query.addOrderBy('product.name', 'ASC');
        break;
    }
  }
}