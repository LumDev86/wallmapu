import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TargetLocationDto {
  @ApiProperty({
    example: 'Entre Rios',
    description: 'Provincia destino del banner',
  })
  @IsString()
  province: string;

  @ApiProperty({
    example: 'Concepcion del Uruguay',
    description: 'Ciudad destino del banner',
  })
  @IsString()
  city: string;
}
