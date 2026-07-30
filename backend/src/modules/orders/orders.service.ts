import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets } from 'typeorm';
import { Order, OrderStatus, DeliveryType, FulfillmentStatus } from './entities/order.entity';
import { FilterShopOrdersDto } from './dtos/filter-shop-orders.dto';
import { OrderItem } from './entities/order-item.entity';
import { User } from '../users/entities/user.entity';
import { CartService } from '../cart/cart.service';
import { MercadoPagoService } from '../../common/services/mercadopago.service';
import { OrderResponseDto } from './dtos/order-response.dto';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../mail/mail.service';
import {
  CheckoutWhatsappDto,
  WhatsappCheckoutResponse,
  ShopWhatsappInfo
} from './dtos/checkout-whatsapp.dto';
import { Shop, ShopStatus } from '../shops/entities/shop.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement, StockMovementType } from '../products/entities/stock-movement.entity';
import { RedisService } from '../../common/redis/redis.service';
import { PushNotificationService } from '../../common/services/push-notification.service';
import { FilterAdminOrdersDto } from './dtos/filter-admin-orders.dto';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private orderItemRepository: Repository<OrderItem>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Shop)
    private shopRepository: Repository<Shop>,
    private cartService: CartService,
    private mercadoPagoService: MercadoPagoService,
    private configService: ConfigService,
    private mailService: MailService,
    private dataSource: DataSource,
    private redisService: RedisService,
    private pushNotificationService: PushNotificationService,
  ) {}

  async createCheckout(user: User) {
    const cart = await this.cartService.getCart(user);

    if (!cart.items || cart.items.length === 0) {
      throw new BadRequestException('El carrito está vacío');
    }

    // Verificar stock de todos los productos
    for (const item of cart.items) {
      if (item.stock < item.quantity) {
        throw new BadRequestException(
          `Stock insuficiente para ${item.productName}. Disponible: ${item.stock}`,
        );
      }
    }

    // Verificar suscripción de las tiendas
    const shopIds = [...new Set(cart.items.map(item => item.shopId))];
    for (const shopId of shopIds) {
      const sellerShop = await this.shopRepository.findOne({ where: { id: shopId } });
      if (sellerShop && sellerShop.status !== ShopStatus.ACTIVE && !sellerShop.isFreeAccess) {
        throw new BadRequestException(
          `La tienda ${sellerShop.name} no está disponible actualmente`,
        );
      }
    }

    // Crear la orden
    const order = this.orderRepository.create({
      userId: user.id,
      totalAmount: cart.totalAmount,
      status: OrderStatus.PENDING,
    });

    const savedOrder = await this.orderRepository.save(order);

    // Crear los items de la orden
    const orderItems = cart.items.map((cartItem) => {
      return this.orderItemRepository.create({
        orderId: savedOrder.id,
        productId: cartItem.productId,
        productName: cartItem.productName,
        quantity: cartItem.quantity,
        price: cartItem.priceAtAddition,
        subtotal: cartItem.subtotal,
        shopId: cartItem.shopId,
        shopName: cartItem.shopName,
      });
    });

    await this.orderItemRepository.save(orderItems);

    // Generar preferencia de pago en MercadoPago
    try {
      const frontendUrl = this.configService.get('FRONTEND_URL');
      const backendUrl = this.configService.get('BACKEND_URL');

      const preference = await this.mercadoPagoService.createPreference({
        id: savedOrder.id,
        title: `Orden #${savedOrder.id.substring(0, 8)}`,
        amount: Number(cart.totalAmount),
        user: user,
        type: 'order',
        successUrl: `${frontendUrl}/orders/success`,
        failureUrl: `${frontendUrl}/orders/failure`,
        notificationUrl: `${backendUrl}/api/orders/webhook/mercadopago`,
      });

      // Actualizar la orden con la información de MercadoPago
      savedOrder.preferenceId = preference.id || null;
      savedOrder.paymentUrl = preference.init_point || null;
      await this.orderRepository.save(savedOrder);

      // Vaciar el carrito después de crear la orden
      await this.cartService.clearCart(user);

      // Cargar la orden con sus items
      const orderWithItems = await this.orderRepository.findOne({
        where: { id: savedOrder.id },
        relations: ['items'],
      });

      if (!orderWithItems) {
        throw new NotFoundException('Error al cargar la orden');
      }

      return {
        message: 'Checkout creado exitosamente',
        order: OrderResponseDto.fromEntity(orderWithItems),
      };
    } catch (error) {
      this.logger.error('Error al crear preferencia de MercadoPago', error);
      throw new BadRequestException(
        'Error al generar el link de pago. Intenta nuevamente.',
      );
    }
  }

  async getOrders(user: User) {
    const orders = await this.orderRepository.find({
      where: { userId: user.id },
      relations: ['items'],
      order: { createdAt: 'DESC' },
    });

    return {
      data: orders.map(order => OrderResponseDto.fromEntity(order)),
      total: orders.length,
    };
  }

  async getOrder(user: User, orderId: string) {
    const order = await this.orderRepository.findOne({
      where: { id: orderId, userId: user.id },
      relations: ['items'],
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    return OrderResponseDto.fromEntity(order);
  }

  async processPaymentWebhook(paymentId: string) {
    this.logger.log(`Procesando webhook de pago: ${paymentId}`);

    try {
      const payment = await this.mercadoPagoService.getPayment(paymentId);

      this.logger.debug(`Información del pago: ${JSON.stringify(payment)}`);

      const orderId = payment.external_reference;
      const paymentStatus = payment.status;

      if (!orderId) {
        this.logger.warn('El pago no tiene external_reference (orderId)');
        return { message: 'Pago sin referencia externa' };
      }

      const order = await this.orderRepository.findOne({
        where: { id: orderId },
      });

      if (!order) {
        this.logger.warn(`Orden no encontrada: ${orderId}`);
        return { message: 'Orden no encontrada' };
      }

      // Actualizar el estado de la orden según el estado del pago
      order.paymentId = paymentId;

      if (paymentStatus === 'approved') {
        order.status = OrderStatus.PAID;
        this.logger.log(`✅ Orden ${orderId} marcada como PAID`);

        // Enviar email de confirmación de compra
        try {
          const user = await this.userRepository.findOne({ where: { id: order.userId } });
          const orderWithItems = await this.orderRepository.findOne({
            where: { id: orderId },
            relations: ['items'],
          });

          if (user && orderWithItems) {
            await this.mailService.sendOrderConfirmationEmail({
              to: user.email,
              name: user.name,
              orderId: order.id,
              totalAmount: Number(order.totalAmount),
              itemsCount: orderWithItems.items.length,
            });
            this.logger.log(`📧 Email de confirmación enviado a ${user.email}`);
          }
        } catch (emailError) {
          this.logger.error('Error al enviar email de confirmación:', emailError);
          // No lanzar error, la confirmación de pago debe completarse aunque falle el email
        }
      } else if (paymentStatus === 'rejected' || paymentStatus === 'cancelled') {
        order.status = OrderStatus.FAILED;
        this.logger.log(`❌ Orden ${orderId} marcada como FAILED`);
      } else {
        this.logger.log(`⏳ Pago en estado: ${paymentStatus}`);
      }

      await this.orderRepository.save(order);

      return {
        message: 'Webhook procesado correctamente',
        orderId: order.id,
        status: order.status,
      };
    } catch (error) {
      this.logger.error('Error procesando webhook', error);
      throw error;
    }
  }

  // ─── SHOP ORDERS (para dueños de tienda) ───────────────────────────

  private async findUserShop(user: User): Promise<Shop> {
    const shop = await this.shopRepository.findOne({
      where: { owner: { id: user.id } },
    });
    if (!shop) {
      throw new NotFoundException('No tienes una tienda registrada');
    }
    return shop;
  }

  async getShopOrders(user: User, filters: FilterShopOrdersDto) {
    const shop = await this.findUserShop(user);
    const { page = 1, limit = 20, fulfillmentStatus, status, search } = filters;

    const qb = this.orderRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'allItems')
      .leftJoinAndSelect('allItems.product', 'product')
      .leftJoinAndSelect('order.user', 'buyer')
      .where(new Brackets(qb => {
        qb.where('order.shopId = :shopId', { shopId: shop.id })
          .orWhere('allItems.shopId = :shopIdStr', { shopIdStr: String(shop.id) });
      }));

    if (fulfillmentStatus) {
      qb.andWhere('order.fulfillmentStatus = :fulfillmentStatus', { fulfillmentStatus });
    }
    if (status) {
      qb.andWhere('order.status = :status', { status });
    }
    if (search) {
      qb.andWhere(
        '(order.id::text ILIKE :search OR buyer.name ILIKE :search OR buyer.email ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const total = await qb.getCount();

    const orders = await qb
      .orderBy('order.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    // Filter items to only show this shop's items and calculate shop subtotal
    const data = orders.map((order) => {
      const shopItems = order.items.filter((i) => i.shopId === shop.id);
      const shopSubtotal = shopItems.reduce((sum, i) => sum + Number(i.subtotal), 0);
      return {
        id: order.id,
        status: order.status,
        fulfillmentStatus: order.fulfillmentStatus,
        deliveryType: order.deliveryType,
        paymentMethod: order.paymentMethod,
        deliveryAddress: order.deliveryAddress,
        deliveryCity: order.deliveryCity,
        deliveryProvince: order.deliveryProvince,
        deliveryBarrio: order.deliveryBarrio,
        deliveryPhone: order.deliveryPhone,
        notes: order.notes,
        shopSubtotal,
        totalAmount: Number(order.totalAmount),
        buyer: order.user
          ? { id: order.user.id, name: order.user.name, email: order.user.email, phone: order.user.phone }
          : null,
        items: shopItems.map((i) => ({
          id: i.id,
          productId: i.productId,
          productName: i.productName,
          productImage: i.product?.images?.[0] || null,
          quantity: i.quantity,
          price: Number(i.price),
          subtotal: Number(i.subtotal),
        })),
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      };
    });

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getShopOrderDetail(user: User, orderId: string) {
    const shop = await this.findUserShop(user);

    const order = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: ['items', 'user'],
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    const shopItems = order.items.filter((i) => i.shopId === shop.id);
    if (shopItems.length === 0) {
      throw new NotFoundException('Esta orden no contiene productos de tu tienda');
    }

    const shopSubtotal = shopItems.reduce((sum, i) => sum + Number(i.subtotal), 0);

    return {
      id: order.id,
      status: order.status,
      fulfillmentStatus: order.fulfillmentStatus,
      deliveryType: order.deliveryType,
      paymentMethod: order.paymentMethod,
      deliveryAddress: order.deliveryAddress,
      deliveryCity: order.deliveryCity,
      deliveryProvince: order.deliveryProvince,
      deliveryBarrio: order.deliveryBarrio,
      deliveryPhone: order.deliveryPhone,
      notes: order.notes,
      shopSubtotal,
      totalAmount: Number(order.totalAmount),
      buyer: order.user
        ? { id: order.user.id, name: order.user.name, email: order.user.email, phone: order.user.phone }
        : null,
      items: shopItems.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        quantity: i.quantity,
        price: Number(i.price),
        subtotal: Number(i.subtotal),
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  private static FULFILLMENT_TRANSITIONS: Record<FulfillmentStatus, FulfillmentStatus[]> = {
    [FulfillmentStatus.PENDING]: [FulfillmentStatus.CONFIRMED, FulfillmentStatus.CANCELLED],
    [FulfillmentStatus.CONFIRMED]: [FulfillmentStatus.PREPARING, FulfillmentStatus.READY, FulfillmentStatus.SHIPPED, FulfillmentStatus.DELIVERED, FulfillmentStatus.CANCELLED],
    [FulfillmentStatus.PREPARING]: [FulfillmentStatus.READY, FulfillmentStatus.SHIPPED, FulfillmentStatus.DELIVERED, FulfillmentStatus.CANCELLED],
    [FulfillmentStatus.READY]: [FulfillmentStatus.SHIPPED, FulfillmentStatus.DELIVERED, FulfillmentStatus.CANCELLED],
    [FulfillmentStatus.SHIPPED]: [FulfillmentStatus.DELIVERED],
    [FulfillmentStatus.DELIVERED]: [],
    [FulfillmentStatus.CANCELLED]: [],
  };

  /** Statuses from which stock has already been deducted */
  private static STOCK_DEDUCTED_STATUSES = new Set([
    FulfillmentStatus.CONFIRMED,
    FulfillmentStatus.PREPARING,
    FulfillmentStatus.READY,
    FulfillmentStatus.SHIPPED,
    FulfillmentStatus.DELIVERED,
  ]);

  async updateFulfillmentStatus(user: User, orderId: string, newStatus: FulfillmentStatus) {
    const shop = await this.findUserShop(user);

    const order = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: ['items'],
    });

    if (!order) {
      throw new NotFoundException('Orden no encontrada');
    }

    const shopItems = order.items.filter((i) => i.shopId === shop.id);
    if (shopItems.length === 0) {
      throw new NotFoundException('Esta orden no contiene productos de tu tienda');
    }

    const currentStatus = order.fulfillmentStatus || FulfillmentStatus.PENDING;
    const allowedTransitions = OrdersService.FULFILLMENT_TRANSITIONS[currentStatus];

    if (!allowedTransitions.includes(newStatus)) {
      throw new BadRequestException(
        `No se puede cambiar de '${currentStatus}' a '${newStatus}'. Transiciones permitidas: ${allowedTransitions.join(', ') || 'ninguna'}`,
      );
    }

    // Atomic stock deduction when CONFIRMED
    if (newStatus === FulfillmentStatus.CONFIRMED) {
      await this.deductStockForOrder(order, shopItems);
    }

    // Return stock when CANCELLED (only if stock was already deducted)
    if (newStatus === FulfillmentStatus.CANCELLED && OrdersService.STOCK_DEDUCTED_STATUSES.has(currentStatus)) {
      await this.returnStockForOrder(order, shopItems);
    }

    order.fulfillmentStatus = newStatus;
    await this.orderRepository.save(order);

    // Invalidar cache del dashboard de la tienda
    await this.redisService.deleteKeysByPattern(`shop-analytics:*${shop.id}*`);

    return {
      message: 'Estado de cumplimiento actualizado',
      orderId: order.id,
      fulfillmentStatus: order.fulfillmentStatus,
    };
  }

  private async deductStockForOrder(order: Order, shopItems: OrderItem[]) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const item of shopItems) {
        // Atomic: UPDATE ... WHERE stock >= qty
        const result = await queryRunner.manager
          .createQueryBuilder()
          .update(Product)
          .set({ stock: () => `stock - ${item.quantity}` })
          .where('id = :id AND stock >= :qty', { id: item.productId, qty: item.quantity })
          .execute();

        if (result.affected === 0) {
          throw new BadRequestException(
            `Stock insuficiente para "${item.productName}". No se puede confirmar el pedido.`,
          );
        }

        // Get the updated stock value
        const product = await queryRunner.manager.findOne(Product, { where: { id: item.productId } });
        const newStock = product?.stock ?? 0;
        const previousStock = newStock + item.quantity;

        await queryRunner.manager.save(StockMovement, {
          productId: item.productId,
          shopId: item.shopId,
          type: StockMovementType.SALE_DEDUCTION,
          quantity: -item.quantity,
          previousStock,
          newStock,
          referenceType: 'order',
          referenceId: order.id,
          notes: `Venta - Orden #${order.id.substring(0, 8)}`,
        });
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async returnStockForOrder(order: Order, shopItems: OrderItem[]) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const item of shopItems) {
        await queryRunner.manager
          .createQueryBuilder()
          .update(Product)
          .set({ stock: () => `stock + ${item.quantity}` })
          .where('id = :id', { id: item.productId })
          .execute();

        const product = await queryRunner.manager.findOne(Product, { where: { id: item.productId } });
        const newStock = product?.stock ?? 0;
        const previousStock = newStock - item.quantity;

        await queryRunner.manager.save(StockMovement, {
          productId: item.productId,
          shopId: item.shopId,
          type: StockMovementType.RETURN,
          quantity: item.quantity,
          previousStock,
          newStock,
          referenceType: 'order',
          referenceId: order.id,
          notes: `Devolución - Orden #${order.id.substring(0, 8)} cancelada`,
        });
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Crear checkout vía WhatsApp
   * - Agrupa items del carrito por tienda
   * - Crea una orden por cada tienda
   * - Genera mensaje de WhatsApp con detalles del pedido
   * - Retorna URLs de WhatsApp para cada tienda
   */
  async createWhatsappCheckout(
    user: User,
    dto: CheckoutWhatsappDto,
  ): Promise<WhatsappCheckoutResponse> {
    this.logger.log(`Creando checkout de WhatsApp para usuario: ${user.id}`);

    // Validar datos de entrega si es necesario
    if (dto.deliveryType === DeliveryType.DELIVERY) {
      if (!dto.deliveryAddress || !dto.deliveryCity || !dto.deliveryProvince) {
        throw new BadRequestException(
          'La dirección de entrega es requerida para envío a domicilio',
        );
      }
    }

    // Obtener carrito del usuario
    const cart = await this.cartService.getCart(user);

    if (!cart.items || cart.items.length === 0) {
      throw new BadRequestException('El carrito está vacío');
    }

    // Verificar stock de todos los productos
    for (const item of cart.items) {
      if (item.stock < item.quantity) {
        throw new BadRequestException(
          `Stock insuficiente para ${item.productName}. Disponible: ${item.stock}`,
        );
      }
    }

    // Verificar suscripción de las tiendas
    const checkShopIds = [...new Set(cart.items.map(item => item.shopId))];
    for (const shopId of checkShopIds) {
      const sellerShop = await this.shopRepository.findOne({ where: { id: shopId } });
      if (sellerShop && sellerShop.status !== ShopStatus.ACTIVE && !sellerShop.isFreeAccess) {
        throw new BadRequestException(
          `La tienda ${sellerShop.name} no está disponible actualmente`,
        );
      }
    }

    // Agrupar items por tienda
    const itemsByShop = cart.items.reduce((acc, item) => {
      if (!acc[item.shopId]) {
        acc[item.shopId] = [];
      }
      acc[item.shopId].push(item);
      return acc;
    }, {} as Record<string, typeof cart.items>);

    // VALIDACIÓN: Solo permitir checkout de una tienda a la vez
    const shopIds = Object.keys(itemsByShop);
    if (shopIds.length > 1) {
      const shopNames = cart.items
        .map(item => item.shopName)
        .filter((value, index, self) => self.indexOf(value) === index)
        .join(', ');

      throw new BadRequestException(
        `El carrito contiene productos de ${shopIds.length} tiendas diferentes (${shopNames}). ` +
        `Por favor, realiza la compra de una tienda a la vez.`,
      );
    }

    const shopWhatsappInfos: ShopWhatsappInfo[] = [];

    // Crear una orden por cada tienda
    for (const [shopId, items] of Object.entries(itemsByShop)) {
      // Calcular total de esta tienda
      const shopTotal = items.reduce((sum, item) => sum + item.subtotal, 0);

      // Obtener información de la tienda
      const shop = await this.shopRepository.findOne({ where: { id: shopId } });

      if (!shop) {
        this.logger.warn(`Tienda no encontrada: ${shopId}`);
        continue;
      }

      // Crear la orden
      const order = this.orderRepository.create({
        userId: user.id,
        shopId: shop.id,
        totalAmount: shopTotal,
        status: OrderStatus.PENDING_WHATSAPP,
        deliveryType: dto.deliveryType,
        paymentMethod: dto.paymentMethod,
        deliveryAddress: dto.deliveryAddress || null,
        deliveryCity: dto.deliveryCity || null,
        deliveryProvince: dto.deliveryProvince || null,
        deliveryBarrio: dto.deliveryBarrio || null,
        deliveryPhone: dto.deliveryPhone || null,
        notes: dto.notes || null,
      });

      const savedOrder = await this.orderRepository.save(order);

      // Crear items de la orden
      const orderItems = items.map((cartItem) => {
        return this.orderItemRepository.create({
          orderId: savedOrder.id,
          productId: cartItem.productId,
          productName: cartItem.productName,
          quantity: cartItem.quantity,
          price: cartItem.priceAtAddition,
          subtotal: cartItem.subtotal,
          shopId: cartItem.shopId,
          shopName: cartItem.shopName,
        });
      });

      await this.orderItemRepository.save(orderItems);

      // Generar mensaje de WhatsApp
      const whatsappMessage = this.generateWhatsappMessage(
        user,
        shop,
        savedOrder,
        items,
        dto,
      );

      // Generar URL de WhatsApp
      const rawPhone = shop.phone;
      let shopPhone = rawPhone
        ? rawPhone.replace(/\D/g, '') // Eliminar caracteres no numéricos
        : null;

      // Fix formato Argentina: 54 + 9 + código de área + número
      // Si el teléfono empieza con 54 pero no tiene el 9, agregarlo
      if (shopPhone && shopPhone.startsWith('54') && !shopPhone.startsWith('549') && shopPhone.length >= 12) {
        shopPhone = '549' + shopPhone.substring(2);
      }

      if (!shopPhone) {
        this.logger.warn(
          `Tienda ${shop.name} no tiene teléfono configurado`,
        );
      }

      const whatsappUrl = shopPhone
        ? `https://wa.me/${shopPhone}?text=${encodeURIComponent(whatsappMessage)}`
        : '';
      this.logger.log(`📱 WhatsApp URL para ${shop.name}: phone=${shopPhone}, msg=${whatsappMessage.length} chars`);

      shopWhatsappInfos.push({
        shopId: shop.id,
        shopName: shop.name,
        shopPhone: shop.phone || 'No disponible',
        whatsappUrl,
        orderId: savedOrder.id,
        orderTotal: Number(shopTotal),
        itemCount: items.length,
      });

      this.logger.log(
        `Orden creada para tienda ${shop.name}: ${savedOrder.id}`,
      );
    }

    // Notificar al dueno de cada tienda via push + email
    for (const info of shopWhatsappInfos) {
      try {
        const shop = await this.shopRepository.findOne({
          where: { id: info.shopId },
          relations: ['owner'],
        });
        if (shop?.owner) {
          // Push notification
          if (shop.owner.pushToken) {
            await this.pushNotificationService.sendPushNotification(
              shop.owner.pushToken,
              'Nuevo pedido recibido',
              `Pedido de ${user.name} por $${info.orderTotal.toLocaleString('es-AR')}`,
              { type: 'new_order', orderId: info.orderId },
            );
          }
          // Email backup
          if (shop.owner.email) {
            await this.mailService.sendOrderConfirmationEmail({
              to: shop.owner.email,
              name: shop.owner.name,
              orderId: info.orderId,
              totalAmount: info.orderTotal,
              itemsCount: info.itemCount,
            });
          }
        }
      } catch (notifError) {
        this.logger.warn(`Error notificando al dueno de tienda ${info.shopName}: ${notifError.message}`);
      }
    }

    // Vaciar el carrito después de crear las órdenes
    await this.cartService.clearCart(user);

    return {
      shops: shopWhatsappInfos,
      totalOrders: shopWhatsappInfos.length,
      message: `Se crearon ${shopWhatsappInfos.length} orden(es) exitosamente. Contacta a cada tienda por WhatsApp para coordinar el pago y la entrega.`,
    };
  }

  // ─── ADMIN ORDERS ───────────────────────────────────────────────────

  async getAdminOrders(filters: FilterAdminOrdersDto) {
    const { page = 1, limit = 20, status, fulfillmentStatus, shopId, search } = filters;

    const qb = this.orderRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'items')
      .leftJoinAndSelect('order.user', 'buyer')
      .leftJoinAndSelect('order.shop', 'shop');

    if (status) {
      qb.andWhere('order.status = :status', { status });
    }
    if (fulfillmentStatus) {
      qb.andWhere('order.fulfillmentStatus = :fulfillmentStatus', { fulfillmentStatus });
    }
    if (shopId) {
      qb.andWhere(new Brackets(qb => {
        qb.where('order.shopId = :shopId', { shopId })
          .orWhere('items.shopId = :shopIdStr', { shopIdStr: String(shopId) });
      }));
    }
    if (search) {
      qb.andWhere(
        '(order.id::text ILIKE :search OR buyer.name ILIKE :search OR buyer.email ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const total = await qb.getCount();

    const orders = await qb
      .orderBy('order.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    const data = orders.map((order) => ({
      id: order.id,
      status: order.status,
      fulfillmentStatus: order.fulfillmentStatus,
      deliveryType: order.deliveryType,
      paymentMethod: order.paymentMethod,
      totalAmount: Number(order.totalAmount),
      buyer: order.user
        ? { id: order.user.id, name: order.user.name, email: order.user.email, phone: order.user.phone }
        : null,
      shop: order.shop
        ? { id: order.shop.id, name: order.shop.name }
        : null,
      items: order.items?.map((i) => ({
        id: i.id,
        productName: i.productName,
        quantity: i.quantity,
        price: Number(i.price),
        subtotal: Number(i.subtotal),
        shopName: i.shopName,
      })) || [],
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    }));

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Generar mensaje pre-formateado de WhatsApp con los detalles del pedido
   */
  private generateWhatsappMessage(
    user: User,
    shop: Shop,
    order: Order,
    items: any[],
    dto: CheckoutWhatsappDto,
  ): string {
    const deliveryTypeText =
      dto.deliveryType === DeliveryType.DELIVERY
        ? 'Envio a domicilio'
        : 'Retiro en tienda';

    const paymentMethodText =
      dto.paymentMethod === 'transferencia'
        ? 'Transferencia'
        : 'Efectivo';

    let message = `Hola *${shop.name}*!

`;
    message += `Pedido desde *wallmapu*

`;
    message += `*ORDEN #${order.id.substring(0, 8)}*
`;
    message += `Cliente: ${user.name}
`;
    message += `Email: ${user.email}
`;
    message += `Tel: ${user.phone || 'N/A'}

`;

    message += `*PRODUCTOS*
`;
    items.forEach((item, index) => {
      message += `${index + 1}. ${item.productName}
`;
      message += `   x${item.quantity} - $${Number(item.priceAtAddition).toLocaleString('es-AR', { useGrouping: true })}
`;
    });

    message += `
*TOTAL: $${Number(order.totalAmount).toLocaleString('es-AR')}*

`;

    message += `*Entrega:* ${deliveryTypeText}
`;

    if (dto.deliveryType === DeliveryType.DELIVERY) {
      message += `Direccion: ${dto.deliveryAddress}
`;
      if (dto.deliveryBarrio) {
        message += `Barrio: ${dto.deliveryBarrio}
`;
      }
      message += `${dto.deliveryCity}, ${dto.deliveryProvince}
`;
      if (dto.deliveryPhone) {
        message += `Telefono: ${dto.deliveryPhone}
`;
      }
    } else {
      message += `Retiro en: ${shop.address}
`;
      if (shop.city && shop.province) {
        message += `${shop.city}, ${shop.province}
`;
      }
    }

    message += `
*Pago:* ${paymentMethodText}
`;

    // Mostrar datos bancarios solo si el método es transferencia
    if (dto.paymentMethod === 'transferencia') {
      // Buscar cuenta seleccionada o default
      let bankData: { bankAlias?: string; bankAccount?: string; accountHolder?: string; bankName?: string } | null = null;

      if (shop.bankAccounts && shop.bankAccounts.length > 0) {
        const selected = dto.selectedBankAccountId
          ? shop.bankAccounts.find(b => b.id === dto.selectedBankAccountId)
          : shop.bankAccounts.find(b => b.isDefault) || shop.bankAccounts[0];
        if (selected) bankData = selected;
      } else if (shop.bankAccount) {
        // Legacy fallback
        bankData = { bankAlias: shop.bankAlias, bankAccount: shop.bankAccount, accountHolder: shop.accountHolder, bankName: shop.bankName };
      }

      if (bankData && (bankData.bankAccount || bankData.bankAlias)) {
        message += `
*DATOS BANCARIOS*
`;
        if (bankData.bankAlias) {
          message += `Alias: ${bankData.bankAlias}
`;
        }
        if (bankData.bankAccount) {
          message += `CBU/CVU: ${bankData.bankAccount}
`;
        }
        if (bankData.accountHolder) {
          message += `Titular: ${bankData.accountHolder}
`;
        }
        if (bankData.bankName) {
          message += `Banco: ${bankData.bankName}
`;
        }
      }
    }

    if (dto.notes) {
      message += `
Observaciones: ${dto.notes}
`;
    }

    message += `
Podrias confirmar disponibilidad?
`;
    message += `Gracias!`;

    return message;
  }
}
