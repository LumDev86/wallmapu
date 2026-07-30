import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, IsUUID, Min, Max, IsOptional, MaxLength } from 'class-validator';

export class CreateReviewDto {
  @ApiProperty({ description: 'ID de la tienda a reseñar' })
  @IsUUID()
  shopId: string;

  @ApiProperty({ description: 'Rating de 1 a 5 estrellas', minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiProperty({ description: 'Comentario de la reseña (opcional)', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}
