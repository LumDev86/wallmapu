import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThan, LessThanOrEqual, MoreThanOrEqual, In } from 'typeorm';
import { Cron } from '@nestjs/schedule';

import { Subscription, SubscriptionStatus, SubscriptionPlan, BillingCycle } from '../entities/subscription.entity';
import { SubscriptionPlanConfig } from '../entities/subscription-plan.entity';
import { Shop } from '../../shops/entities/shop.entity';
import { ShopStatus } from '../../shops/entities/shop.entity';

import { MercadoPagoService } from '../../../common/services/mercadopago.service';
import { PushNotificationService } from '../../../common/services/push-notification.service';
import { RedisService } from '../../../common/redis/redis.service';
import { CreateSubscriptionDto } from '../dtos/create-subscription.dto';
import { CreatePlanDto } from '../dtos/create-plan.dto';
import { UpdatePlanDto } from '../dtos/update-plan.dto';
import { FilterSubscriptionsDto } from '../dtos/filter-subscriptions.dto';
import { User } from '../../users/entities/user.entity';
import { MailService } from 'src/mail/mail.service';

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  // Precios mensuales por plan
  private readonly PLAN_PRICES: Record<string, number> = {
    // Planes legacy (mapeados a precio básico)
    retailer: 35000,
    wholesaler: 35000,
    // Planes actuales
    basic: 35000,           // Básico - $35,000/mes
    advanced: 50000,        // Premium - $50,000/mes
    premium: 70000,         // Superpremium - $70,000/mes
    superpremium: 70000,
  };

  // Precios trimestrales (x3 meses - 10% descuento)
  private readonly PLAN_QUARTERLY_PRICES: Record<string, number> = {
    retailer: 94500,        // 35000 * 3 * 0.9
    wholesaler: 94500,
    basic: 94500,
    advanced: 135000,       // 50000 * 3 * 0.9
    premium: 189000,        // 70000 * 3 * 0.9
    superpremium: 189000,
  };

  // Precios semestrales - Pago único (50% de descuento sobre 6 meses)
  private readonly PLAN_SEMESTRAL_PRICES: Record<string, number> = {
    retailer: 105000,
    wholesaler: 105000,
    basic: 105000,          // 35000 * 6 * 0.5 = $105,000
    advanced: 150000,       // 50000 * 6 * 0.5 = $150,000
    premium: 210000,        // 70000 * 6 * 0.5
    superpremium: 210000,
  };

  // Precios semestrales - 6 cuotas mensuales
  private readonly PLAN_SEMESTRAL_INSTALLMENT_PRICES: Record<string, number> = {
    retailer: 120000,
    wholesaler: 120000,
    basic: 120000,          // 6 x $20,000
    advanced: 180000,       // 6 x $30,000
    premium: 252000,        // 6 x $35,000
    superpremium: 252000,
  };

  // Precios mensuales mayoristas
  private readonly WHOLESALER_PLAN_PRICES: Record<string, number> = {
    basic: 300000,
    advanced: 500000,
    premium: 700000,
    superpremium: 700000,
    wholesaler: 300000,
  };

  private readonly WHOLESALER_QUARTERLY_PRICES: Record<string, number> = {
    basic: 810000,
    advanced: 1350000,
    premium: 1890000,
    superpremium: 1890000,
    wholesaler: 810000,
  };

  private readonly WHOLESALER_SEMESTRAL_PRICES: Record<string, number> = {
    basic: 900000,
    advanced: 1500000,
    premium: 2100000,
    superpremium: 2100000,
    wholesaler: 900000,
  };

  private readonly WHOLESALER_SEMESTRAL_INSTALLMENT_PRICES: Record<string, number> = {
    basic: 1080000,
    advanced: 1800000,
    premium: 2520000,
    superpremium: 2520000,
    wholesaler: 1080000,
  };

  // Características por plan
  private readonly PLAN_FEATURES: Record<string, {
    highlighted: boolean;      // Destacado en mapa
    searchPriority: boolean;   // Prioridad en búsqueda
    advancedStats: boolean;    // Estadísticas avanzadas
    crmAccess: boolean;        // Acceso a CRM
    dashboardWeb: boolean;     // Dashboard web
  }> = {
    retailer: { highlighted: false, searchPriority: false, advancedStats: false, crmAccess: false, dashboardWeb: false },
    wholesaler: { highlighted: false, searchPriority: false, advancedStats: false, crmAccess: false, dashboardWeb: false },
    basic: { highlighted: false, searchPriority: false, advancedStats: false, crmAccess: false, dashboardWeb: false },
    advanced: { highlighted: true, searchPriority: true, advancedStats: true, crmAccess: false, dashboardWeb: false },
    premium: { highlighted: true, searchPriority: true, advancedStats: true, crmAccess: true, dashboardWeb: true },
    superpremium: { highlighted: true, searchPriority: true, advancedStats: true, crmAccess: true, dashboardWeb: true },
  };

  constructor(
    @InjectRepository(Subscription)
    private subsRepo: Repository<Subscription>,

    @InjectRepository(SubscriptionPlanConfig)
    private planConfigRepo: Repository<SubscriptionPlanConfig>,

    @InjectRepository(Shop)
    private shopRepo: Repository<Shop>,

    private mpService: MercadoPagoService,
    private mailService: MailService,
    private pushNotificationService: PushNotificationService,
    private redisService: RedisService,
  ) {}

  // Mapea slugs de plan config DB al enum SubscriptionPlan
  private slugToEnumPlan(slug: string): string {
    const mapping: Record<string, string> = {
      'basico-retailer': 'basic',
      'premium-retailer': 'advanced',
      'basico-wholesaler': 'basic',
      'premium-wholesaler': 'advanced',
    };
    return mapping[slug] || slug;
  }

  // Resuelve el precio del plan según rol y ciclo de facturación
  private async resolvePlanPrice(
    plan: string,
    billingCycle: BillingCycle,
    isWholesaler: boolean,
    launchInstallments?: boolean,
  ): Promise<number> {
    // Intentar obtener precio de la DB primero
    try {
      const targetRole = isWholesaler ? 'wholesaler' : 'retailer';
      // Buscar por slug directo o por slug derivado (e.g., 'basic' → 'basico-retailer')
      let dbPlan = await this.planConfigRepo.findOne({
        where: { slug: plan, targetRole, isActive: true },
      });
      if (!dbPlan) {
        // Buscar por targetRole y displayOrder/nombre si el slug no coincide
        const dbPlans = await this.planConfigRepo.find({
          where: { targetRole, isActive: true },
          order: { displayOrder: 'ASC' },
        });
        dbPlan = dbPlans.find(p => this.slugToEnumPlan(p.slug) === plan) || null;
      }
      if (dbPlan) {
        if (billingCycle === BillingCycle.SEMESTRAL) {
          return launchInstallments
            ? Number(dbPlan.semestralInstallmentPrice || dbPlan.price * 6)
            : Number(dbPlan.semestralPrice || dbPlan.price * 6);
        }
        if (billingCycle === BillingCycle.QUARTERLY) {
          return Number(dbPlan.quarterlyPrice || dbPlan.price * 3);
        }
        return Number(dbPlan.price);
      }
    } catch {
      // Fallback a hardcoded
    }

    // Fallback: usar tablas de precios hardcoded según rol
    const prices = isWholesaler ? this.WHOLESALER_PLAN_PRICES : this.PLAN_PRICES;
    const quarterlyPrices = isWholesaler ? this.WHOLESALER_QUARTERLY_PRICES : this.PLAN_QUARTERLY_PRICES;
    const semestralPrices = isWholesaler ? this.WHOLESALER_SEMESTRAL_PRICES : this.PLAN_SEMESTRAL_PRICES;
    const installmentPrices = isWholesaler ? this.WHOLESALER_SEMESTRAL_INSTALLMENT_PRICES : this.PLAN_SEMESTRAL_INSTALLMENT_PRICES;

    if (billingCycle === BillingCycle.SEMESTRAL) {
      return launchInstallments
        ? (installmentPrices[plan] || prices[plan] * 6)
        : (semestralPrices[plan] || prices[plan] * 6);
    }
    if (billingCycle === BillingCycle.QUARTERLY) {
      return quarterlyPrices[plan] || prices[plan] * 3;
    }
    return prices[plan] || this.PLAN_PRICES.basic;
  }

  // -------------------------------------------------------------
  // 🔵 CREATE SUBSCRIPTION — Genera la preferencia de pago
  // -------------------------------------------------------------
  async create(dto: CreateSubscriptionDto, user: User) {
    const billingCycle = dto.billingCycle || BillingCycle.MONTHLY;
    let amount: number;

    // Determinar precio según plan, ciclo y rol del usuario
    const isWholesaler = user.role === 'wholesaler';
    amount = await this.resolvePlanPrice(dto.plan, billingCycle, isWholesaler, dto.launchInstallments);

    const subscriptionData: Partial<Subscription> = {
      plan: dto.plan,
      userId: user.id,
      amount,
      billingCycle,
      status: SubscriptionStatus.PENDING,
      autoRenew: dto.autoRenew ?? true,
      startDate: new Date(),
    };

    // Creamos y guardamos la suscripción
    const subscription = this.subsRepo.create(subscriptionData);
    const savedSubscription = await this.subsRepo.save(subscription);

    // Si autoRenew y MONTHLY → usar PreApproval (suscripción recurrente)
    if ((dto.autoRenew !== false) && billingCycle === BillingCycle.MONTHLY) {
      try {
        return await this.createWithPreApproval(savedSubscription, user);
      } catch (error) {
        this.logger.warn(`PreApproval failed, falling back to Preference: ${error.message}`);
        // Fallback to single payment preference
      }
    }

    // Pago único (semestral/trimestral o si PreApproval falló)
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
  // 🔵 CREAR SUSCRIPCIÓN CON PREAPPROVAL (AUTO-RENOVACIÓN)
  // -------------------------------------------------------------
  private async createWithPreApproval(subscription: Subscription, user: User) {
    const response = await this.mpService.createPreApproval({
      subscriptionId: subscription.id,
      reason: `Suscripción ${subscription.plan} - WALLMAPU`,
      amount: Number(subscription.amount),
      frequency: 1,
      frequencyType: 'months',
      payerEmail: user.email,
      externalReference: subscription.id,
    });

    subscription.preapprovalId = response.id ?? '';
    subscription.initPoint = response.init_point ?? '';
    await this.subsRepo.save(subscription);

    return {
      subscriptionId: subscription.id,
      preapprovalId: response.id,
      init_point: response.init_point,
    };
  }

  // -------------------------------------------------------------
  // 🔵 ACTIVAR SUSCRIPCIÓN (Webhook de Mercado Pago o Manual)
  // -------------------------------------------------------------
  async activate(subscriptionId: string, data: { manual?: boolean; plan?: SubscriptionPlan } = {}) {
    this.logger.log(`Activating subscription: ${subscriptionId}, manual: ${data.manual}, plan: ${data.plan}`);

    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) {
      this.logger.error(`Subscription not found: ${subscriptionId}`);
      return null;
    }

    // Guard: prevent duplicate webhooks from re-activating
    if (sub.status === SubscriptionStatus.ACTIVE && !data.manual) {
      this.logger.warn(`Subscription ${subscriptionId} already active, skipping webhook activation`);
      return sub;
    }

    this.logger.log(`Found subscription for user: ${sub.userId}`);

    sub.status = SubscriptionStatus.ACTIVE;
    sub.startDate = sub.startDate || new Date(); // Establecer fecha de inicio si no existe
    sub.lastPaymentDate = new Date();

    // Si se especifica un plan diferente (activación manual), actualizarlo
    if (data.plan && data.plan !== sub.plan) {
      sub.plan = data.plan;
      // Actualizar el monto según el plan y ciclo de facturación
      if (sub.billingCycle === BillingCycle.SEMESTRAL) {
        sub.amount = this.PLAN_SEMESTRAL_PRICES[data.plan];
      } else if (sub.billingCycle === BillingCycle.QUARTERLY) {
        sub.amount = this.PLAN_QUARTERLY_PRICES[data.plan];
      } else {
        sub.amount = this.PLAN_PRICES[data.plan];
      }
    }

    const next = new Date();
    const daysToAdd = sub.billingCycle === BillingCycle.SEMESTRAL ? 180
      : sub.billingCycle === BillingCycle.QUARTERLY ? 90
      : 30;
    next.setDate(next.getDate() + daysToAdd);
    sub.nextPaymentDate = next;

    await this.subsRepo.save(sub);
    this.logger.log(`Subscription ${subscriptionId} saved with status: ${sub.status}`);

    // Si el usuario tiene shops → activarlos, aplicar características del plan y generar código único
    const shops = await this.shopRepo.find({
      where: { owner: { id: sub.userId } },
      relations: ['owner'],
    });

    this.logger.log(`Found ${shops.length} shops for user ${sub.userId}`);

    // Obtener características del plan
    const planFeatures = this.PLAN_FEATURES[sub.plan] || this.PLAN_FEATURES.basic;

    for (const shop of shops) {
      this.logger.log(`Processing shop: ${shop.id} - ${shop.name}, current status: ${shop.status}, current code: ${shop.shopCode}`);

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
        this.logger.log(`Generated new shop code: ${shop.shopCode} for shop ${shop.name}`);
      }

      await this.shopRepo.save(shop);
      this.logger.log(`Shop ${shop.name} saved with status: ${shop.status}, code: ${shop.shopCode}`);

      // Enviar email con el código de tienda si es nuevo
      if (isNewCode && shop.owner?.email) {
        try {
          await this.mailService.sendShopCodeEmail({
            to: shop.owner.email,
            ownerName: shop.owner.name || 'Comerciante',
            shopName: shop.name,
            shopCode: shop.shopCode,
          });
          this.logger.log(`Shop code email sent to ${shop.owner.email}`);
        } catch (error) {
          this.logger.error(`Error enviando email de código de tienda: ${error.message}`);
        }
      }
    }

    return sub;
  }

  // -------------------------------------------------------------
  // 🔵 GENERAR CÓDIGO ÚNICO DE TIENDA (Formato: AAA001)
  // -------------------------------------------------------------
  private async generateUniqueShopCode(): Promise<string> {
    return this.shopRepo.manager.transaction(async (manager) => {
      // Obtener el último código con lock para evitar race conditions
      const lastShop = await manager
        .createQueryBuilder(Shop, 'shop')
        .where('shop.shopCode IS NOT NULL')
        .orderBy('shop.shopCode', 'DESC')
        .setLock('pessimistic_write')
        .getOne();

      if (!lastShop || !lastShop.shopCode) {
        return 'AAA001';
      }

      const lastCode = lastShop.shopCode;
      const letters = lastCode.substring(0, 3);
      const number = parseInt(lastCode.substring(3), 10);

      if (number < 999) {
        return `${letters}${String(number + 1).padStart(3, '0')}`;
      }

      const newLetters = this.incrementLetters(letters);
      return `${newLetters}001`;
    });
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
    try {
      console.log('📋 findMySubscription - userId:', userId);

      if (!userId) {
        console.error('📋 findMySubscription - userId is undefined or null');
        throw new NotFoundException('Usuario no válido');
      }

      const subscription = await this.subsRepo.findOne({
        where: {
          userId,
          status: In([SubscriptionStatus.ACTIVE, SubscriptionStatus.PENDING]),
        },
        order: { createdAt: 'DESC' },
      });

      console.log('📋 findMySubscription - Found subscription:', subscription?.id, subscription?.status);

      if (!subscription) {
        throw new NotFoundException('No tienes una suscripción activa o pendiente');
      }

      return {
        ...subscription,
        endDate: subscription.nextPaymentDate,
      };
    } catch (error) {
      console.error('📋 findMySubscription - Error:', error.message);
      throw error;
    }
  }

  // -------------------------------------------------------------
  // 🔵 PROCESAR WEBHOOK DE MERCADO PAGO
  // -------------------------------------------------------------
  async processWebhook(paymentId: string) {
    try {
      // Idempotency: skip if already processed (24h TTL)
      const redisKey = `webhook:payment:${paymentId}`;
      const alreadyProcessed = await this.redisService.get(redisKey);
      if (alreadyProcessed) {
        this.logger.warn(`Payment ${paymentId} already processed, skipping`);
        return { message: 'Payment already processed' };
      }

      const payment = await this.mpService.getPayment(paymentId);

      if (!payment) {
        return { message: 'Payment not found' };
      }

      const subscriptionId = payment.external_reference;
      if (!subscriptionId) {
        return { message: 'No subscriptionId found in external_reference' };
      }

      // Mark as processed in Redis (24h TTL = 86400 seconds)
      await this.redisService.set(redisKey, 'processed', 86400);

      // Handle payment status
      return this.handlePaymentStatus(subscriptionId, payment, paymentId);

    } catch (error) {
      this.logger.error(`Error processing webhook for payment ${paymentId}: ${error.message}`);
      throw error;
    }
  }

  // -------------------------------------------------------------
  // 🔵 PROCESAR WEBHOOK DE PREAPPROVAL (AUTO-RENOVACIÓN)
  // -------------------------------------------------------------
  async processPreApprovalWebhook(preapprovalId: string) {
    try {
      // Idempotency
      const redisKey = `webhook:preapproval:${preapprovalId}`;
      const alreadyProcessed = await this.redisService.get(redisKey);
      if (alreadyProcessed) {
        this.logger.warn(`PreApproval ${preapprovalId} already processed, skipping`);
        return { message: 'PreApproval already processed' };
      }

      const preapproval = await this.mpService.getPreApproval(preapprovalId);
      if (!preapproval) {
        return { message: 'PreApproval not found' };
      }

      // Find subscription by preapprovalId or external_reference
      let sub = await this.subsRepo.findOne({ where: { preapprovalId } });
      if (!sub && preapproval.external_reference) {
        sub = await this.subsRepo.findOne({ where: { id: preapproval.external_reference } });
      }

      if (!sub) {
        this.logger.warn(`No subscription found for preapproval ${preapprovalId}`);
        return { message: 'No subscription found for preapproval' };
      }

      await this.redisService.set(redisKey, 'processed', 86400);

      const status = preapproval.status;
      this.logger.log(`PreApproval ${preapprovalId} status: ${status} for subscription ${sub.id}`);

      switch (status) {
        case 'authorized':
          await this.activate(sub.id);
          return { message: 'Subscription activated via preapproval', status };

        case 'paused':
          sub.status = SubscriptionStatus.PAUSED;
          await this.subsRepo.save(sub);
          return { message: 'Subscription paused', status };

        case 'cancelled':
          sub.status = SubscriptionStatus.CANCELLED;
          sub.autoRenew = false;
          await this.subsRepo.save(sub);
          // Suspend shops
          const shops = await this.shopRepo.find({ where: { owner: { id: sub.userId } } });
          for (const shop of shops) {
            if (shop.isFreeAccess) continue;
            shop.status = ShopStatus.SUSPENDED;
            await this.shopRepo.save(shop);
          }
          await this.redisService.deleteKeysByPattern('products:*');
          await this.redisService.deleteKeysByPattern('product:*');
          return { message: 'Subscription cancelled via preapproval', status };

        case 'pending':
          this.logger.log(`PreApproval ${preapprovalId} is pending`);
          return { message: 'PreApproval pending', status };

        default:
          this.logger.warn(`Unknown preapproval status "${status}" for ${preapprovalId}`);
          return { message: `Unknown preapproval status: ${status}`, status };
      }
    } catch (error) {
      this.logger.error(`Error processing preapproval webhook ${preapprovalId}: ${error.message}`);
      throw error;
    }
  }

  // -------------------------------------------------------------
  // 🔵 MANEJAR ESTADO DE PAGO
  // -------------------------------------------------------------
  private async handlePaymentStatus(subscriptionId: string, payment: any, paymentId: string) {
    const status = payment.status;

    // Update lastPaymentId on the subscription
    try {
      await this.subsRepo.update(subscriptionId, { lastPaymentId: paymentId });
    } catch {
      // Non-critical, continue processing
    }

    switch (status) {
      case 'approved':
        await this.activate(subscriptionId);
        return { message: 'Subscription activated', status };

      case 'rejected':
      case 'cancelled':
        await this.markAsFailed(subscriptionId);
        return { message: `Payment ${status}, subscription marked as failed`, status };

      case 'refunded':
        await this.handleRefund(subscriptionId);
        return { message: 'Payment refunded, subscription cancelled', status };

      case 'in_process':
      case 'pending':
        this.logger.log(`Payment ${paymentId} is ${status} for subscription ${subscriptionId}`);
        return { message: `Payment ${status}, awaiting resolution`, status };

      default:
        this.logger.warn(`Unknown payment status "${status}" for payment ${paymentId}`);
        return { message: `Unknown payment status: ${status}`, status };
    }
  }

  // -------------------------------------------------------------
  // 🔵 MARCAR SUSCRIPCIÓN COMO FALLIDA
  // -------------------------------------------------------------
  private async markAsFailed(subscriptionId: string) {
    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) return;

    // Only mark as failed if it was pending
    if (sub.status === SubscriptionStatus.PENDING) {
      sub.status = SubscriptionStatus.FAILED;
      sub.failedPaymentAttempts = (sub.failedPaymentAttempts || 0) + 1;
      await this.subsRepo.save(sub);
      this.logger.log(`Subscription ${subscriptionId} marked as FAILED (attempts: ${sub.failedPaymentAttempts})`);
    }
  }

  // -------------------------------------------------------------
  // 🔵 MANEJAR REEMBOLSO
  // -------------------------------------------------------------
  private async handleRefund(subscriptionId: string) {
    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) return;

    sub.status = SubscriptionStatus.CANCELLED;
    sub.autoRenew = false;
    await this.subsRepo.save(sub);

    // Suspend user shops
    const shops = await this.shopRepo.find({ where: { owner: { id: sub.userId } } });
    for (const shop of shops) {
      if (shop.isFreeAccess) continue;
      shop.status = ShopStatus.SUSPENDED;
      await this.shopRepo.save(shop);
    }

    await this.redisService.deleteKeysByPattern('products:*');
    await this.redisService.deleteKeysByPattern('product:*');

    this.logger.log(`Subscription ${subscriptionId} cancelled due to refund`);
  }

  // -------------------------------------------------------------
  // 🔵 REINTENTAR PAGO DE SUSCRIPCIÓN
  // -------------------------------------------------------------
  async retryPayment(subscriptionId: string, userId: string) {
    const sub = await this.subsRepo.findOne({
      where: { id: subscriptionId, userId },
      relations: ['user'],
    });

    if (!sub) {
      throw new NotFoundException('Suscripción no encontrada');
    }

    if (sub.status !== SubscriptionStatus.PENDING && sub.status !== SubscriptionStatus.FAILED) {
      throw new NotFoundException('Solo se puede reintentar el pago de suscripciones pendientes o fallidas');
    }

    // Create a new MP preference with the same amount
    const preferenceResponse = await this.mpService.createPreference({
      id: sub.id,
      title: `Suscripción ${sub.plan} (reintento)`,
      amount: Number(sub.amount),
      user: sub.user,
    });

    // Update initPoint and reset to PENDING if was FAILED
    sub.initPoint = preferenceResponse.init_point ?? '';
    if (sub.status === SubscriptionStatus.FAILED) {
      sub.status = SubscriptionStatus.PENDING;
    }
    await this.subsRepo.save(sub);

    return {
      subscriptionId: sub.id,
      preferenceId: preferenceResponse.id,
      init_point: preferenceResponse.init_point,
    };
  }

  // -------------------------------------------------------------
  // 🔵 OBTENER ESTADO DE PAGO DE SUSCRIPCIÓN
  // -------------------------------------------------------------
  async getPaymentStatus(subscriptionId: string, userId: string) {
    const sub = await this.subsRepo.findOne({
      where: { id: subscriptionId, userId },
    });

    if (!sub) {
      throw new NotFoundException('Suscripción no encontrada');
    }

    const maxRetries = 3;
    const attempts = sub.failedPaymentAttempts || 0;
    const canRetry = (sub.status === SubscriptionStatus.PENDING || sub.status === SubscriptionStatus.FAILED)
      && attempts < maxRetries;

    let message: string;
    switch (sub.status) {
      case SubscriptionStatus.ACTIVE:
        message = 'Tu suscripción está activa';
        break;
      case SubscriptionStatus.PENDING:
        message = 'Tu pago está siendo procesado';
        break;
      case SubscriptionStatus.FAILED:
        message = canRetry
          ? `El pago falló. Puedes reintentar (${maxRetries - attempts} intentos restantes)`
          : 'El pago falló y se agotaron los reintentos. Contacta soporte.';
        break;
      default:
        message = `Estado de suscripción: ${sub.status}`;
    }

    return {
      status: sub.status,
      canRetryPayment: canRetry,
      attemptsRemaining: Math.max(0, maxRetries - attempts),
      message,
    };
  }

  // -------------------------------------------------------------
  // 🔵 LISTAR TODAS LAS SUSCRIPCIONES (ADMIN)
  // -------------------------------------------------------------
  async findAll(filters: FilterSubscriptionsDto) {
    try {
      const page = filters.page || 1;
      const limit = filters.limit || 10;
      const skip = (page - 1) * limit;

      this.logger.log(`Fetching subscriptions - page: ${page}, limit: ${limit}`);

      // Construir query base para contar
      const countQuery = this.subsRepo
        .createQueryBuilder('subscription')
        .leftJoin('subscription.user', 'user');

      // Construir query para datos
      const dataQuery = this.subsRepo
        .createQueryBuilder('subscription')
        .leftJoinAndSelect('subscription.user', 'user')
        .leftJoinAndSelect('user.shops', 'shop');

      // Aplicar filtros a ambas queries
      if (filters.search) {
        const searchCondition = '(LOWER(user.name) LIKE LOWER(:search) OR LOWER(user.email) LIKE LOWER(:search))';
        countQuery.andWhere(searchCondition, { search: `%${filters.search}%` });
        dataQuery.andWhere(searchCondition, { search: `%${filters.search}%` });
      }

      if (filters.status) {
        countQuery.andWhere('subscription.status = :status', { status: filters.status });
        dataQuery.andWhere('subscription.status = :status', { status: filters.status });
      }

      if (filters.plan) {
        countQuery.andWhere('subscription.plan = :plan', { plan: filters.plan });
        dataQuery.andWhere('subscription.plan = :plan', { plan: filters.plan });
      }

      if (filters.userId) {
        countQuery.andWhere('subscription.userId = :userId', { userId: filters.userId });
        dataQuery.andWhere('subscription.userId = :userId', { userId: filters.userId });
      }

      if (filters.startDate && filters.endDate) {
        countQuery.andWhere('subscription.createdAt BETWEEN :startDate AND :endDate', {
          startDate: new Date(filters.startDate),
          endDate: new Date(filters.endDate),
        });
        dataQuery.andWhere('subscription.createdAt BETWEEN :startDate AND :endDate', {
          startDate: new Date(filters.startDate),
          endDate: new Date(filters.endDate),
        });
      } else if (filters.startDate) {
        countQuery.andWhere('subscription.createdAt >= :startDate', { startDate: new Date(filters.startDate) });
        dataQuery.andWhere('subscription.createdAt >= :startDate', { startDate: new Date(filters.startDate) });
      } else if (filters.endDate) {
        countQuery.andWhere('subscription.createdAt <= :endDate', { endDate: new Date(filters.endDate) });
        dataQuery.andWhere('subscription.createdAt <= :endDate', { endDate: new Date(filters.endDate) });
      }

      // Contar total
      const total = await countQuery.getCount();

      // Obtener datos paginados
      const data = await dataQuery
        .orderBy('subscription.createdAt', 'DESC')
        .skip(skip)
        .take(limit)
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
    } catch (error) {
      this.logger.error(`Error in findAll subscriptions: ${error.message}`, error.stack);
      throw error;
    }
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

    // Cancel PreApproval in MercadoPago if exists
    if (subscription.preapprovalId) {
      try {
        await this.mpService.updatePreApprovalStatus(subscription.preapprovalId, 'cancelled');
        this.logger.log(`PreApproval ${subscription.preapprovalId} cancelled in MercadoPago`);
      } catch (error) {
        this.logger.error(`Error cancelling PreApproval ${subscription.preapprovalId}: ${error.message}`);
      }
    }

    // Cambiar estado a cancelado
    subscription.status = SubscriptionStatus.CANCELLED;
    subscription.autoRenew = false;
    await this.subsRepo.save(subscription);

    // Desactivar los shops del usuario (excepto los que tienen acceso gratuito)
    const shops = await this.shopRepo.find({ where: { owner: { id: userId } } });
    for (const shop of shops) {
      if (shop.isFreeAccess) continue;
      shop.status = ShopStatus.SUSPENDED;
      await this.shopRepo.save(shop);
    }

    // Invalidar cache de productos (ya no deben aparecer en listados)
    await this.redisService.deleteKeysByPattern('products:*');
    await this.redisService.deleteKeysByPattern('product:*');

    return {
      message: 'Suscripción cancelada exitosamente',
      subscription,
    };
  }

  // -------------------------------------------------------------
  // 🔵 CAMBIAR PLAN DE SUSCRIPCIÓN (ADMIN)
  // -------------------------------------------------------------
  async changePlan(subscriptionId: string, newPlan: SubscriptionPlan) {
    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) {
      throw new NotFoundException('Suscripción no encontrada');
    }

    const oldPlan = sub.plan;
    sub.plan = newPlan;
    if (sub.billingCycle === BillingCycle.SEMESTRAL) {
      sub.amount = this.PLAN_SEMESTRAL_PRICES[newPlan];
    } else if (sub.billingCycle === BillingCycle.QUARTERLY) {
      sub.amount = this.PLAN_QUARTERLY_PRICES[newPlan];
    } else {
      sub.amount = this.PLAN_PRICES[newPlan];
    }

    await this.subsRepo.save(sub);

    // Actualizar características del plan en las tiendas del usuario
    const planFeatures = this.PLAN_FEATURES[newPlan] || this.PLAN_FEATURES.basic;
    const shops = await this.shopRepo.find({ where: { owner: { id: sub.userId } } });
    for (const shop of shops) {
      shop.subscriptionPlan = newPlan;
      shop.isHighlighted = planFeatures.highlighted;
      shop.hasSearchPriority = planFeatures.searchPriority;
      shop.hasAdvancedStats = planFeatures.advancedStats;
      await this.shopRepo.save(shop);
    }

    this.logger.log(`Subscription ${subscriptionId} plan changed from ${oldPlan} to ${newPlan}`);

    return {
      message: 'Plan actualizado exitosamente',
      subscriptionId,
      oldPlan,
      newPlan,
      newAmount: sub.amount,
    };
  }

  // -------------------------------------------------------------
  // 🔵 CANCELAR SUSCRIPCIÓN DESDE ADMIN
  // -------------------------------------------------------------
  async adminCancel(subscriptionId: string) {
    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) {
      throw new NotFoundException('Suscripción no encontrada');
    }

    if (sub.status === SubscriptionStatus.CANCELLED) {
      return { message: 'La suscripción ya está cancelada', subscriptionId };
    }

    // Cancel PreApproval in MercadoPago if exists
    if (sub.preapprovalId) {
      try {
        await this.mpService.updatePreApprovalStatus(sub.preapprovalId, 'cancelled');
        this.logger.log(`PreApproval ${sub.preapprovalId} cancelled in MercadoPago (admin)`);
      } catch (error) {
        this.logger.error(`Error cancelling PreApproval ${sub.preapprovalId}: ${error.message}`);
      }
    }

    sub.status = SubscriptionStatus.CANCELLED;
    sub.autoRenew = false;
    await this.subsRepo.save(sub);

    // Suspender tiendas del usuario (excepto las que tienen acceso gratuito)
    const shops = await this.shopRepo.find({ where: { owner: { id: sub.userId } } });
    for (const shop of shops) {
      if (shop.isFreeAccess) continue;
      shop.status = ShopStatus.SUSPENDED;
      await this.shopRepo.save(shop);
    }

    // Invalidar cache de productos (ya no deben aparecer en listados)
    await this.redisService.deleteKeysByPattern('products:*');
    await this.redisService.deleteKeysByPattern('product:*');

    this.logger.log(`Subscription ${subscriptionId} cancelled by admin`);

    return {
      message: 'Suscripción cancelada exitosamente',
      subscriptionId,
    };
  }

  // -------------------------------------------------------------
  // 🔵 REACTIVAR SUSCRIPCIÓN (ADMIN)
  // -------------------------------------------------------------
  async reactivate(subscriptionId: string, plan?: SubscriptionPlan) {
    const sub = await this.subsRepo.findOne({ where: { id: subscriptionId } });
    if (!sub) {
      throw new NotFoundException('Suscripción no encontrada');
    }

    if (sub.status === SubscriptionStatus.ACTIVE) {
      return { message: 'La suscripción ya está activa', subscriptionId };
    }

    // Reactivar usando la lógica existente de activate
    const activated = await this.activate(subscriptionId, {
      manual: true,
      plan: plan || sub.plan,
    });

    this.logger.log(`Subscription ${subscriptionId} reactivated by admin`);

    return {
      message: 'Suscripción reactivada exitosamente',
      subscriptionId,
      plan: activated?.plan,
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
    const superpremiumActive = await this.subsRepo.count({
      where: { plan: SubscriptionPlan.SUPERPREMIUM, status: SubscriptionStatus.ACTIVE },
    });

    // Calcular ingresos mensuales proyectados (solo suscripciones activas)
    const monthlyRevenue =
      retailerActive * this.PLAN_PRICES.retailer +
      wholesalerActive * this.PLAN_PRICES.wholesaler +
      basicActive * this.PLAN_PRICES.basic +
      advancedActive * this.PLAN_PRICES.advanced +
      premiumActive * this.PLAN_PRICES.premium +
      superpremiumActive * this.PLAN_PRICES.superpremium;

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
        // Planes actuales
        basic: basicActive,
        advanced: advancedActive,
        premium: premiumActive,
        superpremium: superpremiumActive,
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
    this.logger.log('Generating codes for existing shops without code...');

    // Buscar tiendas activas sin código usando QueryBuilder para manejar NULL correctamente
    const shopsWithoutCode = await this.shopRepo
      .createQueryBuilder('shop')
      .where('shop.status = :status', { status: ShopStatus.ACTIVE })
      .andWhere('(shop.shopCode IS NULL OR shop.shopCode = :empty)', { empty: '' })
      .getMany();

    this.logger.log(`Found ${shopsWithoutCode.length} shops without code`);

    const generatedShops: { id: string; name: string; shopCode: string }[] = [];

    for (const shop of shopsWithoutCode) {
      shop.shopCode = await this.generateUniqueShopCode();
      await this.shopRepo.save(shop);
      this.logger.log(`Generated code ${shop.shopCode} for shop ${shop.name} (${shop.id})`);
      generatedShops.push({
        id: shop.id,
        name: shop.name,
        shopCode: shop.shopCode,
      });
    }

    this.logger.log(`Total codes generated: ${generatedShops.length}`);

    return {
      message: 'Códigos generados exitosamente',
      generated: generatedShops.length,
      shops: generatedShops,
    };
  }

  // -------------------------------------------------------------
  // 🔵 CRON: EXPIRACIÓN AUTOMÁTICA DE SUSCRIPCIONES VENCIDAS
  // Se ejecuta todos los días a las 0:05 AM (Argentina)
  // -------------------------------------------------------------
  @Cron('5 0 * * *', { timeZone: 'America/Argentina/Buenos_Aires' })
  async handleExpiredSubscriptions() {
    this.logger.log('Ejecutando cron de expiración de suscripciones...');

    const now = new Date();

    const expiredSubscriptions = await this.subsRepo.find({
      where: {
        status: SubscriptionStatus.ACTIVE,
        nextPaymentDate: LessThan(now),
      },
    });

    this.logger.log(`Encontradas ${expiredSubscriptions.length} suscripciones vencidas`);

    for (const sub of expiredSubscriptions) {
      sub.status = SubscriptionStatus.EXPIRED;
      await this.subsRepo.save(sub);
      this.logger.log(`Suscripción ${sub.id} (usuario ${sub.userId}) marcada como EXPIRED`);

      // Suspender tiendas del usuario
      const shops = await this.shopRepo.find({
        where: { owner: { id: sub.userId } },
      });

      for (const shop of shops) {
        // No suspender tiendas con acceso gratuito habilitado por admin
        if (shop.isFreeAccess) {
          this.logger.log(`Tienda ${shop.name} (${shop.id}) tiene acceso gratuito, no se suspende`);
          continue;
        }
        shop.status = ShopStatus.SUSPENDED;
        await this.shopRepo.save(shop);
        this.logger.log(`Tienda ${shop.name} (${shop.id}) suspendida`);
      }
    }

    // Invalidar cache de productos si hubo suspensiones
    if (expiredSubscriptions.length > 0) {
      await this.redisService.deleteKeysByPattern('products:*');
      await this.redisService.deleteKeysByPattern('product:*');
    }

    this.logger.log(`Cron de expiración finalizado. ${expiredSubscriptions.length} suscripciones expiradas.`);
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
            ? 'Renova ahora para no perder tu presencia en wallmapu.'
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
  // 🔵 OBTENER PLANES DISPONIBLES (lee de DB, fallback hardcoded)
  // -------------------------------------------------------------
  async getAvailablePlans(targetRole?: string) {
    try {
      const where: any = { isActive: true };
      if (targetRole) {
        where.targetRole = targetRole;
      }

      const dbPlans = await this.planConfigRepo.find({
        where,
        order: { displayOrder: 'ASC' },
      });

      if (dbPlans.length > 0) {
        return {
          plans: dbPlans.map(plan => ({
            id: this.slugToEnumPlan(plan.slug),
            name: plan.name,
            price: Number(plan.price),
            quarterlyPrice: plan.quarterlyPrice ? Number(plan.quarterlyPrice) : null,
            semestralPrice: plan.semestralPrice ? Number(plan.semestralPrice) : null,
            semestralInstallmentPrice: plan.semestralInstallmentPrice ? Number(plan.semestralInstallmentPrice) : null,
            currency: 'ARS',
            description: plan.description,
            features: plan.features,
            targetRole: plan.targetRole,
            maxProducts: plan.maxProducts,
            maxImages: plan.maxImages,
            hasAnalytics: plan.hasAnalytics,
            hasBanners: plan.hasBanners,
            hasHighlight: plan.hasHighlight,
            hasSearchPriority: plan.hasSearchPriority,
            recommended: plan.recommended,
            displayOrder: plan.displayOrder,
          })),
        };
      }
    } catch (error) {
      this.logger.warn('Could not load plans from DB, using hardcoded fallback');
    }

    // Fallback hardcoded — planes con IDs compatibles con el enum SubscriptionPlan
    const retailerPlans = [
      {
        id: 'basic',
        name: 'Plan Básico',
        price: this.PLAN_PRICES.basic,
        quarterlyPrice: this.PLAN_QUARTERLY_PRICES.basic,
        semestralPrice: this.PLAN_SEMESTRAL_PRICES.basic,
        semestralInstallmentPrice: this.PLAN_SEMESTRAL_INSTALLMENT_PRICES.basic,
        currency: 'ARS',
        description: 'Plan básico para comenzar tu negocio en Wallmapu',
        features: [
          'Catálogo de productos',
          'Presencia en el mapa',
          'Código único de tienda',
          'Recepción de pedidos',
        ],
        targetRole: 'retailer',
        recommended: false,
        displayOrder: 1,
      },
      {
        id: 'advanced',
        name: 'Plan Premium',
        price: this.PLAN_PRICES.advanced,
        quarterlyPrice: this.PLAN_QUARTERLY_PRICES.advanced,
        semestralPrice: this.PLAN_SEMESTRAL_PRICES.advanced,
        semestralInstallmentPrice: this.PLAN_SEMESTRAL_INSTALLMENT_PRICES.advanced,
        currency: 'ARS',
        description: 'Más visibilidad y herramientas para hacer crecer tu negocio',
        features: [
          'Todo lo del plan Básico',
          'Destacado en el mapa',
          'Prioridad en búsquedas',
          'Estadísticas avanzadas',
        ],
        targetRole: 'retailer',
        recommended: true,
        displayOrder: 2,
      },
    ];

    const wholesalerPlans = [
      {
        id: 'basic',
        name: 'Plan Básico Distribuidora',
        price: 300000,
        quarterlyPrice: 810000,
        semestralPrice: 900000,
        semestralInstallmentPrice: 1080000,
        currency: 'ARS',
        description: 'Plan básico para distribuidoras en Wallmapu',
        features: [
          'Catálogo de productos',
          'Presencia en el mapa',
          'Código único de tienda',
          'Recepción de pedidos',
        ],
        targetRole: 'wholesaler',
        recommended: false,
        displayOrder: 1,
      },
      {
        id: 'advanced',
        name: 'Plan Premium Distribuidora',
        price: 500000,
        quarterlyPrice: 1350000,
        semestralPrice: 1500000,
        semestralInstallmentPrice: 1800000,
        currency: 'ARS',
        description: 'Más visibilidad y herramientas para tu distribuidora',
        features: [
          'Todo lo del plan Básico',
          'Destacado en el mapa',
          'Prioridad en búsquedas',
          'Estadísticas avanzadas',
        ],
        targetRole: 'wholesaler',
        recommended: true,
        displayOrder: 2,
      },
    ];

    const plans = targetRole === 'wholesaler' ? wholesalerPlans : retailerPlans;
    return { plans };
  }

  // -------------------------------------------------------------
  // 🔵 CRUD PLANES DE SUSCRIPCIÓN (ADMIN)
  // -------------------------------------------------------------
  async createPlanConfig(dto: CreatePlanDto): Promise<SubscriptionPlanConfig> {
    const plan = this.planConfigRepo.create(dto);
    return this.planConfigRepo.save(plan);
  }

  async findAllPlanConfigs(): Promise<SubscriptionPlanConfig[]> {
    return this.planConfigRepo.find({ order: { displayOrder: 'ASC', targetRole: 'ASC' } });
  }

  async findPlanConfigById(id: string): Promise<SubscriptionPlanConfig> {
    const plan = await this.planConfigRepo.findOne({ where: { id } });
    if (!plan) {
      throw new NotFoundException('Plan no encontrado');
    }
    return plan;
  }

  async updatePlanConfig(id: string, dto: UpdatePlanDto): Promise<SubscriptionPlanConfig> {
    const plan = await this.findPlanConfigById(id);
    Object.assign(plan, dto);
    return this.planConfigRepo.save(plan);
  }

  async deletePlanConfig(id: string): Promise<{ message: string }> {
    const plan = await this.findPlanConfigById(id);
    plan.isActive = false;
    await this.planConfigRepo.save(plan);
    return { message: 'Plan desactivado exitosamente' };
  }

  // -------------------------------------------------------------
  // 🔵 SEED: Crear planes iniciales si no existen
  // -------------------------------------------------------------
  async seedPlans(): Promise<{ message: string; created: number }> {
    const existing = await this.planConfigRepo.count();
    if (existing > 0) {
      return { message: 'Plans already seeded', created: 0 };
    }

    const plans: Partial<SubscriptionPlanConfig>[] = [
      // Retailer plans
      {
        name: 'Plan Básico',
        slug: 'basico-retailer',
        targetRole: 'retailer',
        price: 35000,
        semestralPrice: 105000,
        semestralInstallmentPrice: 120000,
        quarterlyPrice: 94500,
        features: [
          'Catálogo de productos',
          'Presencia en el mapa',
          'Código único de tienda',
          'Recepción de pedidos',
        ],
        maxProducts: 50,
        maxImages: 5,
        hasAnalytics: false,
        hasBanners: false,
        hasHighlight: false,
        hasSearchPriority: false,
        isActive: true,
        displayOrder: 1,
        description: 'Plan básico para comenzar tu negocio en Wallmapu',
        recommended: false,
      },
      {
        name: 'Plan Premium',
        slug: 'premium-retailer',
        targetRole: 'retailer',
        price: 50000,
        semestralPrice: 150000,
        semestralInstallmentPrice: 180000,
        quarterlyPrice: 135000,
        features: [
          'Todo lo del plan Básico',
          'Destacado en el mapa',
          'Prioridad en búsquedas',
          'Estadísticas avanzadas',
        ],
        maxProducts: 200,
        maxImages: 10,
        hasAnalytics: true,
        hasBanners: true,
        hasHighlight: true,
        hasSearchPriority: true,
        isActive: true,
        displayOrder: 2,
        description: 'Más visibilidad y herramientas para hacer crecer tu negocio',
        recommended: true,
      },
      // Wholesaler plans
      {
        name: 'Plan Básico',
        slug: 'basico-wholesaler',
        targetRole: 'wholesaler',
        price: 300000,
        semestralPrice: 900000,
        semestralInstallmentPrice: 1080000,
        quarterlyPrice: 810000,
        features: [
          'Catálogo de productos',
          'Presencia en el mapa',
          'Código único de tienda',
          'Recepción de pedidos',
        ],
        maxProducts: 100,
        maxImages: 5,
        hasAnalytics: false,
        hasBanners: false,
        hasHighlight: false,
        hasSearchPriority: false,
        isActive: true,
        displayOrder: 1,
        description: 'Plan básico para distribuidoras en Wallmapu',
        recommended: false,
      },
      {
        name: 'Plan Premium',
        slug: 'premium-wholesaler',
        targetRole: 'wholesaler',
        price: 500000,
        semestralPrice: 1500000,
        semestralInstallmentPrice: 1800000,
        quarterlyPrice: 1350000,
        features: [
          'Todo lo del plan Básico',
          'Destacado en el mapa',
          'Prioridad en búsquedas',
          'Estadísticas avanzadas',
        ],
        maxProducts: 500,
        maxImages: 10,
        hasAnalytics: true,
        hasBanners: true,
        hasHighlight: true,
        hasSearchPriority: true,
        isActive: true,
        displayOrder: 2,
        description: 'Más visibilidad y herramientas para tu distribuidora',
        recommended: true,
      },
    ];

    const created = await this.planConfigRepo.save(
      plans.map(p => this.planConfigRepo.create(p)),
    );

    return { message: 'Plans seeded successfully', created: created.length };
  }
}
