import {
IsString,
IsEnum,
IsOptional,
IsObject,
IsEmail,
IsUrl,
IsNumber,
MinLength,
IsArray,
IsBoolean,
ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ShopType, TaxType, ShopCategory } from '../entities/shop.entity';

export class BankAccountDto {
  @ApiPropertyOptional({ description: 'ID de la cuenta bancaria (UUID)' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ example: 'Banco Galicia', description: 'Nombre del banco' })
  @IsString()
  @Transform(({ value }) => value?.trim())
  bankName: string;

  @ApiProperty({ example: '0170058940000045678901', description: 'CBU o CVU' })
  @IsString()
  @Transform(({ value }) => value?.replace(/[\s]/g, '').trim())
  bankAccount: string;

  @ApiPropertyOptional({ example: 'mi.alias.mp', description: 'Alias bancario' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim().toLowerCase())
  bankAlias?: string;

  @ApiProperty({ example: 'Juan Pérez', description: 'Titular de la cuenta' })
  @IsString()
  @Transform(({ value }) => value?.trim())
  accountHolder: string;

  @ApiPropertyOptional({ example: true, description: 'Cuenta por defecto' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

class ShiftDto {
@ApiPropertyOptional({ example: '09:00' })
@IsOptional()
@IsString()
open?: string;

@ApiPropertyOptional({ example: '18:00' })
@IsOptional()
@IsString()
close?: string;
}

class ScheduleDto {
@ApiPropertyOptional({ type: [ShiftDto], description: 'Turnos del día (nuevo formato)' })
@IsOptional()
shifts?: ShiftDto[];

// Retrocompatibilidad: formato viejo con open/close directos
@ApiPropertyOptional({ example: '09:00' })
@IsOptional()
@IsString()
open?: string;

@ApiPropertyOptional({ example: '18:00' })
@IsOptional()
@IsString()
close?: string;
}

export class CreateShopDto {
@ApiProperty({
example: 'Pet Shop Amigo Fiel',
description: 'Nombre del comercio',
})
@IsString()
@MinLength(3)
@Transform(({ value }) => value?.trim())
name: string;

@ApiPropertyOptional({
example: 'Veterinaria y pet shop con más de 10 años de experiencia',
description: 'Descripción del negocio',
})
@IsOptional()
@IsString()
@Transform(({ value }) => value?.trim())
description?: string;

@ApiProperty({
example: 'Av. Corrientes 1234',
description: 'Dirección (calle y número)',
})
@IsString()
@Transform(({ value }) => value?.trim())
address: string;

@ApiProperty({
example: 'Buenos Aires',
description: 'Provincia',
})
@IsString()
@Transform(({ value }) => value?.trim())
province: string;

@ApiProperty({
example: -34.6037,
description: 'Latitud (REQUERIDA desde frontend - LocationPicker)',
})
@IsNumber({}, { message: 'La latitud debe ser un número válido' })
@Transform(({ value }) => parseFloat(value))
latitude: number;

@ApiProperty({
example: -58.3816,
description: 'Longitud (REQUERIDA desde frontend - LocationPicker)',
})
@IsNumber({}, { message: 'La longitud debe ser un número válido' })
@Transform(({ value }) => parseFloat(value))
longitude: number;

@ApiProperty({
example: 'Ciudad Autónoma de Buenos Aires',
description: 'Ciudad o localidad',
})
@IsString()
@Transform(({ value }) => value?.trim())
city: string;

@ApiProperty({
example: '1414',
description: 'Código postal (obligatorio)',
})
@IsString({ message: 'El código postal debe ser un texto' })
@MinLength(1, { message: 'El código postal es obligatorio' })
@Transform(({ value }) => value?.trim())
postalCode: string;

@ApiProperty({
enum: ShopType,
example: ShopType.RETAILER,
description:
'Tipo de comercio: retailer (minorista) o wholesaler (mayorista)',
})
@IsEnum(ShopType, {
message: 'El tipo debe ser "retailer" o "wholesaler"',
})
type: ShopType;

@ApiPropertyOptional({
enum: ShopCategory,
example: ShopCategory.PETSHOP,
description:
'Categoría del comercio: petshop, forrajeria, veterinaria, peluqueria, servicios',
})
@IsOptional()
@IsEnum(ShopCategory, {
message: 'La categoría debe ser "petshop", "forrajeria", "veterinaria", "peluqueria" o "servicios"',
})
category?: ShopCategory;

@ApiPropertyOptional({
example: '+54 9 11 1234-5678',
description: 'Teléfono de contacto',
})
@IsOptional()
@IsString()
@Transform(({ value }) => value?.trim())
phone?: string;

@ApiPropertyOptional({
example: '[info@petshop.com](mailto:info@petshop.com)',
description: 'Email de contacto',
})
@IsOptional()
@IsEmail({}, { message: 'Email inválido' })
@Transform(({ value }) => value?.trim().toLowerCase())
email?: string;

@ApiPropertyOptional({
example: '[https://www.petshop.com](https://www.petshop.com)',
description: 'Sitio web',
})
@IsOptional()
@IsUrl({}, { message: 'URL inválida' })
@Transform(({ value }) => value?.trim())
website?: string;

@ApiPropertyOptional({
example:
'{"monday":{"open":"09:00","close":"18:00"},"saturday":{"open":"09:00","close":"13:00"}}',
description:
'Horarios por día (JSON string cuando se envía vía form-data)',
})
@IsOptional()
@Transform(({ value }) => {
if (typeof value === 'object' && value !== null) return value;
if (typeof value === 'string') {
try {
return JSON.parse(value);
} catch {
return undefined;
}
}
return undefined;
})
@IsObject({ message: 'schedule debe ser un objeto JSON válido' })
schedule?: {
monday?: ScheduleDto;
tuesday?: ScheduleDto;
wednesday?: ScheduleDto;
thursday?: ScheduleDto;
friday?: ScheduleDto;
saturday?: ScheduleDto;
sunday?: ScheduleDto;
};

@ApiPropertyOptional({
type: 'string',
format: 'binary',
description: 'Logo del local (imagen)',
})
@IsOptional()
logo?: any;

@ApiPropertyOptional({
type: 'string',
format: 'binary',
description: 'Banner publicitario (imagen)',
})
@IsOptional()
banner?: any;

  // Datos fiscales
  @ApiPropertyOptional({
    example: 'Pet Shop Amigo Fiel S.R.L.',
    description: 'Razón social del negocio',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  businessName?: string;

  @ApiPropertyOptional({
    example: '20123456789',
    description: 'CUIT del titular (11 dígitos sin guiones)',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.replace(/[-\s]/g, '').trim())
  cuit?: string;

  @ApiPropertyOptional({
    enum: TaxType,
    example: TaxType.RESPONSABLE_INSCRIPTO,
    description: 'Tipo de contribuyente: responsable_inscripto, monotributista, exento',
  })
  @IsOptional()
  @IsEnum(TaxType, {
    message: 'El tipo de contribuyente debe ser "responsable_inscripto", "monotributista" o "exento"',
  })
  taxType?: TaxType;

  @ApiPropertyOptional({
    example: 'Av. Corrientes 1234, CABA',
    description: 'Domicilio fiscal del negocio',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  fiscalAddress?: string;

  // Múltiples cuentas bancarias
  @ApiPropertyOptional({
    type: [BankAccountDto],
    description: 'Lista de cuentas bancarias para recibir pagos',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BankAccountDto)
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try { return JSON.parse(value); } catch { return undefined; }
    }
    return value;
  })
  bankAccounts?: BankAccountDto[];

  // Campos legacy (retrocompatibilidad)
  @ApiPropertyOptional({ description: 'DEPRECATED: usar bankAccounts' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.replace(/[\s]/g, '').trim())
  bankAccount?: string;

  @ApiPropertyOptional({ description: 'DEPRECATED: usar bankAccounts' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim().toLowerCase())
  bankAlias?: string;

  @ApiPropertyOptional({ description: 'DEPRECATED: usar bankAccounts' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  accountHolder?: string;

  @ApiPropertyOptional({ description: 'DEPRECATED: usar bankAccounts' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  bankName?: string;

  @ApiPropertyOptional({
    example: 'CPAB01',
    description: 'Código de autorización para distribuidores',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim().toUpperCase())
  distributorCode?: string;

  @ApiPropertyOptional({
    example: '12345678',
    description: 'Número de inscripción en Ingresos Brutos',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => value?.trim())
  iibb?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Inscripto en Convenio Multilateral',
  })
  @IsOptional()
  convenioMultilateral?: boolean;
}
