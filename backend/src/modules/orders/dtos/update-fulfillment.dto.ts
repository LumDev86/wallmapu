import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { FulfillmentStatus } from '../entities/order.entity';

export class UpdateFulfillmentDto {
  @ApiProperty({ enum: FulfillmentStatus })
  @IsEnum(FulfillmentStatus)
  fulfillmentStatus: FulfillmentStatus;
}
