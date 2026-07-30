import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PurchaseOrdersService } from './purchase-orders.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { CreatePurchaseOrderDto } from './dtos/create-purchase-order.dto';
import { UpdatePurchaseOrderDto } from './dtos/update-purchase-order.dto';
import { ReceivePurchaseOrderDto } from './dtos/receive-purchase-order.dto';
import { FilterPurchaseOrdersDto } from './dtos/filter-purchase-orders.dto';

@ApiTags('Purchase Orders')
@Controller('purchase-orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RETAILER, UserRole.WHOLESALER)
@ApiBearerAuth('JWT-auth')
export class PurchaseOrdersController {
  constructor(private readonly purchaseOrdersService: PurchaseOrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar órdenes de compra' })
  @ApiResponse({ status: 200, description: 'Lista de órdenes de compra' })
  findAll(@CurrentUser() user: User, @Query() filters: FilterPurchaseOrdersDto) {
    return this.purchaseOrdersService.findAll(user, filters);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de orden de compra' })
  @ApiResponse({ status: 200, description: 'Orden de compra' })
  findOne(@CurrentUser() user: User, @Param('id') id: string) {
    return this.purchaseOrdersService.findOne(user, id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear orden de compra (borrador)' })
  @ApiResponse({ status: 201, description: 'Orden de compra creada' })
  create(@CurrentUser() user: User, @Body() dto: CreatePurchaseOrderDto) {
    return this.purchaseOrdersService.create(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar orden de compra (solo borrador)' })
  @ApiResponse({ status: 200, description: 'Orden de compra actualizada' })
  update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseOrderDto,
  ) {
    return this.purchaseOrdersService.update(user, id, dto);
  }

  @Patch(':id/send')
  @ApiOperation({ summary: 'Marcar orden como enviada' })
  @ApiResponse({ status: 200, description: 'Orden enviada' })
  send(@CurrentUser() user: User, @Param('id') id: string) {
    return this.purchaseOrdersService.send(user, id);
  }

  @Patch(':id/receive')
  @ApiOperation({ summary: 'Registrar recepción de mercadería' })
  @ApiResponse({ status: 200, description: 'Recepción registrada' })
  receive(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: ReceivePurchaseOrderDto,
  ) {
    return this.purchaseOrdersService.receive(user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancelar orden de compra' })
  @ApiResponse({ status: 200, description: 'Orden cancelada' })
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.purchaseOrdersService.cancel(user, id);
  }
}
