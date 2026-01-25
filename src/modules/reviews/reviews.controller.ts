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
    summary: 'Crear una reseña',
    description: 'Crea una reseña para una tienda. Solo se permite una reseña por usuario por tienda.',
  })
  @ApiResponse({
    status: 201,
    description: 'Reseña creada exitosamente',
    type: ReviewResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Ya existe una reseña del usuario para esta tienda o datos inválidos',
  })
  @ApiResponse({
    status: 404,
    description: 'Tienda no encontrada',
  })
  create(
    @Body() createReviewDto: CreateReviewDto,
    @CurrentUser() user: User,
  ): Promise<ReviewResponseDto> {
    return this.reviewsService.create(createReviewDto, user);
  }

  @Get('shop/:shopId')
  @ApiOperation({
    summary: 'Obtener reseñas de una tienda',
    description: 'Retorna todas las reseñas de una tienda con estadísticas (promedio y distribución)',
  })
  @ApiParam({ name: 'shopId', description: 'ID de la tienda' })
  @ApiResponse({
    status: 200,
    description: 'Lista de reseñas con estadísticas',
    type: ReviewListResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Tienda no encontrada',
  })
  findByShop(@Param('shopId', ParseUUIDPipe) shopId: string): Promise<ReviewListResponseDto> {
    return this.reviewsService.findByShop(shopId);
  }

  @Get('shop/:shopId/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener mi reseña para una tienda',
    description: 'Retorna la reseña del usuario autenticado para una tienda específica, o null si no existe',
  })
  @ApiParam({ name: 'shopId', description: 'ID de la tienda' })
  @ApiResponse({
    status: 200,
    description: 'Reseña del usuario o null',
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
    summary: 'Actualizar una reseña',
    description: 'Actualiza una reseña existente. Solo el autor puede editarla.',
  })
  @ApiParam({ name: 'id', description: 'ID de la reseña' })
  @ApiResponse({
    status: 200,
    description: 'Reseña actualizada',
    type: ReviewResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'No tienes permiso para editar esta reseña',
  })
  @ApiResponse({
    status: 404,
    description: 'Reseña no encontrada',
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
    summary: 'Eliminar una reseña',
    description: 'Elimina una reseña. Solo el autor puede eliminarla.',
  })
  @ApiParam({ name: 'id', description: 'ID de la reseña' })
  @ApiResponse({
    status: 200,
    description: 'Reseña eliminada',
  })
  @ApiResponse({
    status: 403,
    description: 'No tienes permiso para eliminar esta reseña',
  })
  @ApiResponse({
    status: 404,
    description: 'Reseña no encontrada',
  })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<{ message: string }> {
    return this.reviewsService.remove(id, user);
  }
}
