import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { SubscriptionPlan } from '../entities/subscription.entity';

export class ActivateSubscriptionDto {
  @ApiProperty({
    description: 'Plan de suscripción a asignar (opcional, mantiene el actual si no se especifica)',
    enum: SubscriptionPlan,
    required: false,
    example: 'wholesaler',
  })
  @IsOptional()
  @IsEnum(SubscriptionPlan)
  plan?: SubscriptionPlan;
}
