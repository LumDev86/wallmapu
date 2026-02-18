import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { DeliveryType, PaymentMethod } from '../entities/order.entity';

export class CheckoutWhatsappDto {
  @ApiProperty({
    description: 'Tipo de entrega: envío a domicilio o retiro en tienda',
    enum: DeliveryType,
    example: 'delivery',
  })
  @IsEnum(DeliveryType)
  @IsNotEmpty()
  deliveryType: DeliveryType;

  @ApiProperty({
    description: 'Método de pago: transferencia bancaria o efectivo',
    enum: PaymentMethod,
    example: 'transferencia',
  })
  @IsEnum(PaymentMethod)
  @IsNotEmpty()
  paymentMethod: PaymentMethod;

  @ApiProperty({
    description: 'Dirección de entrega (requerido si deliveryType es DELIVERY)',
    example: 'Av. Corrientes 1234',
    required: false,
  })
  @IsString()
  @IsOptional()
  deliveryAddress?: string;

  @ApiProperty({
    description: 'Ciudad de entrega',
    example: 'Buenos Aires',
    required: false,
  })
  @IsString()
  @IsOptional()
  deliveryCity?: string;

  @ApiProperty({
    description: 'Provincia de entrega',
    example: 'Buenos Aires',
    required: false,
  })
  @IsString()
  @IsOptional()
  deliveryProvince?: string;

  @ApiProperty({
    description: 'Barrio de entrega',
    example: 'Palermo',
    required: false,
  })
  @IsString()
  @IsOptional()
  deliveryBarrio?: string;

  @ApiPropertyOptional({
    description: 'Teléfono de contacto para la entrega',
    example: '+5491112345678',
  })
  @IsString()
  @IsOptional()
  deliveryPhone?: string;

  @ApiProperty({
    description: 'Notas adicionales para el pedido',
    example: 'Timbre roto, llamar al celular',
    required: false,
  })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({
    description: 'ID de la cuenta bancaria seleccionada por el comprador (de shop.bankAccounts)',
    example: 'uuid-de-cuenta',
  })
  @IsString()
  @IsOptional()
  selectedBankAccountId?: string;
}

export class ShopWhatsappInfo {
  @ApiProperty()
  shopId: string;

  @ApiProperty()
  shopName: string;

  @ApiProperty()
  shopPhone: string;

  @ApiProperty()
  whatsappUrl: string;

  @ApiProperty()
  orderId: string;

  @ApiProperty()
  orderTotal: number;

  @ApiProperty()
  itemCount: number;
}

export class WhatsappCheckoutResponse {
  @ApiProperty({ type: [ShopWhatsappInfo] })
  shops: ShopWhatsappInfo[];

  @ApiProperty()
  totalOrders: number;

  @ApiProperty()
  message: string;
}
