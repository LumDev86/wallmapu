import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { Shop } from '../shops/entities/shop.entity';
import { User } from '../users/entities/user.entity';
import { CreateReviewDto } from './dtos/create-review.dto';
import { UpdateReviewDto } from './dtos/update-review.dto';
import { ReviewResponseDto, ReviewListResponseDto } from './dtos/review-response.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
  ) {}

  // ============================================
  // CREATE - Crear reseña
  // ============================================
  async create(createReviewDto: CreateReviewDto, user: User): Promise<ReviewResponseDto> {
    const { shopId, rating, comment } = createReviewDto;

    // Verificar que la tienda existe
    const shop = await this.shopRepository.findOne({
      where: { id: shopId },
      relations: ['owner'],
    });

    if (!shop) {
      throw new NotFoundException('Tienda no encontrada');
    }

    // No permitir que el dueño reseñe su propia tienda
    if (shop.owner?.id === user.id) {
      throw new BadRequestException('No puedes reseñar tu propia tienda');
    }

    // Verificar si ya existe una reseña de este usuario para esta tienda
    const existingReview = await this.reviewRepository.findOne({
      where: { userId: user.id, shopId },
    });

    if (existingReview) {
      throw new BadRequestException('Ya has dejado una reseña para esta tienda. Puedes editarla en lugar de crear una nueva.');
    }

    // Crear la reseña
    const review = this.reviewRepository.create({
      rating,
      comment,
      userId: user.id,
      shopId,
    });

    const savedReview = await this.reviewRepository.save(review);

    // Cargar las relaciones para la respuesta
    const reviewWithRelations = await this.reviewRepository.findOne({
      where: { id: savedReview.id },
      relations: ['user'],
    });

    return ReviewResponseDto.fromEntity(reviewWithRelations!);
  }

  // ============================================
  // FIND BY SHOP - Obtener reseñas de una tienda
  // ============================================
  async findByShop(shopId: string): Promise<ReviewListResponseDto> {
    // Verificar que la tienda existe
    const shop = await this.shopRepository.findOne({ where: { id: shopId } });
    if (!shop) {
      throw new NotFoundException('Tienda no encontrada');
    }

    // Obtener todas las reseñas de la tienda
    const reviews = await this.reviewRepository.find({
      where: { shopId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });

    // Calcular estadísticas
    const total = reviews.length;
    let averageRating = 0;
    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    if (total > 0) {
      let totalRating = 0;
      reviews.forEach((review) => {
        totalRating += review.rating;
        ratingDistribution[review.rating as 1 | 2 | 3 | 4 | 5]++;
      });
      averageRating = Math.round((totalRating / total) * 10) / 10;
    }

    return {
      data: reviews.map((r) => ReviewResponseDto.fromEntity(r)),
      total,
      averageRating,
      ratingDistribution,
    };
  }

  // ============================================
  // GET MY REVIEW - Obtener mi reseña para una tienda
  // ============================================
  async getMyReview(shopId: string, user: User): Promise<ReviewResponseDto | null> {
    const review = await this.reviewRepository.findOne({
      where: { shopId, userId: user.id },
      relations: ['user'],
    });

    if (!review) {
      return null;
    }

    return ReviewResponseDto.fromEntity(review);
  }

  // ============================================
  // UPDATE - Actualizar reseña
  // ============================================
  async update(id: string, updateReviewDto: UpdateReviewDto, user: User): Promise<ReviewResponseDto> {
    const review = await this.reviewRepository.findOne({
      where: { id },
      relations: ['user'],
    });

    if (!review) {
      throw new NotFoundException('Reseña no encontrada');
    }

    // Solo el autor puede editar su reseña
    if (review.userId !== user.id) {
      throw new ForbiddenException('No tienes permiso para editar esta reseña');
    }

    // Actualizar campos
    if (updateReviewDto.rating !== undefined) {
      review.rating = updateReviewDto.rating;
    }
    if (updateReviewDto.comment !== undefined) {
      review.comment = updateReviewDto.comment;
    }

    const updatedReview = await this.reviewRepository.save(review);

    return ReviewResponseDto.fromEntity(updatedReview);
  }

  // ============================================
  // DELETE - Eliminar reseña
  // ============================================
  async remove(id: string, user: User): Promise<{ message: string }> {
    const review = await this.reviewRepository.findOne({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Reseña no encontrada');
    }

    // Solo el autor puede eliminar su reseña
    if (review.userId !== user.id) {
      throw new ForbiddenException('No tienes permiso para eliminar esta reseña');
    }

    await this.reviewRepository.remove(review);

    return { message: 'Reseña eliminada exitosamente' };
  }
}
