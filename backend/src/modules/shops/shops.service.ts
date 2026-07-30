// ============================================
// shops.service.ts (CORREGIDO + MÉTODOS COMPLETOS)
// ============================================

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Shop, ShopStatus, ShopType } from './entities/shop.entity';
import { CreateShopDto } from './dtos/create-shop.dto';
  import { UpdateShopDto } from './dtos/update-shop.dto';
import { FilterShopsDto } from './dtos/filter-shops.dto';
import { ShopResponseDto } from './dtos/shop-response.dto';
import { User, UserRole } from '../users/entities/user.entity';
import { Product } from '../products/entities/product.entity';
import { RedisService } from '../../common/redis/redis.service';

@Injectable()
export class ShopsService {
  constructor(
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private redisService: RedisService,
    private dataSource: DataSource,
  ) {}

  // ============================================
  // CREATE SHOP — Opción A
  // ============================================
  async create(
    createShopDto: CreateShopDto,
    owner: User,
  ) {
    // Validación horarios
    if (createShopDto.schedule) {
      this.validateSchedule(createShopDto.schedule);
    }

    // Validar dirección completa
    if (!createShopDto.address || !createShopDto.city || !createShopDto.province) {
      throw new BadRequestException(
        'Debes proporcionar dirección, ciudad y provincia para registrar el local.',
      );
    }

    // Coordenadas REQUERIDAS desde el frontend (LocationPicker)
    // Ya no se hace geocoding en el backend
    const latitude = createShopDto.latitude;
    const longitude = createShopDto.longitude;
    const formattedAddress = `${createShopDto.address}, ${createShopDto.city}, ${createShopDto.province}`;

    const shop = this.shopRepository.create({
      ...createShopDto,
      latitude,
      longitude,
      owner: { id: owner.id },
      status: ShopStatus.ACTIVE,
    });

    const savedShop = await this.shopRepository.save(shop);

    // Actualizar el rol del usuario según el tipo de tienda
    const newRole = createShopDto.type === ShopType.WHOLESALER
      ? UserRole.WHOLESALER
      : UserRole.RETAILER;

    if (owner.role !== newRole) {
      await this.userRepository.update(owner.id, { role: newRole });
    }

    await this.redisService.deleteKeysByPattern('shops:location:*');

    // Cargar relaciones para el DTO
    const shopWithRelations = await this.shopRepository.findOne({
      where: { id: savedShop.id },
      relations: ['owner'],
    });

    if (!shopWithRelations) {
      throw new NotFoundException('Error al cargar el local creado');
    }

    return {
      message: 'Local registrado exitosamente.',
      shop: ShopResponseDto.fromEntity(shopWithRelations, true, false),
      geocodedAddress: formattedAddress,
    };
  }


  // ============================================
  // UPDATE SHOP
  // ============================================
  async update(
    id: string,
    updateShopDto: UpdateShopDto,
    user: User,
  ) {
    const shop = await this.shopRepository.findOne({
      where: { id },
      relations: ['owner'],
    });

    if (!shop) throw new NotFoundException('Local no encontrado');
    if (shop.owner.id !== user.id)
      throw new ForbiddenException('No tienes permiso para editar este local');

    // Validación horarios
    if (updateShopDto.schedule) {
      this.validateSchedule(updateShopDto.schedule);
    }

    // Dirección final
    const address = updateShopDto.address ?? shop.address;
    const city = updateShopDto.city ?? shop.city;
    const province = updateShopDto.province ?? shop.province;

    // Validación de dirección completa
    if (!address || !city || !province) {
      throw new BadRequestException(
        'Debes proporcionar dirección, ciudad y provincia para actualizar el local.',
      );
    }

    // Si se enviaron coordenadas desde el frontend, usarlas
    // Ya no se hace geocoding en el backend - las coordenadas vienen del frontend (LocationPicker)

    Object.assign(shop, updateShopDto);
    const savedShop = await this.shopRepository.save(shop);

    await this.redisService.del(`shop:${id}`);
    await this.redisService.deleteKeysByPattern('shops:location:*');
    await this.redisService.deleteKeysByPattern('shops:product:*');
    await this.redisService.deleteKeysByPattern('product:*');

    // Cargar relaciones para el DTO
    const shopWithRelations = await this.shopRepository.findOne({
      where: { id: savedShop.id },
      relations: ['owner'],
    });

    if (!shopWithRelations) {
      throw new NotFoundException('Error al cargar el local actualizado');
    }

    return {
      message: 'Local actualizado exitosamente',
      shop: ShopResponseDto.fromEntity(shopWithRelations, true, false),
    };
  }


  // ============================================
  // GET — findMyShop (PÚBLICO)
  // ============================================
  async findMyShop(user: User) {
    // Búsqueda primaria: por owner.id
    let shop = await this.shopRepository
      .createQueryBuilder('shop')
      .leftJoinAndSelect('shop.owner', 'owner')
      .leftJoinAndSelect('shop.products', 'product', 'product.isActive = :isActive', { isActive: true })
      .leftJoinAndSelect('shop.reviews', 'review')
      .where('owner.id = :userId', { userId: user.id })
      .getOne();

    // Fallback: buscar por email del usuario si no se encontró por owner.id
    // Esto cubre el caso donde el usuario creó la tienda desde otra sesión/cuenta
    if (!shop && user.email) {
      shop = await this.shopRepository
        .createQueryBuilder('shop')
        .leftJoinAndSelect('shop.owner', 'owner')
        .leftJoinAndSelect('shop.products', 'product', 'product.isActive = :isActive', { isActive: true })
        .leftJoinAndSelect('shop.reviews', 'review')
        .where('owner.email = :email', { email: user.email })
        .getOne();

      // Si encontramos la tienda por email, re-vincular al usuario actual
      if (shop) {
        console.log(`[findMyShop] Re-vinculando tienda "${shop.name}" al usuario ${user.id} (encontrada por email: ${user.email})`);
        shop.owner = user;
        await this.shopRepository.save(shop);
      }
    }

    if (!shop) {
      throw new NotFoundException('El usuario no tiene un local registrado');
    }

    return ShopResponseDto.fromEntity(shop, true, true);
  }

  // ============================================
  // GET — findAll (filtros + paginación)
  // ============================================
  async findAll(filters: FilterShopsDto, user: User | null) {
    const {
      page = 1,
      limit = 10,
      type,
      status,
      search,
      latitude,
      longitude,
      radius = 10,
      openNow,
      product,
      isHighlighted,
    } = filters;

    const query = this.shopRepository
      .createQueryBuilder('shop')
      .leftJoinAndSelect('shop.products', 'product')
      .leftJoin('shop.owner', 'owner')
      .where('shop.isActive = true')
      .andWhere('shop.status = :activeShopStatus', { activeShopStatus: ShopStatus.ACTIVE })
      // ⭐ FILTRO PRINCIPAL: Suscripción activa O acceso gratuito habilitado por admin
      .andWhere(
        '(shop.isFreeAccess = true OR EXISTS (SELECT 1 FROM subscriptions s WHERE s."userId" = owner.id AND s.status = :subscriptionStatus))',
        { subscriptionStatus: 'active' },
      );

    // Filtrar por rol
    if (user) {
      if (user.role === UserRole.CLIENT) {
        query.andWhere('shop.type = :userRoleType', { userRoleType: ShopType.RETAILER });
      } else if (user.role === UserRole.RETAILER) {
        query.andWhere('shop.type = :userRoleType', { userRoleType: ShopType.WHOLESALER });
      }
    }

    // Filtros opcionales
    if (type) query.andWhere('shop.type = :filterType', { filterType: type });
    if (status) query.andWhere('shop.status = :filterStatus', { filterStatus: status });
    if (search) query.andWhere('LOWER(shop.name) LIKE LOWER(:search)', { search: `%${search}%` });

    // Filtro de tiendas destacadas con criterios adicionales
    if (isHighlighted === true) {
      // Criterios para ser destacada:
      // 1. Tener plan advanced o premium (isHighlighted = true)
      // 2. Al menos 5 productos publicados
      // 3. Al menos 1 reseña con rating >= 3
      query
        .andWhere('shop.isHighlighted = true')
        .andWhere(qb => {
          const productCountSubQuery = qb
            .subQuery()
            .select('COUNT(p.id)')
            .from('products', 'p')
            .where('p.shopId = shop.id')
            .getQuery();
          return `(${productCountSubQuery}) >= 5`;
        })
        .andWhere(qb => {
          const reviewCountSubQuery = qb
            .subQuery()
            .select('COUNT(r.id)')
            .from('reviews', 'r')
            .where('r.shopId = shop.id')
            .andWhere('r.rating >= 3')
            .getQuery();
          return `(${reviewCountSubQuery}) >= 1`;
        });
    } else if (isHighlighted === false) {
      query.andWhere('shop.isHighlighted = :isHighlighted', { isHighlighted });
    }

    if (product) {
      query.andWhere('product.name ILIKE :product', {
        product: `%${product}%`,
      });
    }

    // Las coordenadas de ubicación se ignoran en el backend
    // El filtrado y ordenamiento por distancia se hace en el frontend
    // Solo asegurarse de devolver tiendas con coordenadas válidas
    if (latitude && longitude) {
      query.andWhere('shop.latitude IS NOT NULL')
           .andWhere('shop.longitude IS NOT NULL');
    }

    if (openNow) {
      const weekday = new Date()
        .toLocaleString('en-US', { weekday: 'long' })
        .toLowerCase();

      // Soporta ambos formatos: nuevo (shifts[]) y viejo (open/close directos)
      query.andWhere(`(
        (shop.schedule->:day->'shifts' IS NOT NULL AND jsonb_array_length(shop.schedule->:day->'shifts') > 0)
        OR (shop.schedule->:day->>'open' IS NOT NULL AND shop.schedule->:day->>'close' IS NOT NULL)
      )`, { day: weekday });
    }

    query.skip((page - 1) * limit).take(limit);

    const [data, total] = await query.getManyAndCount();

    const totalPages = Math.ceil(total / limit);

    return {
      data: data.map((shop) => ShopResponseDto.fromEntity(shop, false, false)),
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  // ============================================
  // GET — findOne (detalle + productos paginados)
  // ============================================
  async findOne(id: string, page = 1, limit = 10, requestingUser?: User | null) {
    const shop = await this.shopRepository.findOne({
      where: { id },
      relations: ['owner'],
    });

    if (!shop) {
      throw new NotFoundException('Local no encontrado');
    }

    if (shop.status !== ShopStatus.ACTIVE && !shop.isFreeAccess) {
      const isOwner = requestingUser && shop.owner?.id === requestingUser.id;
      const isAdmin = requestingUser?.role === UserRole.ADMIN;
      if (!isOwner && !isAdmin) {
        throw new NotFoundException('Local no encontrado');
      }
    }

    const [products, total] = await this.productRepository.findAndCount({
      where: { shop: { id } },
      skip: (page - 1) * limit,
      take: limit,
    });

    const totalPages = Math.ceil(total / limit);

    return {
      shop: ShopResponseDto.fromEntity(shop, true, false),
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        priceRetail: p.priceRetail,
        priceWholesale: p.priceWholesale,
        stock: p.stock,
        images: p.images || [],
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  // ============================================
  // DELETE — remove
  // ============================================
  async remove(id: string, user: User) {
    const shop = await this.shopRepository.findOne({
      where: { id },
      relations: ['owner'],
    });

    if (!shop) throw new NotFoundException('Local no encontrado');

    // Admins pueden borrar cualquier tienda, dueños solo la suya
    if (user.role !== 'admin' && shop.owner.id !== user.id) {
      throw new ForbiddenException('No puedes eliminar este local');
    }

    await this.removeShopCascade(id);

    await this.redisService.del(`shop:${id}`);
    await this.redisService.deleteKeysByPattern('shops:*');
    await this.redisService.deleteKeysByPattern('products:*');
    await this.redisService.deleteKeysByPattern('product:*');

    return { message: 'Local eliminado exitosamente' };
  }

  /**
   * Eliminar una tienda y todas sus entidades dependientes en cascada.
   * Se ejecuta dentro de una transaccion para garantizar atomicidad.
   */
  async removeShopCascade(shopId: string) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Reviews de la tienda
      await queryRunner.query(`DELETE FROM reviews WHERE "shopId" = $1`, [shopId]);

      // 2. Stock movements de productos de la tienda
      await queryRunner.query(`DELETE FROM stock_movements WHERE "shopId" = $1`, [shopId]);

      // 3. OrderItems que referencian esta tienda
      await queryRunner.query(`DELETE FROM order_items WHERE "shopId" = $1`, [shopId]);

      // 4. Orders que referencian esta tienda
      await queryRunner.query(`DELETE FROM orders WHERE "shopId" = $1`, [shopId]);

      // 5. Banners de la tienda
      await queryRunner.query(`DELETE FROM banners WHERE "shopId" = $1`, [shopId]);

      // 6. Subscriptions de la tienda
      await queryRunner.query(`DELETE FROM subscriptions WHERE "shopId" = $1`, [shopId]);

      // 7. Purchase order items y purchase orders de la tienda
      await queryRunner.query(
        `DELETE FROM purchase_order_items WHERE "purchaseOrderId" IN (SELECT id FROM purchase_orders WHERE "shopId" = $1)`,
        [shopId],
      );
      await queryRunner.query(`DELETE FROM purchase_orders WHERE "shopId" = $1`, [shopId]);

      // 8. Suppliers de la tienda
      await queryRunner.query(`DELETE FROM suppliers WHERE "shopId" = $1`, [shopId]);

      // 9. Productos de la tienda
      await queryRunner.query(`DELETE FROM products WHERE "shopId" = $1`, [shopId]);

      // 10. Finalmente la tienda
      await queryRunner.query(`DELETE FROM shops WHERE id = $1`, [shopId]);

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // ============================================
  // UTILIDADES
  // ============================================
  private normalizeScheduleDay(dayData: any): { open: string; close: string }[] {
    if (!dayData) return [];
    if (dayData.shifts && Array.isArray(dayData.shifts)) {
      return dayData.shifts;
    }
    if (dayData.open && dayData.close) {
      return [{ open: dayData.open, close: dayData.close }];
    }
    return [];
  }

  private validateSchedule(schedule: any): void {
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    Object.entries(schedule).forEach(([day, dayData]: [string, any]) => {
      const shifts = this.normalizeScheduleDay(dayData);

      shifts.forEach((shift, index) => {
        if (shift.open && !timeRegex.test(shift.open)) {
          throw new BadRequestException(
            `Formato de hora inválido en ${day}, turno ${index + 1} apertura. Use HH:mm`,
          );
        }
        if (shift.close && !timeRegex.test(shift.close)) {
          throw new BadRequestException(
            `Formato de hora inválido en ${day}, turno ${index + 1} cierre. Use HH:mm`,
          );
        }
        if (shift.open >= shift.close) {
          throw new BadRequestException(
            `En ${day}, turno ${index + 1}: la hora de apertura debe ser menor a la de cierre`,
          );
        }
      });

      // Validar que no haya solapamiento entre turnos
      for (let i = 0; i < shifts.length; i++) {
        for (let j = i + 1; j < shifts.length; j++) {
          if (shifts[i].close > shifts[j].open && shifts[i].open < shifts[j].close) {
            throw new BadRequestException(
              `En ${day}, los turnos ${i + 1} y ${j + 1} se solapan`,
            );
          }
        }
      }
    });
  }

  private sanitizeShop(shop: Shop) {
    if (shop.owner) {
      const {
        password,
        passwordResetToken,
        emailVerificationToken,
        ...owner
      } = shop.owner;
      return { ...shop, owner };
    }
    return shop;
  }

  // ============================================
  // FIND ALL SHOPS (ADMIN - sin filtro de suscripción)
  // ============================================
  async findAllAdmin(filters: { search?: string; type?: string; page?: number; limit?: number }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const query = this.shopRepository
      .createQueryBuilder('shop')
      .leftJoin('shop.owner', 'owner')
      .addSelect(['owner.id', 'owner.name', 'owner.email'])
      .where('shop.isActive = true');

    if (filters.search) {
      query.andWhere('LOWER(shop.name) LIKE LOWER(:search)', { search: `%${filters.search}%` });
    }
    if (filters.type) {
      query.andWhere('shop.type = :type', { type: filters.type });
    }

    const total = await query.getCount();

    query.skip(skip).take(limit);
    query.orderBy('shop.createdAt', 'DESC');

    const shops = await query.getMany();

    return {
      data: shops,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ============================================
  // TOGGLE FREE ACCESS (ADMIN)
  // ============================================
  async toggleFreeAccess(id: string, isFreeAccess: boolean) {
    const shop = await this.shopRepository.findOne({ where: { id } });
    if (!shop) {
      throw new NotFoundException('Tienda no encontrada');
    }

    shop.isFreeAccess = isFreeAccess;

    // Si se activa el acceso gratuito, activar la tienda y habilitar features básicas
    if (isFreeAccess) {
      shop.status = ShopStatus.ACTIVE;
      shop.hasAdvancedStats = true;
      shop.isHighlighted = true;
      shop.hasSearchPriority = true;
    } else {
      // Si se desactiva, quitar features (a menos que tenga suscripción activa)
      shop.hasAdvancedStats = false;
      shop.isHighlighted = false;
      shop.hasSearchPriority = false;
    }

    await this.shopRepository.save(shop);

    return {
      message: isFreeAccess
        ? 'Acceso gratuito activado. La tienda aparecerá sin necesidad de suscripción.'
        : 'Acceso gratuito desactivado. La tienda necesitará suscripción activa para aparecer.',
      shop: {
        id: shop.id,
        name: shop.name,
        isFreeAccess: shop.isFreeAccess,
        status: shop.status,
      },
    };
  }

  // ============================================
  // UPDATE PROMOTIONAL BANNER
  // ============================================
  async updatePromotionalBanner(
    id: string,
    updatePromotionalBannerDto: any,
    user: User,
  ) {
    const shop = await this.shopRepository.findOne({
      where: { id },
      relations: ['owner'],
    });

    if (!shop) throw new NotFoundException('Local no encontrado');
    if (shop.owner.id !== user.id)
      throw new ForbiddenException('No tienes permiso para editar este local');

    // Verificar que la tienda tenga una suscripción activa
    const activeSubscription = await this.shopRepository
      .createQueryBuilder('shop')
      .leftJoinAndSelect('shop.owner', 'owner')
      .leftJoin('owner.subscriptions', 'subscription')
      .where('shop.id = :shopId', { shopId: id })
      .andWhere('subscription.shopId = :shopId', { shopId: id })
      .andWhere('subscription.status = :status', { status: 'active' })
      .getOne();

    if (!activeSubscription) {
      throw new ForbiddenException(
        'Necesitas una suscripción activa para tener banners promocionales',
      );
    }

    // Actualizar banner promocional
    shop.promotionalBanner = {
      title: updatePromotionalBannerDto.title,
      subtitle: updatePromotionalBannerDto.subtitle,
      imageUrl: updatePromotionalBannerDto.imageUrl,
      isActive: updatePromotionalBannerDto.isActive ?? true,
      createdAt: new Date().toISOString(),
    };

    await this.shopRepository.save(shop);

    return {
      message: 'Banner promocional actualizado exitosamente',
      shop: this.sanitizeShop(shop),
    };
  }

  // ============================================
  // INCREMENT CLICK COUNT
  // ============================================
  async incrementClickCount(id: string) {
    const shop = await this.shopRepository.findOne({
      where: { id, isActive: true },
    });

    if (!shop) {
      throw new NotFoundException('Local no encontrado');
    }

    // Incrementar el contador de clicks
    shop.clickCount = (shop.clickCount || 0) + 1;
    await this.shopRepository.save(shop);

    // Invalidar caché si es necesario
    await this.redisService.del(`shop:${id}`);

    return {
      message: 'Click registrado exitosamente',
      clickCount: shop.clickCount,
    };
  }

}
