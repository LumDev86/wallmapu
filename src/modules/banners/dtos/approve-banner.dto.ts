import { IsString, IsOptional, IsInt, Min, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class ApproveBannerDto {
  @ApiProperty({
    example: 'https://storage.supabase.com/banners/banner-123.jpg',
    description: 'URL de la imagen del banner (requerida)',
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
}
