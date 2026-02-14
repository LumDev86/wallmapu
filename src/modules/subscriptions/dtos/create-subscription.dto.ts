import { IsEnum, IsOptional, IsBoolean, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SubscriptionPlan, BillingCycle } from '../entities/subscription.entity';

export class CreateSubscriptionDto {
  @ApiProperty({
    enum: SubscriptionPlan,
    example: SubscriptionPlan.RETAILER,
    description: 'Plan de suscripción elegido por el usuario',
  })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;

  @ApiProperty({
    example: true,
    required: false,
    description: 'Si la suscripción debe renovarse automáticamente',
  })
  @ApiProperty({
    enum: BillingCycle,
    example: BillingCycle.MONTHLY,
    required: false,
    description: 'Ciclo de facturación: mensual o trimestral (10% descuento)',
  })
  @IsOptional()
  @IsEnum(BillingCycle)
  billingCycle?: BillingCycle;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @ApiProperty({
    example: false,
    required: false,
    description: 'Para planes semestrales de lanzamiento: true = 6 cuotas, false = pago único con 50% de descuento',
  })
  @IsOptional()
  @IsBoolean()
  launchInstallments?: boolean;
}
