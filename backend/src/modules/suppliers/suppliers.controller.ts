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
import { SuppliersService } from './suppliers.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { CreateSupplierDto } from './dtos/create-supplier.dto';
import { UpdateSupplierDto } from './dtos/update-supplier.dto';
import { FilterSuppliersDto } from './dtos/filter-suppliers.dto';

@ApiTags('Suppliers')
@Controller('suppliers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RETAILER, UserRole.WHOLESALER)
@ApiBearerAuth('JWT-auth')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar proveedores de mi tienda' })
  @ApiResponse({ status: 200, description: 'Lista de proveedores' })
  findAll(@CurrentUser() user: User, @Query() filters: FilterSuppliersDto) {
    return this.suppliersService.findAll(user, filters);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un proveedor' })
  @ApiResponse({ status: 200, description: 'Proveedor encontrado' })
  findOne(@CurrentUser() user: User, @Param('id') id: string) {
    return this.suppliersService.findOne(user, id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear proveedor' })
  @ApiResponse({ status: 201, description: 'Proveedor creado' })
  create(@CurrentUser() user: User, @Body() dto: CreateSupplierDto) {
    return this.suppliersService.create(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar proveedor' })
  @ApiResponse({ status: 200, description: 'Proveedor actualizado' })
  update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.suppliersService.update(user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Desactivar proveedor (soft delete)' })
  @ApiResponse({ status: 200, description: 'Proveedor desactivado' })
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    return this.suppliersService.remove(user, id);
  }
}
