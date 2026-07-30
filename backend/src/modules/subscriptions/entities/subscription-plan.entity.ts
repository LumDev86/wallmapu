import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('subscription_plans')
export class SubscriptionPlanConfig {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ type: 'varchar', default: 'retailer' })
  targetRole: string; // 'retailer' | 'wholesaler'

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  semestralPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  semestralInstallmentPrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  quarterlyPrice: number;

  @Column({ type: 'jsonb', default: [] })
  features: string[];

  @Column({ type: 'int', default: 50 })
  maxProducts: number;

  @Column({ type: 'int', default: 5 })
  maxImages: number;

  @Column({ default: false })
  hasAnalytics: boolean;

  @Column({ default: false })
  hasBanners: boolean;

  @Column({ default: false })
  hasHighlight: boolean;

  @Column({ default: false })
  hasSearchPriority: boolean;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'int', default: 0 })
  displayOrder: number;

  @Column({ type: 'varchar', nullable: true })
  description: string;

  @Column({ default: false })
  recommended: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
