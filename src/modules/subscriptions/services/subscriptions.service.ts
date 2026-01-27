import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual, In } from 'typeorm';
import { Cron } from '@nestjs/schedule';

import { Subscription, SubscriptionStatus, SubscriptionPlan } from '../entities/subscription.entity';
import { Shop } from '../../shops/entities/shop.entity';
import { ShopStatus } from '../../shops/entities/shop.entity';

import { MercadoPagoService } from '../../../common/services/mercadopago.service';
import { PushNotificationService } from '../../../common/services/push-notification.service';
import { CreateSubscriptionDto } from '../dtos/create-subscription.dto';
import { FilterSubscriptionsDto } from '../dtos/filter-subscriptions.dto';
import { User } from '../../users/entities/user.entity';
import { MailService } from 'src/mail/mail.service';

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  // Precios fijos por plan
  private readonly PLAN_PRICES: Record<string, number> = {
    // Planes legacy
    retailer: 9999,
    wholesaler: 9999,
    // Nuevos planes
    basic: 9999,       // Funciones básicas
    advanced: 14999,   // Destacado en mapa, prioridad búsqueda, estadísticas
    premium: 19999,    // Futuro: CRM, dashboard web
  };

  // Características por plan
  private readonly PLAN_FEATURES: Record<string, {
    highlighted: boolean;      // Destacado en mapa
    searchPriority: boolean;   // Prioridad en búsqueda
    advancedStats: boolean;    // Estadísticas avanzadas
    crmAccess: boolean;        // Acceso a CRM (futuro)
    dashboardWeb: boolean;     // Dashboard web (futuro)
  }> = {
    retailer: { highlighted: false, searchPriority: false, advancedStats: false, crmAccess: false, dashboardWeb: false },
    wholesaler: { highlighted: false, searchPriority: false, advancedStats: false, crmAccess: false, dashboardWeb: false },
    basic: { highlighted: false, searchPriority: false, advancedStats: false, crmAccess: false, dashboardWeb: false },
    advanced: { highlighted: true, searchPriority: true, advancedStats: true, crmAccess: false, dashboardWeb: false },
    premium: { highlighted: true, searchPriority: true, advancedStats: true, crmAccess: true, dashboardWeb: true },
  };

  constructor(
    @InjectRepository(Subscription)
    private subsRepo: Repository<Subscription>,

    @InjectRepository(Shop)
    private shopRepo: Repository<Shop>,

    private mpService: MercadoPagoService,
    private mailService: MailService,
    private pushNotificationService: PushNotificationService,
  ) {}

  // -------------------------------------------------------------
  // 🔵 CREATE SUBSCRIPTION — Genera la preferencia de pago
  // -------------------------------------------------------------
  async create(dto: CreateSubscriptionDto, user: User) {
    const amount = this.PLAN_PRICES[dto.plan];

    const subscriptionData: Partial<Subscription> = {
      plan: dto.plan,
      userId: user.id,
      amount,
      status: SubscriptionStatus.PENDING,
      autoRenew: dto.autoRenew ?? true,
    };

    // Creamos y guardamos la suscripción
    const subscription = this.subsRepo.create(subscriptionData);
    const savedSubscription = await this.subsRepo.save(subscription);

    // Generamos la preferencia de pago
    const preferenceResponse = await this.mpService.createPreference({
      id: savedSubscription.id,
      title: `Suscripción ${dto.plan}`,
      amount,
      user,
    });

    return {
      subscriptionId: savedSubscription.id,
      preferenceId: preferenceResponse.id,
      init_point: preferenceResponse.init_point,
    };
  }

  // -------------------------------------------------------------
  // 🔵 ACTIVAR SUSCRIPCIÓN (Webhook de Mercado Pago o Manual)
  // -------------------------------------------------------------
  async activate(subscriptionId: string, data: { manual?: boolean; plan?: SubscriptionPlan } = {}) {
    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) return null;

    sub.status = SubscriptionStatus.ACTIVE;
    sub.lastPaymentDate = new Date();

    // Si se especifica un plan diferente (activación manual), actualizarlo
    if (data.plan && data.plan !== sub.plan) {
      sub.plan = data.plan;
      // Actualizar el monto según el plan
      sub.amount = this.PLAN_PRICES[data.plan];
    }

    const next = new Date();
    next.setDate(next.getDate() + 30);
    sub.nextPaymentDate = next;

    await this.subsRepo.save(sub);

    // Si el usuario tiene shops → activarlos, aplicar características del plan y generar código único
    const shops = await this.shopRepo.find({
      where: { owner: { id: sub.userId } },
      relations: ['owner'],
    });

    // Obtener características del plan
    const planFeatures = this.PLAN_FEATURES[sub.plan] || this.PLAN_FEATURES.basic;

    for (const shop of shops) {
      shop.status = ShopStatus.ACTIVE;

      // Aplicar características del plan a la tienda
      shop.subscriptionPlan = sub.plan;
      shop.isHighlighted = planFeatures.highlighted;
      shop.hasSearchPriority = planFeatures.searchPriority;
      shop.hasAdvancedStats = planFeatures.advancedStats;

      // Generar código único si no tiene uno
      const isNewCode = !shop.shopCode;
      if (isNewCode) {
        shop.shopCode = await this.generateUniqueShopCode();
      }

      await this.shopRepo.save(shop);

      // Enviar email con el código de tienda si es nuevo
      if (isNewCode && shop.owner?.email) {
        try {
          await this.mailService.sendShopCodeEmail({
            to: shop.owner.email,
            ownerName: shop.owner.name || 'Comerciante',
            shopName: shop.name,
            shopCode: shop.shopCode,
          });
        } catch (error) {
          // No fallar si el email no se envía
          console.error(`Error enviando email de código de tienda: ${error.message}`);
        }
      }
    }

    return sub;
  }

  // -------------------------------------------------------------
  // 🔵 GENERAR CÓDIGO ÚNICO DE TIENDA (Formato: AAA001)
  // -------------------------------------------------------------
  private async generateUniqueShopCode(): Promise<string> {
    // Obtener el último código generado
    const lastShop = await this.shopRepo
      .createQueryBuilder('shop')
      .where('shop.shopCode IS NOT NULL')
      .orderBy('shop.shopCode', 'DESC')
      .getOne();

    if (!lastShop || !lastShop.shopCode) {
      // Primer código
      return 'AAA001';
    }

    const lastCode = lastShop.shopCode;
    const letters = lastCode.substring(0, 3); // AAA
    const number = parseInt(lastCode.substring(3), 10); // 001 -> 1

    if (number < 999) {
      // Incrementar número: AAA001 -> AAA002
      return `${letters}${String(number + 1).padStart(3, '0')}`;
    }

    // Incrementar letras: AAZ999 -> ABA001
    const newLetters = this.incrementLetters(letters);
    return `${newLetters}001`;
  }

  // Incrementar las letras del código (AAA -> AAB -> ... -> AAZ -> ABA)
  private incrementLetters(letters: string): string {
    const chars = letters.split('');

    for (let i = 2; i >= 0; i--) {
      if (chars[i] < 'Z') {
        chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
        return chars.join('');
      }
      chars[i] = 'A';
    }

    // Si llegamos aquí, pasamos de ZZZ -> AAA (reiniciar)
    return 'AAA';
  }

  // -------------------------------------------------------------
  // 🔵 OBTENER MI SUSCRIPCIÓN
  // -------------------------------------------------------------
  async findMySubscription(userId: string) {
    const subscription = await this.subsRepo.findOne({
      where: {
        userId,
        status: In([SubscriptionStatus.ACTIVE, SubscriptionStatus.PENDING]),
      },
      order: { createdAt: 'DESC' },
    });

    if (!subscription) {
      throw new NotFoundException('No tienes una suscripción activa o pendiente');
    }

    return subscription;
  }

  // -------------------------------------------------------------
  // 🔵 PROCESAR WEBHOOK DE MERCADO PAGO
  // -------------------------------------------------------------
  async processWebhook(paymentId: string) {
    try {
      const payment = await this.mpService.getPayment(paymentId);

      if (!payment || !payment.metadata) {
        return { message: 'Payment not found or missing metadata' };
      }

      const subscriptionId = payment.metadata.subscriptionId;
      if (!subscriptionId) {
        return { message: 'No subscriptionId found in metadata' };
      }

      if (payment.status === 'approved') {
        await this.activate(subscriptionId, payment);
        return { message: 'Subscription activated' };
      }

      return { message: `Payment status: ${payment.status}` };

    } catch (error) {
      console.error('Error processing webhook:', error);
      throw error;
    }
  }

  // -------------------------------------------------------------
  // 🔵 LISTAR TODAS LAS SUSCRIPCIONES (ADMIN)
  // -------------------------------------------------------------
  async findAll(filters: FilterSubscriptionsDto) {
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const skip = (page - 1) * limit;

    const query = this.subsRepo
      .createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.user', 'user')
      .leftJoinAndSelect('user.shops', 'shop');

    // Filtro de búsqueda por nombre o email
    if (filters.search) {
      query.andWhere(
        '(LOWER(user.name) LIKE LOWER(:search) OR LOWER(user.email) LIKE LOWER(:search))',
        { search: `%${filters.search}%` },
      );
    }

    // Aplicar filtros
    if (filters.status) {
      query.andWhere('subscription.status = :status', { status: filters.status });
    }

    if (filters.plan) {
      query.andWhere('subscription.plan = :plan', { plan: filters.plan });
    }

    if (filters.userId) {
      query.andWhere('subscription.userId = :userId', { userId: filters.userId });
    }

    // Filtro por rango de fechas
    if (filters.startDate && filters.endDate) {
      query.andWhere('subscription.createdAt BETWEEN :startDate AND :endDate', {
        startDate: new Date(filters.startDate),
        endDate: new Date(filters.endDate),
      });
    } else if (filters.startDate) {
      query.andWhere('subscription.createdAt >= :startDate', {
        startDate: new Date(filters.startDate),
      });
    } else if (filters.endDate) {
      query.andWhere('subscription.createdAt <= :endDate', {
        endDate: new Date(filters.endDate),
      });
    }

    // Contar total (con DISTINCT para evitar duplicados por el JOIN con shops)
    const countResult = await query
      .clone()
      .select('COUNT(DISTINCT subscription.id)', 'count')
      .getRawOne();
    const total = parseInt(countResult?.count || '0', 10);

    // Obtener IDs únicos de suscripciones para esta página
    const idsQuery = this.subsRepo
      .createQueryBuilder('subscription')
      .select('DISTINCT subscription.id', 'id')
      .leftJoin('subscription.user', 'user');

    // Aplicar los mismos filtros para obtener IDs
    if (filters.search) {
      idsQuery.andWhere(
        '(LOWER(user.name) LIKE LOWER(:search) OR LOWER(user.email) LIKE LOWER(:search))',
        { search: `%${filters.search}%` },
      );
    }
    if (filters.status) {
      idsQuery.andWhere('subscription.status = :status', { status: filters.status });
    }
    if (filters.plan) {
      idsQuery.andWhere('subscription.plan = :plan', { plan: filters.plan });
    }
    if (filters.userId) {
      idsQuery.andWhere('subscription.userId = :userId', { userId: filters.userId });
    }
    if (filters.startDate && filters.endDate) {
      idsQuery.andWhere('subscription.createdAt BETWEEN :startDate AND :endDate', {
        startDate: new Date(filters.startDate),
        endDate: new Date(filters.endDate),
      });
    } else if (filters.startDate) {
      idsQuery.andWhere('subscription.createdAt >= :startDate', {
        startDate: new Date(filters.startDate),
      });
    } else if (filters.endDate) {
      idsQuery.andWhere('subscription.createdAt <= :endDate', {
        endDate: new Date(filters.endDate),
      });
    }

    idsQuery
      .orderBy('subscription.createdAt', 'DESC')
      .offset(skip)
      .limit(limit);

    const ids = await idsQuery.getRawMany();
    const subscriptionIds = ids.map((r) => r.id);

    // Si no hay IDs, retornar vacío
    if (subscriptionIds.length === 0) {
      return {
        data: [],
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    // Cargar las suscripciones completas con relaciones
    const data = await this.subsRepo
      .createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.user', 'user')
      .leftJoinAndSelect('user.shops', 'shop')
      .whereInIds(subscriptionIds)
      .orderBy('subscription.createdAt', 'DESC')
      .getMany();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // -------------------------------------------------------------
  // 🔵 VER MI HISTORIAL DE SUSCRIPCIONES
  // -------------------------------------------------------------
  async findUserHistory(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [data, total] = await this.subsRepo.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip,
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // -------------------------------------------------------------
  // 🔵 CANCELAR MI SUSCRIPCIÓN
  // -------------------------------------------------------------
  async cancelMySubscription(userId: string) {
    const subscription = await this.subsRepo.findOne({
      where: {
        userId,
        status: In([SubscriptionStatus.ACTIVE, SubscriptionStatus.PENDING]),
      },
      order: { createdAt: 'DESC' },
    });

    if (!subscription) {
      throw new NotFoundException('No tienes una suscripción activa o pendiente para cancelar');
    }

    // Cambiar estado a cancelado
    subscription.status = SubscriptionStatus.CANCELLED;
    subscription.autoRenew = false;
    await this.subsRepo.save(subscription);

    // Desactivar los shops del usuario
    const shops = await this.shopRepo.find({ where: { owner: { id: userId } } });
    for (const shop of shops) {
      shop.status = ShopStatus.SUSPENDED;
      await this.shopRepo.save(shop);
    }

    return {
      message: 'Suscripción cancelada exitosamente',
      subscription,
    };
  }

  // -------------------------------------------------------------
  // 🔵 ESTADÍSTICAS DE SUSCRIPCIONES (ADMIN)
  // -------------------------------------------------------------
  async getSubscriptionStats() {
    const total = await this.subsRepo.count();
    const active = await this.subsRepo.count({ where: { status: SubscriptionStatus.ACTIVE } });
    const pending = await this.subsRepo.count({ where: { status: SubscriptionStatus.PENDING } });
    const cancelled = await this.subsRepo.count({ where: { status: SubscriptionStatus.CANCELLED } });
    const expired = await this.subsRepo.count({ where: { status: SubscriptionStatus.EXPIRED } });

    // Contar por plan (solo activas) - Planes legacy
    const retailerActive = await this.subsRepo.count({
      where: { plan: SubscriptionPlan.RETAILER, status: SubscriptionStatus.ACTIVE },
    });
    const wholesalerActive = await this.subsRepo.count({
      where: { plan: SubscriptionPlan.WHOLESALER, status: SubscriptionStatus.ACTIVE },
    });

    // Contar nuevos planes (solo activas)
    const basicActive = await this.subsRepo.count({
      where: { plan: SubscriptionPlan.BASIC, status: SubscriptionStatus.ACTIVE },
    });
    const advancedActive = await this.subsRepo.count({
      where: { plan: SubscriptionPlan.ADVANCED, status: SubscriptionStatus.ACTIVE },
    });
    const premiumActive = await this.subsRepo.count({
      where: { plan: SubscriptionPlan.PREMIUM, status: SubscriptionStatus.ACTIVE },
    });

    // Calcular ingresos mensuales proyectados (solo suscripciones activas)
    const monthlyRevenue =
      retailerActive * this.PLAN_PRICES.retailer +
      wholesalerActive * this.PLAN_PRICES.wholesaler +
      basicActive * this.PLAN_PRICES.basic +
      advancedActive * this.PLAN_PRICES.advanced +
      premiumActive * this.PLAN_PRICES.premium;

    // Calcular tasa de renovación (subscripciones con autoRenew activo)
    const withAutoRenew = await this.subsRepo.count({
      where: { status: SubscriptionStatus.ACTIVE, autoRenew: true },
    });
    const renewalRate = active > 0 ? ((withAutoRenew / active) * 100).toFixed(2) : '0';

    return {
      total,
      byStatus: {
        active,
        pending,
        cancelled,
        expired,
      },
      byPlan: {
        // Planes legacy
        retailer: retailerActive,
        wholesaler: wholesalerActive,
        // Nuevos planes
        basic: basicActive,
        advanced: advancedActive,
        premium: premiumActive,
      },
      revenue: {
        monthlyProjected: monthlyRevenue,
        currency: 'ARS',
      },
      renewalRate: `${renewalRate}%`,
      activeWithAutoRenew: withAutoRenew,
    };
  }

  // -------------------------------------------------------------
  // 🔵 GENERAR CÓDIGOS PARA TIENDAS EXISTENTES
  // -------------------------------------------------------------
  async generateCodesForExistingShops() {
    // Buscar tiendas activas sin código
    const shopsWithoutCode = await this.shopRepo.find({
      where: {
        status: ShopStatus.ACTIVE,
        shopCode: null as any,
      },
    });

    const generatedShops: { id: string; name: string; shopCode: string }[] = [];

    for (const shop of shopsWithoutCode) {
      shop.shopCode = await this.generateUniqueShopCode();
      await this.shopRepo.save(shop);
      generatedShops.push({
        id: shop.id,
        name: shop.name,
        shopCode: shop.shopCode,
      });
    }

    return {
      message: 'Códigos generados exitosamente',
      generated: generatedShops.length,
      shops: generatedShops,
    };
  }

  // -------------------------------------------------------------
  // 🔵 CRON: NOTIFICACIONES DE VENCIMIENTO DE SUSCRIPCION
  // Se ejecuta todos los dias a las 9:00 AM (Argentina)
  // -------------------------------------------------------------
  @Cron('0 9 * * *', { timeZone: 'America/Argentina/Buenos_Aires' })
  async handleSubscriptionExpirationNotifications() {
    this.logger.log('Ejecutando cron de notificaciones de vencimiento...');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const notificationDays = [7, 3, 0];
    let totalNotified = 0;

    for (const daysAhead of notificationDays) {
      const targetDate = new Date(today);
      targetDate.setDate(targetDate.getDate() + daysAhead);

      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Buscar suscripciones activas que vencen en la fecha objetivo
      const subscriptions = await this.subsRepo.find({
        where: {
          status: SubscriptionStatus.ACTIVE,
          nextPaymentDate: Between(startOfDay, endOfDay),
        },
        relations: ['user'],
      });

      for (const sub of subscriptions) {
        // Evitar duplicados: verificar que no se notifico hoy
        if (sub.lastExpirationNotification) {
          const lastNotif = new Date(sub.lastExpirationNotification);
          lastNotif.setHours(0, 0, 0, 0);
          if (lastNotif.getTime() === today.getTime()) {
            continue;
          }
        }

        const user = sub.user;
        if (!user) continue;

        const nextPaymentFormatted = new Date(sub.nextPaymentDate).toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });

        // Enviar email
        try {
          await this.mailService.sendSubscriptionExpirationEmail({
            to: user.email,
            name: user.name || 'Usuario',
            plan: sub.plan,
            daysRemaining: daysAhead,
            nextPaymentDate: nextPaymentFormatted,
          });
        } catch (error) {
          this.logger.error(`Error enviando email de vencimiento a ${user.email}: ${error.message}`);
        }

        // Enviar push notification si tiene token
        if (user.pushToken) {
          const pushTitle = daysAhead === 0
            ? 'Tu suscripcion vence hoy'
            : `Tu suscripcion vence en ${daysAhead} dias`;
          const pushBody = daysAhead === 0
            ? 'Renova ahora para no perder tu presencia en Wall-Mapu.'
            : `Tu plan ${sub.plan} vence el ${nextPaymentFormatted}. Asegurate de renovar.`;

          try {
            await this.pushNotificationService.sendPushNotification(
              user.pushToken,
              pushTitle,
              pushBody,
              { type: 'subscription_expiration', subscriptionId: sub.id, daysRemaining: daysAhead },
            );
          } catch (error) {
            this.logger.error(`Error enviando push a usuario ${user.id}: ${error.message}`);
          }
        }

        // Marcar como notificado
        sub.lastExpirationNotification = new Date();
        await this.subsRepo.save(sub);
        totalNotified++;
      }
    }

    this.logger.log(`Cron de vencimiento finalizado. ${totalNotified} notificaciones enviadas.`);
  }

  // -------------------------------------------------------------
  // 🔵 OBTENER PLANES DISPONIBLES
  // -------------------------------------------------------------
  getAvailablePlans() {
    return {
      plans: [
        {
          id: 'basic',
          name: 'Básico',
          price: this.PLAN_PRICES.basic,
          currency: 'ARS',
          description: 'Plan básico para comenzar tu negocio en Wall-Mapu',
          features: [
            'Presencia en el mapa',
            'Perfil de tienda completo',
            'Gestión de productos',
            'Recepción de pedidos',
            'Código único de tienda',
          ],
          highlighted: false,
          recommended: false,
        },
        {
          id: 'advanced',
          name: 'Avanzado',
          price: this.PLAN_PRICES.advanced,
          currency: 'ARS',
          description: 'Más visibilidad y herramientas para hacer crecer tu negocio',
          features: [
            'Todo lo del plan Básico',
            '⭐ Destacado en el mapa',
            '🔍 Prioridad en búsquedas',
            '📊 Estadísticas avanzadas',
            '📈 Reportes de rendimiento',
          ],
          highlighted: true,
          recommended: true,
        },
        {
          id: 'premium',
          name: 'Premium',
          price: this.PLAN_PRICES.premium,
          currency: 'ARS',
          description: 'La experiencia completa para profesionales',
          features: [
            'Todo lo del plan Avanzado',
            '💼 Acceso a CRM',
            '🖥️ Dashboard web',
            '📧 Email marketing',
            '🎯 Campañas promocionales',
          ],
          highlighted: false,
          recommended: false,
          comingSoon: true,
        },
      ],
    };
  }
}
