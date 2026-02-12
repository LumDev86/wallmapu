import {
  Controller,
  Get,
  Post,
  Patch,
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
} from '@nestjs/swagger';
import { TicketsService } from './tickets.service';
import { CreateTicketDto } from './dtos/create-ticket.dto';
import { UpdateTicketStatusDto } from './dtos/update-ticket-status.dto';
import { ReplyTicketDto } from './dtos/reply-ticket.dto';
import { FilterTicketsDto } from './dtos/filter-tickets.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';

@ApiTags('Tickets')
@Controller('tickets')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @ApiOperation({
    summary: 'Crear un nuevo ticket | Create a new ticket',
    description: 'Permite a cualquier usuario crear un ticket de soporte\n\nAllows any user to create a support ticket',
  })
  @ApiResponse({
    status: 201,
    description: 'Ticket creado exitosamente | Ticket created successfully',
  })
  create(@CurrentUser() user: User, @Body() createTicketDto: CreateTicketDto) {
    return this.ticketsService.create(user, createTicketDto);
  }

  @Get('my-tickets')
  @ApiOperation({
    summary: 'Obtener mis tickets | Get my tickets',
    description: 'Retorna todos los tickets creados por el usuario autenticado\n\nReturns all tickets created by the authenticated user',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de tickets del usuario | List of user tickets',
  })
  getUserTickets(@CurrentUser() user: User) {
    return this.ticketsService.getUserTickets(user);
  }

  @Get('crm/list')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Listar tickets con filtros para CRM (Solo Admin) | List tickets with filters for CRM (Admin Only)',
    description: 'Obtiene lista de tickets con filtros avanzados y paginación para el panel de administración\n\nRetrieves a list of tickets with advanced filters and pagination for the admin panel',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de tickets obtenida exitosamente | Ticket list retrieved successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'No autorizado. Solo administradores pueden acceder. | Unauthorized. Only administrators can access.',
  })
  getTicketsForCrm(@Query() filters: FilterTicketsDto) {
    return this.ticketsService.getTicketsForCrm(filters);
  }

  @Get('stats')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Obtener estadísticas de tickets (Solo Admin) | Get ticket statistics (Admin Only)',
    description: 'Retorna estadísticas de tickets por estado para el dashboard\n\nReturns ticket statistics by status for the dashboard',
  })
  @ApiResponse({
    status: 200,
    description: 'Estadísticas obtenidas exitosamente | Statistics retrieved successfully',
  })
  getTicketStats() {
    return this.ticketsService.getTicketStats();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Obtener un ticket específico | Get a specific ticket',
    description: 'Retorna el detalle completo de un ticket con sus mensajes\n\nReturns the full detail of a ticket with its messages',
  })
  @ApiResponse({
    status: 200,
    description: 'Ticket obtenido exitosamente | Ticket retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Ticket no encontrado | Ticket not found',
  })
  @ApiResponse({
    status: 403,
    description: 'No tienes permiso para ver este ticket | You do not have permission to view this ticket',
  })
  getTicket(@Param('id') id: string, @CurrentUser() user: User) {
    return this.ticketsService.getTicket(id, user);
  }

  @Post(':id/reply')
  @ApiOperation({
    summary: 'Responder a un ticket | Reply to a ticket',
    description: 'Permite al propietario del ticket o a un admin responder\n\nAllows the ticket owner or an admin to reply',
  })
  @ApiResponse({
    status: 201,
    description: 'Respuesta enviada exitosamente | Reply sent successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Ticket no encontrado | Ticket not found',
  })
  @ApiResponse({
    status: 403,
    description: 'No tienes permiso para responder este ticket | You do not have permission to reply to this ticket',
  })
  replyToTicket(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Body() replyTicketDto: ReplyTicketDto,
  ) {
    return this.ticketsService.replyToTicket(id, user, replyTicketDto);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Actualizar estado del ticket (Solo Admin) | Update ticket status (Admin Only)',
    description: 'Permite a un admin cambiar el estado de un ticket\n\nAllows an admin to change the status of a ticket',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado actualizado exitosamente | Status updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Ticket no encontrado | Ticket not found',
  })
  updateStatus(@Param('id') id: string, @Body() updateStatusDto: UpdateTicketStatusDto) {
    return this.ticketsService.updateStatus(id, updateStatusDto);
  }
}
