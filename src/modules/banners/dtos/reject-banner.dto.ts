import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class RejectBannerDto {
  @ApiProperty({
    example: 'La imagen propuesta no cumple con los estándares de calidad',
    description: 'Motivo del rechazo (requerido)',
  })
  @IsString()
  @MinLength(10, { message: 'El motivo debe tener al menos 10 caracteres' })
  @MaxLength(500, { message: 'El motivo no puede superar los 500 caracteres' })
  @Transform(({ value }) => value?.trim())
  reason: string;
}
