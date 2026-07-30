import { IsString, IsNumber, IsBoolean, IsOptional, IsArray, IsInt, Min, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePlanDto {
  @ApiProperty({ example: 'Plan Básico' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'basico-retailer' })
  @IsString()
  slug: string;

  @ApiProperty({ example: 'retailer', enum: ['retailer', 'wholesaler'] })
  @IsString()
  @IsIn(['retailer', 'wholesaler'])
  targetRole: string;

  @ApiProperty({ example: 35000 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 105000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  semestralPrice?: number;

  @ApiPropertyOptional({ example: 120000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  semestralInstallmentPrice?: number;

  @ApiPropertyOptional({ example: 94500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  quarterlyPrice?: number;

  @ApiProperty({ example: ['Catálogo de productos', 'Presencia en el mapa'] })
  @IsArray()
  @IsString({ each: true })
  features: string[];

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxProducts?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxImages?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  hasAnalytics?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  hasBanners?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  hasHighlight?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  hasSearchPriority?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({ example: 'Plan básico para comenzar tu negocio' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  recommended?: boolean;
}
