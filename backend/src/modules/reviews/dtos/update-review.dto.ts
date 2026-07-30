import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Min, Max, IsOptional, MaxLength } from 'class-validator';

export class UpdateReviewDto {
  @ApiProperty({ description: 'Rating de 1 a 5 estrellas', minimum: 1, maximum: 5, required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiProperty({ description: 'Comentario de la reseña', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}
