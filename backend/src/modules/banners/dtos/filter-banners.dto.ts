import { IsOptional, IsString, IsEnum, IsInt, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { BannerStatus, BannerPlacement } from '../entities/banner.entity';

export class FilterBannersDto {
  @ApiPropertyOptional({
    example: 'pending_review',
    description: 'Filtrar por estado',
    enum: BannerStatus,
  })
  @IsOptional()
  @IsEnum(BannerStatus)
  status?: BannerStatus;

  @ApiPropertyOptional({
    example: 'Pet Shop',
    description: 'Buscar por nombre de tienda o título',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  search?: string;

  @ApiPropertyOptional({
    example: 'home',
    description: 'Filtrar por ubicación (home, map, both)',
    enum: BannerPlacement,
  })
  @IsOptional()
  @IsEnum(BannerPlacement)
  placement?: BannerPlacement;

  @ApiPropertyOptional({
    example: 1,
    description: 'Número de página',
    default: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => parseInt(value, 10) || 1)
  page?: number;

  @ApiPropertyOptional({
    example: 10,
    description: 'Cantidad por página',
    default: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => parseInt(value, 10) || 10)
  limit?: number;
}
