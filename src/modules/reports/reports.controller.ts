import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Response } from 'express';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth('JWT-auth')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('users')
  @ApiOperation({
    summary: 'Generar reporte PDF de usuarios (Solo Admin) | Generate users PDF report (Admin only)',
    description: 'Genera un reporte en PDF con la lista de usuarios y sus datos\n\nGenerates a PDF report with the list of users and their data',
  })
  @ApiQuery({
    name: 'role',
    required: false,
    enum: UserRole,
    description: 'Filtrar por rol de usuario | Filter by user role',
  })
  @ApiQuery({
    name: 'province',
    required: false,
    description: 'Filtrar por provincia | Filter by province',
  })
  @ApiResponse({
    status: 200,
    description: 'Reporte PDF generado exitosamente | PDF report generated successfully',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async getUsersReport(
    @Res() res: Response,
    @Query('role') role?: UserRole,
    @Query('province') province?: string,
  ) {
    return this.reportsService.generateUsersReport(res, { role, province });
  }

  @Get('subscriptions')
  @ApiOperation({
    summary: 'Generar reporte PDF de suscripciones (Solo Admin) | Generate subscriptions PDF report (Admin only)',
    description: 'Genera un reporte en PDF con la lista de suscripciones\n\nGenerates a PDF report with the list of subscriptions',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filtrar por estado de suscripción | Filter by subscription status',
  })
  @ApiQuery({
    name: 'plan',
    required: false,
    description: 'Filtrar por tipo de plan | Filter by plan type',
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Fecha de inicio (YYYY-MM-DD) | Start date (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'Fecha de fin (YYYY-MM-DD) | End date (YYYY-MM-DD)',
  })
  @ApiResponse({
    status: 200,
    description: 'Reporte PDF generado exitosamente | PDF report generated successfully',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async getSubscriptionsReport(
    @Res() res: Response,
    @Query('status') status?: string,
    @Query('plan') plan?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.generateSubscriptionsReport(res, {
      status,
      plan,
      startDate,
      endDate,
    });
  }

  @Get('tickets')
  @ApiOperation({
    summary: 'Generar reporte PDF de tickets (Solo Admin) | Generate tickets PDF report (Admin only)',
    description: 'Genera un reporte en PDF con la lista de tickets de soporte\n\nGenerates a PDF report with the list of support tickets',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Filtrar por estado del ticket | Filter by ticket status',
  })
  @ApiQuery({
    name: 'priority',
    required: false,
    description: 'Filtrar por prioridad | Filter by priority',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Filtrar por categoría | Filter by category',
  })
  @ApiResponse({
    status: 200,
    description: 'Reporte PDF generado exitosamente | PDF report generated successfully',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async getTicketsReport(
    @Res() res: Response,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('category') category?: string,
  ) {
    return this.reportsService.generateTicketsReport(res, { status, priority, category });
  }

  @Get('analytics')
  @ApiOperation({
    summary: 'Generar reporte PDF de analíticas (Solo Admin) | Generate analytics PDF report (Admin only)',
    description: 'Genera un reporte en PDF con las métricas del dashboard\n\nGenerates a PDF report with the dashboard metrics',
  })
  @ApiResponse({
    status: 200,
    description: 'Reporte PDF generado exitosamente | PDF report generated successfully',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async getAnalyticsReport(@Res() res: Response) {
    return this.reportsService.generateAnalyticsReport(res);
  }
}
