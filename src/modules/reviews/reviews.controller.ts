import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dtos/create-review.dto';
import { UpdateReviewDto } from './dtos/update-review.dto';
import { ReviewResponseDto, ReviewListResponseDto } from './dtos/review-response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { JwtAuthOptionalGuard } from '../../common/guards/jwt-auth-optional.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@ApiTags('Reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Crear una reseña | Create a review',
    description: 'Crea una reseña para una tienda. Solo se permite una reseña por usuario por tienda.\n\nCreates a review for a shop. Only one review per user per shop is allowed.',
  })
  @ApiResponse({
    status: 201,
    description: 'Reseña creada exitosamente | Review created successfully',
    type: ReviewResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Ya existe una reseña del usuario para esta tienda o datos inválidos | A review from this user already exists for this shop or invalid data',
  })
  @ApiResponse({
    status: 404,
    description: 'Tienda no encontrada | Shop not found',
  })
  create(
    @Body() createReviewDto: CreateReviewDto,
    @CurrentUser() user: User,
  ): Promise<ReviewResponseDto> {
    return this.reviewsService.create(createReviewDto, user);
  }

  @Get('shop/:shopId')
  @ApiOperation({
    summary: 'Obtener reseñas de una tienda | Get reviews for a shop',
    description: 'Retorna todas las reseñas de una tienda con estadísticas (promedio y distribución)\n\nReturns all reviews for a shop with statistics (average and distribution)',
  })
  @ApiParam({ name: 'shopId', description: 'ID de la tienda | Shop ID' })
  @ApiResponse({
    status: 200,
    description: 'Lista de reseñas con estadísticas | List of reviews with statistics',
    type: ReviewListResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Tienda no encontrada | Shop not found',
  })
  findByShop(@Param('shopId', ParseUUIDPipe) shopId: string): Promise<ReviewListResponseDto> {
    return this.reviewsService.findByShop(shopId);
  }

  @Get('shop/:shopId/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener mi reseña para una tienda | Get my review for a shop',
    description: 'Retorna la reseña del usuario autenticado para una tienda específica, o null si no existe\n\nReturns the authenticated user\'s review for a specific shop, or null if it does not exist',
  })
  @ApiParam({ name: 'shopId', description: 'ID de la tienda | Shop ID' })
  @ApiResponse({
    status: 200,
    description: 'Reseña del usuario o null | User review or null',
    type: ReviewResponseDto,
  })
  getMyReview(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @CurrentUser() user: User,
  ): Promise<ReviewResponseDto | null> {
    return this.reviewsService.getMyReview(shopId, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Actualizar una reseña | Update a review',
    description: 'Actualiza una reseña existente. Solo el autor puede editarla.\n\nUpdates an existing review. Only the author can edit it.',
  })
  @ApiParam({ name: 'id', description: 'ID de la reseña | Review ID' })
  @ApiResponse({
    status: 200,
    description: 'Reseña actualizada | Review updated',
    type: ReviewResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'No tienes permiso para editar esta reseña | You do not have permission to edit this review',
  })
  @ApiResponse({
    status: 404,
    description: 'Reseña no encontrada | Review not found',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateReviewDto: UpdateReviewDto,
    @CurrentUser() user: User,
  ): Promise<ReviewResponseDto> {
    return this.reviewsService.update(id, updateReviewDto, user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Eliminar una reseña | Delete a review',
    description: 'Elimina una reseña. Solo el autor puede eliminarla.\n\nDeletes a review. Only the author can delete it.',
  })
  @ApiParam({ name: 'id', description: 'ID de la reseña | Review ID' })
  @ApiResponse({
    status: 200,
    description: 'Reseña eliminada | Review deleted',
  })
  @ApiResponse({
    status: 403,
    description: 'No tienes permiso para eliminar esta reseña | You do not have permission to delete this review',
  })
  @ApiResponse({
    status: 404,
    description: 'Reseña no encontrada | Review not found',
  })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<{ message: string }> {
    return this.reviewsService.remove(id, user);
  }
}
