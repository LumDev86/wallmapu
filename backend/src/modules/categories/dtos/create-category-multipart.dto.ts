import { IsString, IsOptional, MinLength, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCategoryMultipartDto {
  @ApiProperty({
    example: 'Alimentos',
    description: 'Nombre de la categoría',
  })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({
    example: 'Alimentos para perros y gatos',
    description: 'Descripción de la categoría',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: '🐕',
    description: 'Ícono de la categoría (emoji)',
  })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/category-image.jpg',
    description: 'URL de la imagen de la categoría',
  })
  @IsOptional()
  @IsString()
  image?: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Orden de visualización',
  })
  @IsOptional()
  @Transform(({ value }) => value ? parseInt(value, 10) : undefined)
  order?: number;

  @ApiPropertyOptional({
    example: true,
    description: 'Estado de la categoría',
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  isActive?: boolean;

  @ApiPropertyOptional({
    example: 'uuid-de-categoria-padre',
    description: 'ID de la categoría padre (para subcategorías)',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => {
    // Convertir string vacío a null
    if (value === '' || value === 'null' || value === 'undefined') {
      return null;
    }
    return value;
  })
  parentId?: string | null;
}