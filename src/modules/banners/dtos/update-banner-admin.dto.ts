import {
  IsString,
  IsOptional,
  IsInt,
  IsEnum,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  Min,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { BannerPlacement, BannerTargetAudience } from '../entities/banner.entity';
import { TargetLocationDto } from './target-location.dto';

export class UpdateBannerAdminDto {
  @ApiPropertyOptional({
    example: 'Ofertas de Verano',
    description: 'Título del banner',
  })
  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'El título debe tener al menos 3 caracteres' })
  @MaxLength(100, {
    message: 'El título no puede superar los 100 caracteres',
  })
  @Transform(({ value }) => value?.trim())
  title?: string;

  @ApiPropertyOptional({
    example: 'Las mejores ofertas del verano',
    description: 'Descripción del banner',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, {
    message: 'La descripción no puede superar los 500 caracteres',
  })
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiPropertyOptional({
    example: 'https://storage.supabase.com/banners/banner-123.jpg',
    description: 'URL de la imagen del banner',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  imageUrl?: string;

  @ApiPropertyOptional({
    example: 'https://wallmapu.com/shop/tienda-123',
    description: 'URL de destino al tocar el banner',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  linkUrl?: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Prioridad del banner (mayor = aparece primero)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => parseInt(value, 10))
  priority?: number;

  @ApiPropertyOptional({
    example: 5,
    description: 'Segundos que se muestra el banner antes de pasar al siguiente',
  })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Transform(({ value }) => parseInt(value, 10))
  displayDuration?: number;

  @ApiPropertyOptional({
    example: 'home',
    description: 'Ubicación donde se muestra el banner (home, map, both)',
    enum: BannerPlacement,
  })
  @IsOptional()
  @IsEnum(BannerPlacement)
  placement?: BannerPlacement;

  @ApiPropertyOptional({
    example: 'all',
    description: 'Audiencia objetivo del banner (all=todos, client=solo clientes, retailer=solo minoristas)',
    enum: BannerTargetAudience,
  })
  @IsOptional()
  @IsEnum(BannerTargetAudience)
  targetAudience?: BannerTargetAudience;

  @ApiPropertyOptional({
    example: [{ province: 'Entre Rios', city: 'Concepcion del Uruguay' }],
    description: 'Ubicaciones destino donde se mostrara el banner',
    type: [TargetLocationDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TargetLocationDto)
  targetLocations?: TargetLocationDto[];
}
