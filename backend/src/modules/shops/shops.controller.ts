import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { ShopsService } from './shops.service';
import { CreateShopDto } from './dtos/create-shop.dto';
import { UpdateShopDto } from './dtos/update-shop.dto';
import { UpdatePromotionalBannerDto } from './dtos/update-promotional-banner.dto';
import { FilterShopsDto } from './dtos/filter-shops.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { JwtAuthOptionalGuard } from '../../common/guards/jwt-auth-optional.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';

@ApiTags('Shops')
@Controller('shops')
export class ShopsController {
  constructor(private readonly shopsService: ShopsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Registrar un nuevo local | Register a new shop',
    description: 'Registra un nuevo local. Las coordenadas (latitude, longitude) deben ser enviadas desde el frontend.\n\nRegisters a new shop. Coordinates (latitude, longitude) must be sent from the frontend.',
  })
  @ApiResponse({
    status: 201,
    description: 'Local registrado exitosamente | Shop registered successfully',
  })
  async create(
    @Body() createShopDto: CreateShopDto,
    @CurrentUser() user: User,
  ) {
    return this.shopsService.create(createShopDto, user);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener mi local (usuario autenticado) | Get my shop (authenticated user)',
    description: 'Retorna el local del usuario autenticado. Útil para que el dueño gestione su propio local.\n\nReturns the authenticated user\'s shop. Useful for the owner to manage their own shop.'
  })
  @ApiResponse({
    status: 200,
    description: 'Local del usuario autenticado | Authenticated user\'s shop',
  })
  @ApiResponse({
    status: 404,
    description: 'El usuario no tiene un local registrado | The user does not have a registered shop',
  })
  findMyShop(@CurrentUser() user: User) {
    return this.shopsService.findMyShop(user);
  }

  @Get()
  @UseGuards(JwtAuthOptionalGuard)
  @ApiOperation({
    summary: 'Listar locales en el mapa con filtros y paginación | List shops on the map with filters and pagination',
    description: `
      Retorna la lista de shops para mostrar en el mapa con soporte de paginación.

      **Paginación:**
      - page: Número de página (default: 1)
      - limit: Resultados por página (default: 10, max: 100)

      **Filtrado automático por rol:**
      - CLIENTE → ve MINORISTAS
      - MINORISTA → ve MAYORISTAS
      - MAYORISTA / ADMIN → ve todos
      - Invitado → ve locales activos

      **Filtro "abiertos ahora"**
      **Filtro por producto**
      **Filtro por ubicación**

      Returns the list of shops to display on the map with pagination support.

      **Pagination:**
      - page: Page number (default: 1)
      - limit: Results per page (default: 10, max: 100)

      **Automatic filtering by role:**
      - CLIENT → sees RETAILERS
      - RETAILER → sees WHOLESALERS
      - WHOLESALER / ADMIN → sees all
      - Guest → sees active shops

      **"Open now" filter**
      **Filter by product**
      **Filter by location**
    `,
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'type', required: false, enum: ['retailer', 'wholesaler'] })
  @ApiQuery({ name: 'latitude', required: false, type: Number })
  @ApiQuery({ name: 'longitude', required: false, type: Number })
  @ApiQuery({ name: 'radius', required: false, type: Number })
  @ApiQuery({ name: 'openNow', required: false, type: Boolean })
  @ApiQuery({ name: 'product', required: false, type: String })
  findAll(
    @Query() filters: FilterShopsDto,
    @CurrentUser() user: User | null,
  ) {
    return this.shopsService.findAll(filters, user);
  }

  @Get('admin/all')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Listar todas las tiendas sin filtro de suscripción (admin)' })
  findAllAdmin(
    @Query('search') search?: string,
    @Query('type') type?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.shopsService.findAllAdmin({ search, type, page: Number(page) || 1, limit: Number(limit) || 20 });
  }

  @Patch(':id/free-access')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Activar/desactivar acceso gratuito de una tienda (admin)' })
  async toggleFreeAccess(
    @Param('id') id: string,
    @Body() body: { isFreeAccess: boolean },
  ) {
    return this.shopsService.toggleFreeAccess(id, body.isFreeAccess);
  }

  @Get(':id')
  @UseGuards(JwtAuthOptionalGuard)
  @ApiOperation({
    summary: 'Obtener detalle de un local con sus productos paginados | Get shop details with paginated products',
    description: `
      Retorna el detalle del local incluyendo sus productos con paginación.

      **Paginación de productos:**
      - page: Número de página (default: 1)
      - limit: Productos por página (default: 10, max: 100)

      Returns the shop details including its products with pagination.

      **Product pagination:**
      - page: Page number (default: 1)
      - limit: Products per page (default: 10, max: 100)
    `,
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Número de página para productos | Page number for products' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Cantidad de productos por página | Number of products per page' })
  @ApiResponse({
    status: 200,
    description: 'Detalle del local con información completa y productos paginados | Shop details with full information and paginated products',
  })
  @ApiResponse({ status: 404, description: 'Local no encontrado | Shop not found' })
  findOne(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: User | null,
  ) {
    return this.shopsService.findOne(id, page, limit, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Actualizar un local (solo dueño) | Update a shop (owner only)',
    description: 'Actualiza un local existente. Las coordenadas (latitude, longitude) deben ser enviadas desde el frontend si cambian.\n\nUpdates an existing shop. Coordinates (latitude, longitude) must be sent from the frontend if they change.',
  })
  @ApiResponse({
    status: 200,
    description: 'Local actualizado exitosamente | Shop updated successfully',
  })
  update(
    @Param('id') id: string,
    @Body() updateShopDto: UpdateShopDto,
    @CurrentUser() user: User,
  ) {
    return this.shopsService.update(id, updateShopDto, user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Eliminar un local (solo dueño) | Delete a shop (owner only)' })
  @ApiResponse({
    status: 200,
    description: 'Local eliminado exitosamente | Shop deleted successfully',
  })
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.shopsService.remove(id, user);
  }

  @Patch(':id/promotional-banner')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Actualizar banner promocional (solo plan wholesaler) | Update promotional banner (wholesaler plan only)',
    description: 'Actualiza o crea el banner promocional de la tienda. Solo disponible para tiendas con plan wholesaler.\n\nUpdates or creates the shop\'s promotional banner. Only available for shops with a wholesaler plan.',
  })
  @ApiBody({ type: UpdatePromotionalBannerDto })
  @ApiResponse({
    status: 200,
    description: 'Banner promocional actualizado exitosamente | Promotional banner updated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Solo tiendas con plan wholesaler pueden tener banners promocionales | Only shops with a wholesaler plan can have promotional banners',
  })
  async updatePromotionalBanner(
    @Param('id') id: string,
    @Body() updatePromotionalBannerDto: UpdatePromotionalBannerDto,
    @CurrentUser() user: User,
  ) {
    return this.shopsService.updatePromotionalBanner(id, updatePromotionalBannerDto, user);
  }

  @Post(':id/increment-click')
  @ApiOperation({
    summary: 'Incrementar contador de clicks de un local | Increment shop click counter',
    description: 'Registra un click cuando un usuario visita el perfil de un local. Este endpoint es público y no requiere autenticación.\n\nRegisters a click when a user visits a shop\'s profile. This endpoint is public and does not require authentication.',
  })
  @ApiResponse({
    status: 200,
    description: 'Click registrado exitosamente | Click registered successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Click registrado exitosamente' },
        clickCount: { type: 'number', example: 42 },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Local no encontrado | Shop not found',
  })
  async incrementClick(@Param('id') id: string) {
    return this.shopsService.incrementClickCount(id);
  }

}
