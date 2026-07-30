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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { BannerPlacement, BannerTargetAudience } from '../entities/banner.entity';
import { TargetLocationDto } from './target-location.dto';

export class CreateBannerAdminDto {
  @ApiProperty({
    example: 'Ofertas de Verano',
    description: 'Título del banner',
  })
  @IsString()
  @MinLength(3, { message: 'El título debe tener al menos 3 caracteres' })
  @MaxLength(100, {
    message: 'El título no puede superar los 100 caracteres',
  })
  @Transform(({ value }) => value?.trim())
  title: string;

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

  @ApiProperty({
    example: 'https://storage.supabase.com/banners/banner-123.jpg',
    description: 'URL de la imagen del banner',
  })
  @IsString()
  @Transform(({ value }) => value?.trim())
  imageUrl: string;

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
    default: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => parseInt(value, 10))
  priority?: number;

  @ApiPropertyOptional({
    example: 5,
    description: 'Segundos que se muestra el banner antes de pasar al siguiente (default: 5)',
    default: 5,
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
    default: BannerPlacement.HOME,
  })
  @IsOptional()
  @IsEnum(BannerPlacement)
  placement?: BannerPlacement;

  @ApiPropertyOptional({
    example: 'all',
    description: 'Audiencia objetivo del banner (all=todos, client=solo clientes, retailer=solo minoristas)',
    enum: BannerTargetAudience,
    default: BannerTargetAudience.ALL,
  })
  @IsOptional()
  @IsEnum(BannerTargetAudience)
  targetAudience?: BannerTargetAudience;

  @ApiPropertyOptional({
    example: 'uuid-de-la-tienda',
    description: 'ID de la tienda asociada al banner (opcional, dejar vacio para banners generales)',
  })
  @IsOptional()
  @IsString()
  shopId?: string;

  @ApiProperty({
    example: [{ province: 'Entre Rios', city: 'Concepcion del Uruguay' }],
    description: 'Ubicaciones destino donde se mostrara el banner',
    type: [TargetLocationDto],
  })
  @IsArray()
  @ArrayMinSize(1, {
    message: 'Debe especificar al menos una ubicacion destino',
  })
  @ValidateNested({ each: true })
  @Type(() => TargetLocationDto)
  targetLocations: TargetLocationDto[];
}
