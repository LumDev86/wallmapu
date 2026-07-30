import {
  IsString,
  IsOptional,
  IsInt,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { TargetLocationDto } from './target-location.dto';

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

  @ApiPropertyOptional({
    example: 5,
    description: 'Segundos que se muestra el banner antes de pasar al siguiente',
    default: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Transform(({ value }) => parseInt(value, 10))
  displayDuration?: number;

  @ApiPropertyOptional({
    example: [{ province: 'Entre Rios', city: 'Concepcion del Uruguay' }],
    description:
      'Ubicaciones destino del banner (opcional, si no se envia se mantienen las existentes)',
    type: [TargetLocationDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, {
    message: 'Debe especificar al menos una ubicacion destino',
  })
  @ValidateNested({ each: true })
  @Type(() => TargetLocationDto)
  targetLocations?: TargetLocationDto[];
}
