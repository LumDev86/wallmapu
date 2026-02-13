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
import { CreateSubscriptionDto, FilterSubscriptionsDto } from '../dtos';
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
  @ApiOperation({ summary: 'Obtener planes de suscripción disponibles' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lista de planes disponibles con precios y características',
  })
  getPlans() {
    return this.service.getAvailablePlans();
  }

  // -------------------------------------------------------------
  // 🔵 CREAR SUSCRIPCIÓN
  // -------------------------------------------------------------
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Post()
  @Roles(UserRole.RETAILER, UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Crear suscripción mensual' })
  @ApiBody({
    description: 'Datos necesarios para crear una suscripción',
    schema: {
      example: {
        plan: "retailer",
        autoRenew: true
      }
    }
  })
  @ApiResponse({
  status: HttpStatus.CREATED,
  description: 'Suscripción creada y preference generada',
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
  @ApiOperation({ summary: 'Obtener estadísticas de suscripciones (solo admin)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Estadísticas de suscripciones',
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
  @ApiOperation({ summary: 'Listar todas las suscripciones con filtros (solo admin)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lista paginada de suscripciones',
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
  @ApiOperation({ summary: 'Ver mi historial completo de suscripciones' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Número de página (default: 1)'
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Resultados por página (default: 10, max: 100)'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Historial de suscripciones del usuario',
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
  @ApiOperation({ summary: 'Obtener mi suscripción actual' })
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
    summary: 'Cancelar mi suscripción actual',
    description: 'Cancela la suscripción activa del usuario y desactiva sus shops'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Suscripción cancelada exitosamente',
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
    description: 'No hay suscripción activa para cancelar'
  })
  async cancelMySubscription(@CurrentUser() user: User) {
    return this.service.cancelMySubscription(user.id);
  }

  // -------------------------------------------------------------
  // 🔵 ACTIVAR SUSCRIPCIÓN MANUALMENTE (ADMIN)
  // -------------------------------------------------------------
  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Activar suscripción manualmente (solo admin)',
    description: 'Permite al admin activar una suscripción sin pasar por el proceso de pago. Útil para testing o casos especiales. Opcionalmente puede cambiar el plan.'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Suscripción activada exitosamente',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Suscripción no encontrada'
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
    summary: 'Generar códigos para tiendas existentes (solo admin)',
    description: 'Genera códigos únicos para todas las tiendas con suscripción activa que no tienen código asignado.'
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Códigos generados exitosamente',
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
}
