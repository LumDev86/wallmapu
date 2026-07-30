import {
  IsString,
  IsEnum,
  IsBoolean,
  IsArray,
  IsOptional,
  MaxLength,
  IsDateString,
  ValidateNested,
  IsNumber,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserGender } from '../entities/user.entity';
import { PetDto } from './pet.dto';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    example: 'Juan Pérez',
    description: 'Nombre completo del usuario',
  })
  @IsString({ message: 'El nombre debe ser un texto' })
  @IsOptional()
  @MaxLength(100, { message: 'El nombre no puede tener más de 100 caracteres' })
  @Transform(({ value }) => value?.trim())
  name?: string;

  @ApiPropertyOptional({
    example: '+54 9 11 1234-5678',
    description: 'Número de teléfono del usuario',
  })
  @IsString({ message: 'El teléfono debe ser un texto' })
  @IsOptional()
  @MaxLength(20, { message: 'El teléfono no puede tener más de 20 caracteres' })
  @Transform(({ value }) => value?.trim())
  phone?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/photos/profile.jpg',
    description: 'URL de la foto de perfil del usuario',
  })
  @IsString({ message: 'La foto debe ser una URL válida' })
  @IsOptional()
  @Transform(({ value }) => value?.trim())
  photo?: string;

  @ApiPropertyOptional({
    example: '1990-05-15T00:00:00.000Z',
    description: 'Fecha de nacimiento del usuario',
  })
  @IsDateString({}, { message: 'La fecha de nacimiento debe ser una fecha válida' })
  @IsOptional()
  birthDate?: string;

  @ApiPropertyOptional({
    enum: UserGender,
    example: UserGender.MALE,
    description: 'Género del usuario',
  })
  @IsEnum(UserGender, { message: 'El género debe ser: female, male u other' })
  @IsOptional()
  gender?: UserGender;

  @ApiPropertyOptional({
    example: 'Palermo',
    description: 'Barrio o zona del usuario',
  })
  @IsString({ message: 'El barrio debe ser un texto' })
  @IsOptional()
  @MaxLength(100, { message: 'El barrio no puede tener más de 100 caracteres' })
  barrio?: string;

  @ApiPropertyOptional({
    example: -34.6037,
    description: 'Latitud de la ubicación del usuario',
  })
  @IsNumber({}, { message: 'La latitud debe ser un número' })
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({
    example: -58.3816,
    description: 'Longitud de la ubicación del usuario',
  })
  @IsNumber({}, { message: 'La longitud debe ser un número' })
  @IsOptional()
  longitude?: number;

  @ApiPropertyOptional({
    example: true,
    description: '¿Tiene perros?',
  })
  @IsBoolean({ message: 'hasDogs debe ser un valor booleano' })
  @IsOptional()
  hasDogs?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: '¿Tiene gatos?',
  })
  @IsBoolean({ message: 'hasCats debe ser un valor booleano' })
  @IsOptional()
  hasCats?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: '¿Tiene otras mascotas?',
  })
  @IsBoolean({ message: 'hasOtherPets debe ser un valor booleano' })
  @IsOptional()
  hasOtherPets?: boolean;

  @ApiPropertyOptional({
    type: [PetDto],
    description: 'Lista de mascotas del usuario',
  })
  @IsArray({ message: 'pets debe ser un arreglo' })
  @ValidateNested({ each: true })
  @Type(() => PetDto)
  @IsOptional()
  pets?: PetDto[];
}
