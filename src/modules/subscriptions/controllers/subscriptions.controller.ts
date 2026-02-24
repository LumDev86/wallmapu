import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Param,
  Body,
  UseGuards,
  HttpStatus,
  Query,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiResponse,
  ApiBody,
  ApiQuery,
} from '@nestjs/swagger';

import { SubscriptionsService } from '../services/subscriptions.service';
import { CreateSubscriptionDto, FilterSubscriptionsDto, CreatePlanDto, UpdatePlanDto } from '../dtos';
import { ActivateSubscriptionDto } from '../dtos/activate-subscription.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { User, UserRole } from '../../users/entities/user.entity';

import { Roles } from '../../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';

@ApiTags('Subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly service: SubscriptionsService) {}

  // -------------------------------------------------------------
  // 🔵 OBTENER PLANES DISPONIBLES (PÚBLICO)
  // -------------------------------------------------------------
  @Get('plans')
  @ApiOperation({ summary: 'Obtener planes de suscripción disponibles | Get available subscription plans' })
  @ApiQuery({ name: 'targetRole', required: false, enum: ['retailer', 'wholesaler'], description: 'Filtrar planes por rol objetivo' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lista de planes disponibles con precios y características | List of available plans with prices and features',
  })
  async getPlans(@Query('targetRole') targetRole?: string) {
    return this.service.getAvailablePlans(targetRole);
  }

  // -------------------------------------------------------------
  // 🔵 CREAR SUSCRIPCIÓN
  // -------------------------------------------------------------
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Post()
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Crear suscripción mensual | Create monthly subscription' })
  @ApiBody({
    description: 'Datos necesarios para crear una suscripción | Data required to create a subscription',
    schema: {
      example: {
        plan: "retailer",
        autoRenew: true
      }
    }
  })
  @ApiResponse({
  status: HttpStatus.CREATED,
  description: 'Suscripción creada y preference generada | Subscription created and preference generated',
  schema: {
    example: {
      subscriptionId: "uuid-123",
      preferenceId: "pref-xyz-123",
      init_point: "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=123"
    }
  }
  })
  async create(@Body() dto: CreateSubscriptionDto, @CurrentUser() user: User) {
    return this.service.create(dto, user);
  }

  // -------------------------------------------------------------
  // 🔵 ESTADÍSTICAS DE SUSCRIPCIONES (ADMIN)
  // -------------------------------------------------------------
  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Obtener estadísticas de suscripciones (solo admin) | Get subscription statistics (admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Estadísticas de suscripciones | Subscription statistics',
    schema: {
      example: {
        total: 150,
        byStatus: {
          active: 85,
          pending: 10,
          cancelled: 45,
          expired: 10
        },
        byPlan: {
          retailer: 50,
          wholesaler: 35
        },
        revenue: {
          monthlyProjected: 1600000,
          currency: 'ARS'
        },
        renewalRate: '75.50%',
        activeWithAutoRenew: 64
      }
    }
  })
  async getStats() {
    return this.service.getSubscriptionStats();
  }

  // -------------------------------------------------------------
  // 🔵 LISTAR TODAS LAS SUSCRIPCIONES (ADMIN)
  // -------------------------------------------------------------
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Listar todas las suscripciones con filtros (solo admin) | List all subscriptions with filters (admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lista paginada de suscripciones | Paginated list of subscriptions',
    schema: {
      example: {
        data: [
          {
            id: 'uuid-123',
            plan: 'retailer',
            status: 'active',
            amount: 18000,
            userId: 'uuid-456',
            user: {
              id: 'uuid-456',
              email: 'user@example.com',
              name: 'John Doe'
            },
            createdAt: '2024-01-01T00:00:00.000Z'
          }
        ],
        meta: {
          total: 50,
          page: 1,
          limit: 10,
          totalPages: 5
        }
      }
    }
  })
  async findAll(@Query() filters: FilterSubscriptionsDto) {
    return this.service.findAll(filters);
  }

  // -------------------------------------------------------------
  // 🔵 VER MI HISTORIAL DE SUSCRIPCIONES
  // -------------------------------------------------------------
  @Get('history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER, UserRole.CLIENT)
  @ApiOperation({ summary: 'Ver mi historial completo de suscripciones | View my full subscription history' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Número de página (default: 1) | Page number (default: 1)'
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Resultados por página (default: 10, max: 100) | Results per page (default: 10, max: 100)'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Historial de suscripciones del usuario | User subscription history',
    schema: {
      example: {
        data: [
          {
            id: 'uuid-123',
            plan: 'retailer',
            status: 'active',
            amount: 18000,
            startDate: '2024-01-01T00:00:00.000Z',
            nextPaymentDate: '2024-02-01T00:00:00.000Z',
            createdAt: '2024-01-01T00:00:00.000Z'
          }
        ],
        meta: {
          total: 3,
          page: 1,
          limit: 10,
          totalPages: 1
        }
      }
    }
  })
  async getMyHistory(
    @CurrentUser() user: User,
    @Query('page') page?: number,
    @Query('limit') limit?: number
  ) {
    return this.service.findUserHistory(user.id, page, limit);
  }

  // -------------------------------------------------------------
  // 🔵 OBTENER MI SUSCRIPCIÓN
  // -------------------------------------------------------------
  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiOperation({ summary: 'Obtener mi suscripción actual | Get my current subscription' })
  async getMySubscription(@CurrentUser() user: User) {
    return this.service.findMySubscription(user.id);
  }

  // -------------------------------------------------------------
  // 🔵 CANCELAR MI SUSCRIPCIÓN
  // -------------------------------------------------------------
  @Delete('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiOperation({
    summary: 'Cancelar mi suscripción actual | Cancel my current subscription',
    description: 'Cancela la suscripción activa del usuario y desactiva sus shops\n\nCancels the user\'s active subscription and deactivates their shops'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Suscripción cancelada exitosamente | Subscription cancelled successfully',
    schema: {
      example: {
        message: 'Suscripción cancelada exitosamente',
        subscription: {
          id: 'uuid-123',
          plan: 'retailer',
          status: 'cancelled',
          amount: 18000,
          autoRenew: false
        }
      }
    }
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No hay suscripción activa para cancelar | No active subscription to cancel'
  })
  async cancelMySubscription(@CurrentUser() user: User) {
    return this.service.cancelMySubscription(user.id);
  }

  // -------------------------------------------------------------
  // 🔵 OBTENER ESTADO DE PAGO DE SUSCRIPCIÓN
  // -------------------------------------------------------------
  @Get(':id/payment-status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiOperation({ summary: 'Obtener estado de pago de suscripción | Get subscription payment status' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Estado de pago de la suscripción' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Suscripción no encontrada' })
  async getPaymentStatus(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.service.getPaymentStatus(id, user.id);
  }

  // -------------------------------------------------------------
  // 🔵 REINTENTAR PAGO DE SUSCRIPCIÓN
  // -------------------------------------------------------------
  @Post(':id/retry-payment')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiOperation({ summary: 'Reintentar pago de suscripción | Retry subscription payment' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Nueva preferencia de pago generada',
    schema: {
      example: {
        subscriptionId: 'uuid-123',
        preferenceId: 'pref-xyz',
        init_point: 'https://www.mercadopago.com.ar/checkout/...'
      }
    }
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Suscripción no encontrada o no se puede reintentar' })
  async retryPayment(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.service.retryPayment(id, user.id);
  }

  // -------------------------------------------------------------
  // 🔵 ACTIVAR SUSCRIPCIÓN MANUALMENTE (ADMIN)
  // -------------------------------------------------------------
  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Activar suscripción manualmente (solo admin) | Manually activate subscription (admin only)',
    description: 'Permite al admin activar una suscripción sin pasar por el proceso de pago. Útil para testing o casos especiales. Opcionalmente puede cambiar el plan.\n\nAllows the admin to activate a subscription without going through the payment process. Useful for testing or special cases. Optionally can change the plan.'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Suscripción activada exitosamente | Subscription activated successfully',
    schema: {
      example: {
        message: 'Suscripción activada exitosamente',
        subscriptionId: 'uuid-123',
        plan: 'wholesaler'
      }
    }
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Suscripción no encontrada | Subscription not found'
  })
  async activateManually(
    @Param('id') id: string,
    @Body() activateDto: ActivateSubscriptionDto,
  ) {
    const subscription = await this.service.activate(id, {
      manual: true,
      plan: activateDto.plan
    });
    return {
      message: 'Suscripción activada exitosamente',
      subscriptionId: id,
      plan: subscription!.plan
    };
  }

  // -------------------------------------------------------------
  // 🔵 CAMBIAR PLAN DE SUSCRIPCIÓN (ADMIN)
  // -------------------------------------------------------------
  @Patch(':id/change-plan')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cambiar plan de suscripción (solo admin)',
    description: 'Permite al admin cambiar el plan de una suscripción existente.'
  })
  @ApiBody({
    schema: {
      example: { plan: 'advanced' }
    }
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Plan actualizado exitosamente' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Suscripción no encontrada' })
  async changePlan(
    @Param('id') id: string,
    @Body() body: ActivateSubscriptionDto,
  ) {
    return this.service.changePlan(id, body.plan!);
  }

  // -------------------------------------------------------------
  // 🔵 CANCELAR SUSCRIPCIÓN DESDE ADMIN
  // -------------------------------------------------------------
  @Patch(':id/admin-cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cancelar suscripción (solo admin)',
    description: 'Cancela la suscripción y suspende las tiendas del usuario (excepto las de acceso gratuito).'
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Suscripción cancelada exitosamente' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Suscripción no encontrada' })
  async adminCancel(@Param('id') id: string) {
    return this.service.adminCancel(id);
  }

  // -------------------------------------------------------------
  // 🔵 REACTIVAR SUSCRIPCIÓN (ADMIN)
  // -------------------------------------------------------------
  @Patch(':id/reactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Reactivar suscripción (solo admin)',
    description: 'Reactiva una suscripción cancelada o expirada. Opcionalmente puede cambiar el plan.'
  })
  @ApiBody({
    schema: {
      example: { plan: 'basic' }
    }
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Suscripción reactivada exitosamente' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Suscripción no encontrada' })
  async reactivate(
    @Param('id') id: string,
    @Body() body: ActivateSubscriptionDto,
  ) {
    return this.service.reactivate(id, body.plan);
  }

  // -------------------------------------------------------------
  // 🔵 GENERAR CÓDIGOS PARA TIENDAS EXISTENTES (ADMIN)
  // -------------------------------------------------------------
  @Post('generate-shop-codes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Generar códigos para tiendas existentes (solo admin) | Generate codes for existing shops (admin only)',
    description: 'Genera códigos únicos para todas las tiendas con suscripción activa que no tienen código asignado.\n\nGenerates unique codes for all shops with an active subscription that do not have an assigned code.'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Códigos generados exitosamente | Codes generated successfully',
    schema: {
      example: {
        message: 'Códigos generados exitosamente',
        generated: 5,
        shops: [
          { id: 'uuid-1', name: 'Tienda 1', shopCode: 'AAA001' },
          { id: 'uuid-2', name: 'Tienda 2', shopCode: 'AAA002' }
        ]
      }
    }
  })
  async generateShopCodes() {
    const result = await this.service.generateCodesForExistingShops();
    return result;
  }

  // -------------------------------------------------------------
  // 🔵 CRUD PLANES DE SUSCRIPCIÓN (ADMIN)
  // -------------------------------------------------------------
  @Get('plans/admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Listar todos los planes (admin) | List all plans (admin)' })
  async getAllPlans() {
    return this.service.findAllPlanConfigs();
  }

  @Get('plans/admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Obtener un plan por ID (admin) | Get plan by ID (admin)' })
  async getPlanById(@Param('id') id: string) {
    return this.service.findPlanConfigById(id);
  }

  @Post('plans')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Crear un plan (admin) | Create a plan (admin)' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Plan creado exitosamente' })
  async createPlan(@Body() dto: CreatePlanDto) {
    return this.service.createPlanConfig(dto);
  }

  @Patch('plans/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Actualizar un plan (admin) | Update a plan (admin)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Plan actualizado exitosamente' })
  async updatePlan(@Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.service.updatePlanConfig(id, dto);
  }

  @Delete('plans/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Desactivar un plan (admin) | Deactivate a plan (admin)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Plan desactivado exitosamente' })
  async deletePlan(@Param('id') id: string) {
    return this.service.deletePlanConfig(id);
  }

  @Post('plans/seed')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Seed planes iniciales (admin) | Seed initial plans (admin)' })
  async seedPlans() {
    return this.service.seedPlans();
  }
}
