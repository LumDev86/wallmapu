import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { BannersService } from '../services/banners.service';
import {
  RequestBannerDto,
  ApproveBannerDto,
  RejectBannerDto,
  FilterBannersDto,
  CreateBannerAdminDto,
  UpdateBannerAdminDto,
} from '../dtos';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { User, UserRole } from '../../users/entities/user.entity';

@ApiTags('Banners')
@Controller('banners')
export class BannersController {
  constructor(private readonly bannersService: BannersService) {}

  /**
   * Crear un banner directamente (solo admin)
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Crear un banner directamente (admin)' })
  @ApiResponse({
    status: 201,
    description: 'Banner creado exitosamente',
  })
  async createBanner(
    @Body() createBannerAdminDto: CreateBannerAdminDto,
    @CurrentUser() user: User,
  ) {
    return this.bannersService.createBannerAdmin(createBannerAdminDto, user);
  }

  /**
   * Solicitar un banner publicitario (solo wholesalers con suscripción activa)
   */
  @Post('request')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Solicitar un banner publicitario | Request an advertising banner' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud de banner creada exitosamente | Banner request created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Ya tienes una solicitud pendiente o activa | You already have a pending or active request',
  })
  @ApiResponse({
    status: 403,
    description: 'Necesitas suscripción activa | Active subscription required',
  })
  async requestBanner(
    @Body() requestBannerDto: RequestBannerDto,
    @CurrentUser() user: User,
  ) {
    return this.bannersService.requestBanner(requestBannerDto, user);
  }

  /**
   * Obtener mi solicitud de banner actual
   */
  @Get('my-request')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WHOLESALER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Obtener mi solicitud de banner actual | Get my current banner request' })
  @ApiResponse({ status: 200, description: 'Banner encontrado o null | Banner found or null' })
  async getMyBannerRequest(@CurrentUser() user: User) {
    return this.bannersService.getMyBannerRequest(user);
  }

  /**
   * Obtener banners activos para mostrar en Home (público)
   * Filtra según el rol del visualizador:
   * - client/sin rol → banners de tiendas retailer
   * - retailer → banners de tiendas wholesaler
   * - wholesaler → no muestra banners (retorna vacío)
   */
  @Get('active')
  @ApiOperation({ summary: 'Obtener banners activos | Get active banners' })
  @ApiQuery({
    name: 'viewerRole',
    required: false,
    description: 'Rol del usuario que visualiza (client, retailer, wholesaler) | Role of the viewing user (client, retailer, wholesaler)',
  })
  @ApiQuery({
    name: 'placement',
    required: false,
    description: 'Ubicación donde se muestran (home, map) | Placement filter (home, map)',
  })
  @ApiQuery({
    name: 'province',
    required: false,
    description: 'Filtrar banners por provincia de la tienda | Filter banners by shop province',
  })
  @ApiQuery({
    name: 'city',
    required: false,
    description: 'Filtrar banners por ciudad de la tienda | Filter banners by shop city',
  })
  @ApiResponse({ status: 200, description: 'Lista de banners activos | List of active banners' })
  async getActiveBanners(
    @Query('viewerRole') viewerRole?: string,
    @Query('placement') placement?: string,
    @Query('province') province?: string,
    @Query('city') city?: string,
  ) {
    return this.bannersService.getActiveBanners(viewerRole, placement, province, city);
  }

  /**
   * Obtener estadísticas de banners (solo admin)
   */
  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Obtener estadísticas de banners | Get banner statistics' })
  @ApiResponse({ status: 200, description: 'Estadísticas de banners | Banner statistics' })
  async getStats() {
    return this.bannersService.getStats();
  }

  /**
   * Listar todos los banners con filtros (solo admin)
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Listar todos los banners con filtros | List all banners with filters' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Lista de banners paginada | Paginated banner list' })
  async findAll(@Query() filters: FilterBannersDto) {
    return this.bannersService.findAll(filters);
  }

  /**
   * Obtener detalle de un banner (solo admin)
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Obtener detalle de un banner | Get banner details' })
  @ApiResponse({ status: 200, description: 'Detalle del banner | Banner details' })
  @ApiResponse({ status: 404, description: 'Banner no encontrado | Banner not found' })
  async findOne(@Param('id') id: string) {
    return this.bannersService.findOne(id);
  }

  /**
   * Actualizar un banner (solo admin)
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Actualizar un banner (admin)' })
  @ApiResponse({ status: 200, description: 'Banner actualizado exitosamente' })
  @ApiResponse({ status: 404, description: 'Banner no encontrado' })
  async updateBanner(
    @Param('id') id: string,
    @Body() updateBannerAdminDto: UpdateBannerAdminDto,
  ) {
    return this.bannersService.updateBannerAdmin(id, updateBannerAdminDto);
  }

  /**
   * Aprobar un banner (solo admin)
   */
  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Aprobar un banner | Approve a banner' })
  @ApiResponse({ status: 200, description: 'Banner aprobado exitosamente | Banner approved successfully' })
  @ApiResponse({ status: 400, description: 'El banner no está pendiente | Banner is not pending' })
  @ApiResponse({ status: 404, description: 'Banner no encontrado | Banner not found' })
  async approveBanner(
    @Param('id') id: string,
    @Body() approveBannerDto: ApproveBannerDto,
  ) {
    return this.bannersService.approveBanner(id, approveBannerDto);
  }

  /**
   * Rechazar un banner (solo admin)
   */
  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Rechazar un banner | Reject a banner' })
  @ApiResponse({ status: 200, description: 'Banner rechazado | Banner rejected' })
  @ApiResponse({ status: 400, description: 'El banner no está pendiente | Banner is not pending' })
  @ApiResponse({ status: 404, description: 'Banner no encontrado | Banner not found' })
  async rejectBanner(
    @Param('id') id: string,
    @Body() rejectBannerDto: RejectBannerDto,
  ) {
    return this.bannersService.rejectBanner(id, rejectBannerDto);
  }

  /**
   * Desactivar un banner (solo admin)
   */
  @Patch(':id/deactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Desactivar un banner activo | Deactivate an active banner' })
  @ApiResponse({ status: 200, description: 'Banner desactivado | Banner deactivated' })
  @ApiResponse({ status: 400, description: 'El banner no está activo | Banner is not active' })
  @ApiResponse({ status: 404, description: 'Banner no encontrado | Banner not found' })
  async deactivateBanner(@Param('id') id: string) {
    return this.bannersService.deactivateBanner(id);
  }

  /**
   * Eliminar un banner (solo admin)
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Eliminar un banner | Delete a banner' })
  @ApiResponse({ status: 200, description: 'Banner eliminado | Banner deleted' })
  @ApiResponse({ status: 404, description: 'Banner no encontrado | Banner not found' })
  async remove(@Param('id') id: string) {
    return this.bannersService.remove(id);
  }
}
