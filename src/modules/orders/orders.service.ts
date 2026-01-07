import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order, OrderStatus, DeliveryType } from './entities/order.entity';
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
import { Shop } from '../shops/entities/shop.entity';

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
      const shopPhone = shop.phone
        ? shop.phone.replace(/\D/g, '') // Eliminar caracteres no numéricos
        : null;

      if (!shopPhone) {
        this.logger.warn(
          `Tienda ${shop.name} no tiene teléfono configurado`,
        );
      }

      const whatsappUrl = shopPhone
        ? `https://wa.me/${shopPhone}?text=${encodeURIComponent(whatsappMessage)}`
        : '';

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

    // Vaciar el carrito después de crear las órdenes
    await this.cartService.clearCart(user);

    return {
      shops: shopWhatsappInfos,
      totalOrders: shopWhatsappInfos.length,
      message: `Se crearon ${shopWhatsappInfos.length} orden(es) exitosamente. Contacta a cada tienda por WhatsApp para coordinar el pago y la entrega.`,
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
        ? '🚚 Envío a domicilio'
        : '🏪 Retiro en tienda';

    const paymentMethodText =
      dto.paymentMethod === 'transferencia'
        ? '💳 Transferencia bancaria'
        : '💵 Efectivo';

    let message = `Hola *${shop.name}*! 👋\n\n`;
    message += `Me gustaría realizar un pedido a través de *Wallmapu*:\n\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `*📋 DATOS DEL PEDIDO*\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    message += `*Orden ID:* #${order.id.substring(0, 8)}\n`;
    message += `*Cliente:* ${user.name}\n`;
    message += `*Email:* ${user.email}\n`;
    message += `*Teléfono:* ${user.phone || 'No especificado'}\n\n`;

    message += `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `*🛒 PRODUCTOS*\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;

    items.forEach((item, index) => {
      message += `*${index + 1}.* ${item.productName}\n`;
      message += `   • Cantidad: ${item.quantity}\n`;
      message += `   • Precio unitario: $${item.priceAtAddition.toLocaleString('es-AR')}\n`;
      message += `   • Subtotal: $${item.subtotal.toLocaleString('es-AR')}\n\n`;
    });

    message += `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `*💰 TOTAL: $${Number(order.totalAmount).toLocaleString('es-AR', { minimumFractionDigits: 2 })}*\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;

    message += `*📦 TIPO DE ENTREGA:* ${deliveryTypeText}\n`;

    if (dto.deliveryType === DeliveryType.DELIVERY) {
      message += `\n*📍 Dirección de entrega:*\n`;
      message += `${dto.deliveryAddress}\n`;
      if (dto.deliveryBarrio) {
        message += `Barrio: ${dto.deliveryBarrio}\n`;
      }
      message += `${dto.deliveryCity}, ${dto.deliveryProvince}\n`;
    } else {
      // Mostrar dirección de la tienda para retiro
      message += `\n*📍 Dirección de retiro:*\n`;
      message += `${shop.address}\n`;
      if (shop.city && shop.province) {
        message += `${shop.city}, ${shop.province}\n`;
      }
    }

    message += `\n*💳 MÉTODO DE PAGO:* ${paymentMethodText}\n`;

    // Mostrar datos bancarios solo si el método es transferencia
    if (dto.paymentMethod === 'transferencia' && shop.bankAccount) {
      message += `\n━━━━━━━━━━━━━━━━━━━━\n`;
      message += `*🏦 DATOS PARA TRANSFERENCIA*\n`;
      message += `━━━━━━━━━━━━━━━━━━━━\n\n`;

      if (shop.bankAlias) {
        message += `*Alias:* ${shop.bankAlias}\n`;
      }
      if (shop.bankAccount) {
        message += `*CBU/CVU:* ${shop.bankAccount}\n`;
      }
      if (shop.accountHolder) {
        message += `*Titular:* ${shop.accountHolder}\n`;
      }
      if (shop.bankName) {
        message += `*Banco:* ${shop.bankName}\n`;
      }
    }

    if (dto.notes) {
      message += `\n*📝 Observaciones:*\n${dto.notes}\n`;
    }

    message += `\n━━━━━━━━━━━━━━━━━━━━\n`;
    message += `¿Podrías confirmar la disponibilidad del pedido?\n\n`;
    message += `_Pedido generado desde Wallmapu 🐾_`;

    return message;
  }
}
