import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  UseGuards,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
  Headers,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiExcludeEndpoint,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { MercadoPagoWebhookDto } from '../subscriptions/dtos/webhook.dto';
import { CheckoutWhatsappDto, WhatsappCheckoutResponse } from './dtos/checkout-whatsapp.dto';
import { FilterShopOrdersDto } from './dtos/filter-shop-orders.dto';
import { FilterAdminOrdersDto } from './dtos/filter-admin-orders.dto';
import { UpdateFulfillmentDto } from './dtos/update-fulfillment.dto';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  private readonly logger = new Logger(OrdersController.name);

  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Crear checkout desde el carrito | Create checkout from cart',
    description: 'Genera una orden desde el carrito actual y crea el link de pago con MercadoPago\n\nCreates an order from the current cart and generates the MercadoPago payment link',
  })
  @ApiResponse({
    status: 201,
    description: 'Checkout creado exitosamente | Checkout created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Carrito vacío o stock insuficiente | Empty cart or insufficient stock',
  })
  createCheckout(@CurrentUser() user: User) {
    return this.ordersService.createCheckout(user);
  }

  @Post('checkout/whatsapp')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Crear checkout vía WhatsApp | Create checkout via WhatsApp',
    description: 'Genera órdenes desde el carrito agrupadas por tienda y crea enlaces de WhatsApp con mensaje pre-formateado\n\nCreates orders from the cart grouped by store and generates WhatsApp links with a pre-formatted message',
  })
  @ApiResponse({
    status: 201,
    description: 'Checkout por WhatsApp creado exitosamente | WhatsApp checkout created successfully',
    type: WhatsappCheckoutResponse,
  })
  @ApiResponse({
    status: 400,
    description: 'Carrito vacío, stock insuficiente o datos de entrega faltantes | Empty cart, insufficient stock, or missing delivery data',
  })
  createWhatsappCheckout(
    @CurrentUser() user: User,
    @Body() dto: CheckoutWhatsappDto,
  ) {
    return this.ordersService.createWhatsappCheckout(user, dto);
  }

  // ─── ADMIN ORDERS ───────────────────────────────────────────────

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Listar todas las ordenes (admin) | List all orders (admin)',
  })
  @ApiResponse({ status: 200, description: 'Lista paginada de ordenes | Paginated order list' })
  getAdminOrders(@Query() filters: FilterAdminOrdersDto) {
    return this.ordersService.getAdminOrders(filters);
  }

  // ─── SHOP ORDERS (rutas antes de :id para evitar conflicto) ─────

  @Get('shop-orders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Listar pedidos recibidos por mi tienda | List orders received by my shop',
  })
  @ApiResponse({ status: 200, description: 'Lista paginada de pedidos | Paginated order list' })
  getShopOrders(
    @CurrentUser() user: User,
    @Query() filters: FilterShopOrdersDto,
  ) {
    return this.ordersService.getShopOrders(user, filters);
  }

  @Get('shop-orders/:orderId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Detalle de pedido recibido | Shop order detail',
  })
  @ApiResponse({ status: 200, description: 'Detalle del pedido | Order detail' })
  getShopOrderDetail(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
  ) {
    return this.ordersService.getShopOrderDetail(user, orderId);
  }

  @Patch('shop-orders/:orderId/fulfillment')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Actualizar estado de cumplimiento | Update fulfillment status',
  })
  @ApiResponse({ status: 200, description: 'Estado actualizado | Status updated' })
  updateFulfillment(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
    @Body() dto: UpdateFulfillmentDto,
  ) {
    return this.ordersService.updateFulfillmentStatus(user, orderId, dto.fulfillmentStatus);
  }

  // ─── USER ORDERS ──────────────────────────────────────────────────

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener todas las órdenes del usuario | Get all user orders',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de órdenes | List of orders',
  })
  getOrders(@CurrentUser() user: User) {
    return this.ordersService.getOrders(user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener detalle de una orden | Get order details',
  })
  @ApiResponse({
    status: 200,
    description: 'Detalle de la orden | Order details',
  })
  @ApiResponse({
    status: 404,
    description: 'Orden no encontrada | Order not found',
  })
  getOrder(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.getOrder(user, id);
  }

  @Post('webhook/mercadopago')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  @ApiOperation({
    summary: 'Webhook de Mercado Pago para órdenes | Mercado Pago webhook for orders',
    description: 'Recibe notificaciones de pagos (NO requiere auth)\n\nReceives payment notifications (does NOT require auth)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Webhook procesado correctamente | Webhook processed successfully',
  })
  async handleMercadoPagoWebhook(
    @Body() dto: MercadoPagoWebhookDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    this.logger.log('═══════════════════════════════════════════════════════');
    this.logger.log('🔔 WEBHOOK DE MERCADO PAGO PARA ÓRDENES');
    this.logger.log(`📌 Request ID: ${requestId}`);
    this.logger.debug(`Payload recibido: ${JSON.stringify(dto)}`);
    this.logger.log('═══════════════════════════════════════════════════════');

    // Validación mínima
    if (!dto.data?.id) {
      this.logger.error('❌ Webhook inválido: falta data.id');
      throw new BadRequestException('Webhook de Mercado Pago inválido (falta data.id)');
    }

    try {
      const result = await this.ordersService.processPaymentWebhook(dto.data.id);
      this.logger.log(`✅ Webhook procesado: ${JSON.stringify(result)}`);
      return result;
    } catch (error) {
      this.logger.error('❌ Error procesando webhook');
      this.logger.error(error.message);

      // IMPORTANTE → Mercado Pago espera SIEMPRE 200
      return {
        message: 'Webhook recibido pero falló el procesamiento interno',
        error: error.message,
      };
    }
  }
}
