import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StockAdjustDto {
  @ApiProperty({ description: 'Cantidad a ajustar (positivo=entrada, negativo=salida)', example: 10 })
  @IsNotEmpty()
  @IsInt()
  quantity: number;

  @ApiPropertyOptional({ description: 'Nota del ajuste', example: 'Corrección de inventario' })
  @IsOptional()
  @IsString()
  notes?: string;
}
