import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@ApiTags('Analytics')
@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('JWT-auth')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Obtener métricas del dashboard CRM | Get CRM dashboard metrics',
    description: 'Retorna métricas generales: usuarios totales, por tipo, suscripciones, nuevos del día, etc.\n\nReturns general metrics: total users, by type, subscriptions, new today, etc.',
  })
  @ApiResponse({
    status: 200,
    description: 'Métricas obtenidas exitosamente | Metrics retrieved successfully',
  })
  getDashboardMetrics() {
    return this.analyticsService.getDashboardMetrics();
  }

  @Get('users/stats')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Estadísticas detalladas de usuarios | Detailed user statistics',
    description: 'Obtiene usuarios por rol y usuarios con suscripción\n\nGets users by role and users with subscription',
  })
  @ApiResponse({
    status: 200,
    description: 'Estadísticas obtenidas exitosamente | Statistics retrieved successfully',
  })
  getUserStats() {
    return this.analyticsService.getUserStats();
  }

  @Get('users/registration-trend')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Tendencia de registro de usuarios | User registration trend',
    description: 'Obtiene la cantidad de usuarios registrados por día en el período especificado\n\nGets the number of registered users per day in the specified period',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    type: Number,
    description: 'Número de días hacia atrás (default: 30) | Number of days back (default: 30)',
    example: 30,
  })
  @ApiResponse({
    status: 200,
    description: 'Tendencia obtenida exitosamente | Trend retrieved successfully',
  })
  getUserRegistrationTrend(@Query('days') days?: string) {
    const numDays = days ? parseInt(days) : 30;
    return this.analyticsService.getUserRegistrationTrend(numDays);
  }

  @Get('subscriptions/trend')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Tendencia de suscripciones | Subscription trend',
    description: 'Obtiene la cantidad de suscripciones por día y estado en el período especificado\n\nGets the number of subscriptions per day and status in the specified period',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    type: Number,
    description: 'Número de días hacia atrás (default: 30) | Number of days back (default: 30)',
    example: 30,
  })
  @ApiResponse({
    status: 200,
    description: 'Tendencia obtenida exitosamente | Trend retrieved successfully',
  })
  getSubscriptionTrend(@Query('days') days?: string) {
    const numDays = days ? parseInt(days) : 30;
    return this.analyticsService.getSubscriptionTrend(numDays);
  }

  @Get('users/by-province')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Usuarios por provincia | Users by province',
    description: 'Obtiene la distribución de usuarios por provincia\n\nGets the distribution of users by province',
  })
  @ApiResponse({
    status: 200,
    description: 'Distribución obtenida exitosamente | Distribution retrieved successfully',
  })
  getUsersByProvince() {
    return this.analyticsService.getUsersByProvince();
  }

  @Get('shops/ranking-by-clicks')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Ranking de tiendas por clicks | Shop ranking by clicks',
    description: 'Obtiene el ranking de minoristas y mayoristas ordenados por cantidad de clicks recibidos\n\nGets the ranking of retailers and wholesalers sorted by number of clicks received',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Número máximo de resultados (default: 10) | Maximum number of results (default: 10)',
    example: 10,
  })
  @ApiResponse({
    status: 200,
    description: 'Ranking obtenido exitosamente | Ranking retrieved successfully',
  })
  getShopsRankingByClicks(@Query('limit') limit?: string) {
    const numLimit = limit ? parseInt(limit) : 10;
    return this.analyticsService.getShopsRankingByClicks(numLimit);
  }
}
