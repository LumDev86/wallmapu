import {
  IsArray,
  ValidateNested,
  IsUUID,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class ReceiveItemDto {
  @ApiProperty({ description: 'ID del item de la orden de compra' })
  @IsUUID()
  itemId: string;

  @ApiProperty({ description: 'Cantidad recibida', example: 5 })
  @IsInt()
  @Min(0)
  receivedQuantity: number;
}

export class ReceivePurchaseOrderDto {
  @ApiProperty({ description: 'Items recibidos', type: [ReceiveItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveItemDto)
  items: ReceiveItemDto[];
}
