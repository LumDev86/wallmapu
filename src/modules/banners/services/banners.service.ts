import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Banner, BannerStatus, BannerPlacement } from '../entities/banner.entity';
import { User } from '../../users/entities/user.entity';
import { Shop, ShopType } from '../../shops/entities/shop.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../../subscriptions/entities/subscription.entity';
import {
  RequestBannerDto,
  ApproveBannerDto,
  RejectBannerDto,
  FilterBannersDto,
  CreateBannerAdminDto,
  UpdateBannerAdminDto,
} from '../dtos';

@Injectable()
export class BannersService {
  constructor(
    @InjectRepository(Banner)
    private bannerRepository: Repository<Banner>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    @InjectRepository(Subscription)
    private subscriptionRepository: Repository<Subscription>,
  ) {}

  /**
   * Crear un banner directamente (solo admin)
   */
  async createBannerAdmin(
    dto: CreateBannerAdminDto,
    adminUser: User,
  ): Promise<{ message: string; banner: Banner }> {
    // Verificar que la tienda existe (solo si se asocia a una tienda)
    if (dto.shopId) {
      const shop = await this.shopRepository.findOne({
        where: { id: dto.shopId },
      });

      if (!shop) {
        throw new NotFoundException('Tienda no encontrada');
      }
    }

    const banner = this.bannerRepository.create({
      title: dto.title,
      description: dto.description || null,
      imageUrl: dto.imageUrl,
      linkUrl: dto.linkUrl || null,
      priority: dto.priority || 0,
      displayDuration: dto.displayDuration || 5,
      placement: dto.placement || BannerPlacement.HOME,
      status: BannerStatus.ACTIVE,
      userId: adminUser.id,
      shopId: dto.shopId || null,
    });

    const savedBanner = await this.bannerRepository.save(banner);

    const bannerWithRelations = await this.bannerRepository.findOne({
      where: { id: savedBanner.id },
      relations: ['user', 'shop'],
    });

    return {
      message: 'Banner creado exitosamente',
      banner: bannerWithRelations!,
    };
  }

  /**
   * Actualizar un banner (solo admin)
   */
  async updateBannerAdmin(
    id: string,
    dto: UpdateBannerAdminDto,
  ): Promise<{ message: string; banner: Banner }> {
    const banner = await this.findOne(id);

    if (dto.title !== undefined) banner.title = dto.title;
    if (dto.description !== undefined) banner.description = dto.description || null;
    if (dto.imageUrl !== undefined) banner.imageUrl = dto.imageUrl;
    if (dto.linkUrl !== undefined) banner.linkUrl = dto.linkUrl || null;
    if (dto.priority !== undefined) banner.priority = dto.priority;
    if (dto.displayDuration !== undefined) banner.displayDuration = dto.displayDuration;
    if (dto.placement !== undefined) banner.placement = dto.placement;

    const updatedBanner = await this.bannerRepository.save(banner);

    return {
      message: 'Banner actualizado exitosamente',
      banner: updatedBanner,
    };
  }

  /**
   * Solicitar un banner publicitario (solo retailers/wholesalers con suscripción activa)
   */
  async requestBanner(
    requestBannerDto: RequestBannerDto,
    user: User,
  ): Promise<{ message: string; banner: Banner }> {
    // Obtener la tienda del usuario
    const shop = await this.shopRepository.findOne({
      where: { owner: { id: user.id } },
      relations: ['owner'],
    });

    if (!shop) {
      throw new NotFoundException('No tienes una tienda registrada');
    }

    // Verificar que tenga suscripción activa (por shopId o por userId)
    let activeSubscription = await this.subscriptionRepository.findOne({
      where: {
        shopId: shop.id,
        status: SubscriptionStatus.ACTIVE,
      },
    });

    // Si no encontró por shopId, buscar por userId
    if (!activeSubscription) {
      activeSubscription = await this.subscriptionRepository.findOne({
        where: {
          userId: user.id,
          status: SubscriptionStatus.ACTIVE,
        },
      });
    }

    if (!activeSubscription) {
      throw new ForbiddenException(
        'Necesitas una suscripción activa para solicitar un banner publicitario',
      );
    }

    // Planes que pueden solicitar banners: advanced, premium, wholesaler (legacy)
    const plansWithBannerAccess = ['advanced', 'premium', 'wholesaler'];

    if (!plansWithBannerAccess.includes(activeSubscription.plan)) {
      throw new ForbiddenException(
        'Tu plan actual no incluye banners publicitarios. Actualiza a un plan Avanzado o Premium para acceder a este beneficio.',
      );
    }

    // Verificar que no tenga ya una solicitud pendiente o activa
    const existingBanner = await this.bannerRepository.findOne({
      where: {
        shopId: shop.id,
        status: In([BannerStatus.PENDING_REVIEW, BannerStatus.ACTIVE]),
      },
    });

    if (existingBanner) {
      if (existingBanner.status === BannerStatus.PENDING_REVIEW) {
        throw new BadRequestException(
          'Ya tienes una solicitud de banner pendiente de revisión',
        );
      }
      if (existingBanner.status === BannerStatus.ACTIVE) {
        throw new BadRequestException('Ya tienes un banner activo');
      }
    }

    // Crear la solicitud de banner
    const banner = this.bannerRepository.create({
      title: requestBannerDto.title,
      description: requestBannerDto.description,
      requestMessage: requestBannerDto.requestMessage,
      imageUrl: requestBannerDto.imageUrl, // Imagen subida por el usuario
      status: BannerStatus.PENDING_REVIEW,
      userId: user.id,
      shopId: shop.id,
    });

    const savedBanner = await this.bannerRepository.save(banner);

    // Cargar relaciones
    const bannerWithRelations = await this.bannerRepository.findOne({
      where: { id: savedBanner.id },
      relations: ['user', 'shop'],
    });

    return {
      message: 'Solicitud de banner enviada exitosamente',
      banner: bannerWithRelations!,
    };
  }

  /**
   * Obtener mi solicitud actual de banner
   */
  async getMyBannerRequest(user: User): Promise<Banner | null> {
    const shop = await this.shopRepository.findOne({
      where: { owner: { id: user.id } },
    });

    if (!shop) {
      return null;
    }

    const banner = await this.bannerRepository.findOne({
      where: { shopId: shop.id },
      relations: ['shop'],
      order: { createdAt: 'DESC' },
    });

    return banner;
  }

  /**
   * Obtener banners activos para mostrar en Home
   * Filtra según el rol del visualizador:
   * - client/sin rol → banners de tiendas retailer
   * - retailer → banners de tiendas wholesaler
   * - wholesaler → no muestra banners
   */
  async getActiveBanners(viewerRole?: string, placement?: string, province?: string, city?: string): Promise<Banner[]> {
    // Determinar qué tipo de tienda mostrar según el rol del visualizador
    let targetShopType: ShopType | null = null;

    if (!viewerRole || viewerRole === 'client') {
      targetShopType = ShopType.RETAILER;
    } else if (viewerRole === 'retailer') {
      targetShopType = ShopType.WHOLESALER;
    } else if (viewerRole === 'wholesaler') {
      return [];
    }

    // Determinar qué placements incluir según el parámetro
    let targetPlacements: BannerPlacement[] | null = null;
    if (placement === 'home') {
      targetPlacements = [BannerPlacement.HOME, BannerPlacement.BOTH];
    } else if (placement === 'map') {
      targetPlacements = [BannerPlacement.MAP, BannerPlacement.BOTH];
    }

    // Construir condiciones de shop incluyendo localidad
    const shopConditions: any = { type: targetShopType! };
    if (province) {
      shopConditions.province = province;
    }
    if (city) {
      shopConditions.city = city;
    }

    // Obtener banners activos de tiendas del tipo correspondiente
    const whereConditions: any[] = [];

    if (targetPlacements) {
      // Filtrar por placements específicos
      for (const p of targetPlacements) {
        whereConditions.push({
          status: BannerStatus.ACTIVE,
          placement: p,
          shop: shopConditions,
        });
      }
    } else {
      // Sin filtro de placement → retornar todos (backwards compatible)
      whereConditions.push({
        status: BannerStatus.ACTIVE,
        shop: shopConditions,
      });
    }

    const banners = await this.bannerRepository.find({
      where: whereConditions,
      relations: ['shop'],
      order: { priority: 'DESC', createdAt: 'DESC' },
    });

    // Filtro defensivo post-query: garantizar que nunca se escapen banners del tipo incorrecto
    return banners.filter(b => b.shop?.type === targetShopType);
  }

  /**
   * Listar todos los banners (solo admin) con filtros y paginación
   */
  async findAll(filters: FilterBannersDto): Promise<{
    data: Banner[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const { status, search, placement, page = 1, limit = 10 } = filters;

    const queryBuilder = this.bannerRepository
      .createQueryBuilder('banner')
      .leftJoinAndSelect('banner.user', 'user')
      .leftJoinAndSelect('banner.shop', 'shop');

    // Filtrar por estado
    if (status) {
      queryBuilder.andWhere('banner.status = :status', { status });
    }

    // Filtrar por placement
    if (placement) {
      queryBuilder.andWhere('banner.placement = :placement', { placement });
    }

    // Buscar por título o nombre de tienda
    if (search) {
      queryBuilder.andWhere(
        '(LOWER(banner.title) LIKE LOWER(:search) OR LOWER(shop.name) LIKE LOWER(:search))',
        { search: `%${search}%` },
      );
    }

    // Ordenar: pendientes primero, luego por fecha
    queryBuilder.orderBy('banner.createdAt', 'DESC');

    // Paginación
    const skip = (page - 1) * limit;
    queryBuilder.skip(skip).take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Obtener detalle de un banner (solo admin)
   */
  async findOne(id: string): Promise<Banner> {
    const banner = await this.bannerRepository.findOne({
      where: { id },
      relations: ['user', 'shop'],
    });

    if (!banner) {
      throw new NotFoundException('Banner no encontrado');
    }

    return banner;
  }

  /**
   * Aprobar un banner (solo admin)
   */
  async approveBanner(
    id: string,
    approveBannerDto: ApproveBannerDto,
  ): Promise<{ message: string; banner: Banner }> {
    const banner = await this.findOne(id);

    if (banner.status !== BannerStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        `Solo se pueden aprobar banners en estado pendiente. Estado actual: ${banner.status}`,
      );
    }

    if (!approveBannerDto.imageUrl) {
      throw new BadRequestException(
        'La imagen es requerida para aprobar el banner',
      );
    }

    // Actualizar banner
    banner.status = BannerStatus.ACTIVE;
    banner.imageUrl = approveBannerDto.imageUrl;
    banner.linkUrl = approveBannerDto.linkUrl || null;
    banner.priority = approveBannerDto.priority || 0;
    if (approveBannerDto.displayDuration) {
      banner.displayDuration = approveBannerDto.displayDuration;
    }

    const updatedBanner = await this.bannerRepository.save(banner);

    return {
      message: 'Banner aprobado exitosamente',
      banner: updatedBanner,
    };
  }

  /**
   * Rechazar un banner (solo admin)
   */
  async rejectBanner(
    id: string,
    rejectBannerDto: RejectBannerDto,
  ): Promise<{ message: string; banner: Banner }> {
    const banner = await this.findOne(id);

    if (banner.status !== BannerStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        `Solo se pueden rechazar banners en estado pendiente. Estado actual: ${banner.status}`,
      );
    }

    // Actualizar banner
    banner.status = BannerStatus.REJECTED;
    banner.rejectedReason = rejectBannerDto.reason;

    const updatedBanner = await this.bannerRepository.save(banner);

    return {
      message: 'Banner rechazado',
      banner: updatedBanner,
    };
  }

  /**
   * Desactivar un banner (solo admin)
   */
  async deactivateBanner(
    id: string,
  ): Promise<{ message: string; banner: Banner }> {
    const banner = await this.findOne(id);

    if (banner.status !== BannerStatus.ACTIVE) {
      throw new BadRequestException(
        'Solo se pueden desactivar banners activos',
      );
    }

    banner.status = BannerStatus.INACTIVE;
    const updatedBanner = await this.bannerRepository.save(banner);

    return {
      message: 'Banner desactivado',
      banner: updatedBanner,
    };
  }

  /**
   * Eliminar un banner (solo admin)
   */
  async remove(id: string): Promise<{ message: string }> {
    const banner = await this.findOne(id);
    await this.bannerRepository.remove(banner);

    return {
      message: 'Banner eliminado exitosamente',
    };
  }

  /**
   * Obtener estadísticas de banners (solo admin)
   */
  async getStats(): Promise<{
    total: number;
    pending: number;
    active: number;
    rejected: number;
    inactive: number;
  }> {
    const stats = await this.bannerRepository
      .createQueryBuilder('banner')
      .select('banner.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('banner.status')
      .getRawMany();

    const result = {
      total: 0,
      pending: 0,
      active: 0,
      rejected: 0,
      inactive: 0,
    };

    stats.forEach((stat) => {
      const count = parseInt(stat.count, 10);
      result.total += count;
      switch (stat.status) {
        case BannerStatus.PENDING_REVIEW:
          result.pending = count;
          break;
        case BannerStatus.ACTIVE:
          result.active = count;
          break;
        case BannerStatus.REJECTED:
          result.rejected = count;
          break;
        case BannerStatus.INACTIVE:
          result.inactive = count;
          break;
      }
    });

    return result;
  }
}
