import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToOne,
  JoinColumn,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';
import { Shop } from '../../shops/entities/shop.entity';

export enum SubscriptionPlan {
  // Planes legacy (mantener para compatibilidad)
  RETAILER = 'retailer',
  WHOLESALER = 'wholesaler',
  // Planes actuales
  BASIC = 'basic',             // Básico - $35,000/mes
  ADVANCED = 'advanced',       // Premium - $50,000/mes (destacado, prioridad)
  PREMIUM = 'premium',         // Superpremium - $70,000/mes (CRM propio, futuro)
  SUPERPREMIUM = 'superpremium', // Alias de premium (futuro)
}

export enum BillingCycle {
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  SEMESTRAL = 'semestral',     // 6 meses - Ofertas de lanzamiento
}

export enum SubscriptionStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  PAUSED = 'paused',
  FAILED = 'failed',
}

@Entity('subscriptions')
export class Subscription {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: SubscriptionPlan })
  plan: SubscriptionPlan;

  @Column({
    type: 'enum',
    enum: SubscriptionStatus,
    default: SubscriptionStatus.PENDING,
  })
  status: SubscriptionStatus;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ nullable: true })
  preapprovalId: string;

  @Column({ nullable: true })
  initPoint: string;

  @Column({ nullable: true })
  lastPaymentId: string;

  @Column({ type: 'int', default: 0 })
  failedPaymentAttempts: number;

  @Column({ type: 'timestamp', nullable: true })
  startDate: Date;

  @Column({ type: 'timestamp', nullable: true })
  lastPaymentDate: Date;

  @Column({ type: 'timestamp', nullable: true })
  nextPaymentDate: Date;

  @Column({
    type: 'enum',
    enum: BillingCycle,
    default: BillingCycle.MONTHLY,
  })
  billingCycle: BillingCycle;

  @Column({ default: true })
  autoRenew: boolean;

  @ManyToOne(() => User, (user) => user.subscriptions)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  userId: string;

  @ManyToOne(() => Shop, { nullable: true })
  @JoinColumn({ name: 'shopId' })
  shop: Shop;

  @Column({ nullable: true })
  shopId: string;

  @Column({ type: 'timestamp', nullable: true })
  lastExpirationNotification: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
