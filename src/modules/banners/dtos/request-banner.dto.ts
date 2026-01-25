import { IsString, IsOptional, MinLength, MaxLength, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class RequestBannerDto {
  @ApiProperty({
    example: 'Ofertas de Verano',
    description: 'Título deseado para el banner',
  })
  @IsString()
  @MinLength(3, { message: 'El título debe tener al menos 3 caracteres' })
  @MaxLength(100, { message: 'El título no puede superar los 100 caracteres' })
  @Transform(({ value }) => value?.trim())
  title: string;

  @ApiPropertyOptional({
    example: 'Aprovecha las mejores ofertas del verano en productos para tu mascota',
    description: 'Descripción o mensaje adicional para el banner',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'La descripción no puede superar los 500 caracteres' })
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiPropertyOptional({
    example: 'Me gustaría un banner con colores vibrantes y una foto de mi tienda',
    description: 'Mensaje o instrucciones para el administrador',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'El mensaje no puede superar los 1000 caracteres' })
  @Transform(({ value }) => value?.trim())
  requestMessage?: string;

  @ApiPropertyOptional({
    example: 'https://storage.supabase.co/banners/banner_123.jpg',
    description: 'URL de la imagen del banner subida por el usuario',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;
}
