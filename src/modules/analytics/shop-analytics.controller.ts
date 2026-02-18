import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { ShopAnalyticsService } from './shop-analytics.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';

@ApiTags('Shop Analytics')
@Controller('analytics/shop')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RETAILER, UserRole.WHOLESALER)
@ApiBearerAuth('JWT-auth')
export class ShopAnalyticsController {
  constructor(private readonly shopAnalyticsService: ShopAnalyticsService) {}

  @Get('dashboard')
  @ApiOperation({
    summary: 'KPIs de mi tienda | My shop KPIs',
    description:
      'Revenue, pedidos pendientes, productos activos, rating, clicks',
  })
  @ApiResponse({ status: 200, description: 'KPIs obtenidos | KPIs retrieved' })
  getDashboard(@CurrentUser() user: User) {
    return this.shopAnalyticsService.getDashboard(user);
  }

  @Get('revenue-trend')
  @ApiOperation({
    summary: 'Tendencia de ingresos | Revenue trend',
  })
  @ApiQuery({ name: 'days', required: false, type: Number, example: 30 })
  @ApiQuery({
    name: 'groupBy',
    required: false,
    enum: ['daily', 'weekly', 'monthly'],
    example: 'daily',
  })
  @ApiResponse({ status: 200, description: 'Tendencia obtenida | Trend retrieved' })
  getRevenueTrend(
    @CurrentUser() user: User,
    @Query('days') days?: string,
    @Query('groupBy') groupBy?: string,
  ) {
    return this.shopAnalyticsService.getRevenueTrend(
      user,
      days ? parseInt(days) : 30,
      groupBy || 'daily',
    );
  }

  @Get('top-products')
  @ApiOperation({
    summary: 'Top productos más vendidos | Top selling products',
  })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiResponse({ status: 200, description: 'Top productos | Top products' })
  getTopProducts(
    @CurrentUser() user: User,
    @Query('limit') limit?: string,
  ) {
    return this.shopAnalyticsService.getTopProducts(
      user,
      limit ? parseInt(limit) : 10,
    );
  }

  // ─── CRM Analytics ─────────────────────────────────────────────────

  @Get('stock-movements')
  @ApiOperation({ summary: 'Historial de movimientos de stock' })
  @ApiQuery({ name: 'type', required: false, type: String })
  @ApiQuery({ name: 'productId', required: false, type: String })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Movimientos de stock' })
  getStockMovements(
    @CurrentUser() user: User,
    @Query('type') type?: string,
    @Query('productId') productId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.shopAnalyticsService.getStockMovements(user, {
      type,
      productId,
      from,
      to,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
    });
  }

  @Get('purchase-vs-sales')
  @ApiOperation({ summary: 'Compras vs ventas mensuales' })
  @ApiQuery({ name: 'months', required: false, type: Number, example: 6 })
  @ApiResponse({ status: 200, description: 'Datos de compras vs ventas' })
  getPurchaseVsSales(
    @CurrentUser() user: User,
    @Query('months') months?: string,
  ) {
    return this.shopAnalyticsService.getPurchaseVsSales(
      user,
      months ? parseInt(months) : 6,
    );
  }

  @Get('accounts-summary')
  @ApiOperation({ summary: 'Resumen de cuentas corrientes (ventas vs compras)' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'Fecha desde (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'Fecha hasta (ISO 8601)' })
  @ApiResponse({ status: 200, description: 'Resumen de cuentas' })
  getAccountsSummary(
    @CurrentUser() user: User,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.shopAnalyticsService.getAccountsSummary(user, from, to);
  }

  @Get('low-stock')
  @ApiOperation({ summary: 'Productos con stock bajo' })
  @ApiQuery({ name: 'threshold', required: false, type: Number, example: 5 })
  @ApiResponse({ status: 200, description: 'Productos con stock bajo' })
  getLowStockProducts(
    @CurrentUser() user: User,
    @Query('threshold') threshold?: string,
  ) {
    return this.shopAnalyticsService.getLowStockProducts(
      user,
      threshold ? parseInt(threshold) : 5,
    );
  }
}
