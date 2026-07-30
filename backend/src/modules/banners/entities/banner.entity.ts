import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Shop } from '../../shops/entities/shop.entity';

export enum BannerStatus {
  PENDING_REVIEW = 'pending_review',
  ACTIVE = 'active',
  REJECTED = 'rejected',
  INACTIVE = 'inactive',
}

export enum BannerPlacement {
  HOME = 'home',
  MAP = 'map',
  BOTH = 'both',
}

export enum BannerTargetAudience {
  ALL = 'all',
  CLIENT = 'client',
  RETAILER = 'retailer',
}

@Entity('banners')
export class Banner {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', nullable: true })
  imageUrl: string | null;

  @Column({
    type: 'enum',
    enum: BannerStatus,
    default: BannerStatus.PENDING_REVIEW,
  })
  status: BannerStatus;

  @Column({ type: 'varchar', nullable: true })
  linkUrl: string | null;

  @Column({ type: 'int', default: 0 })
  priority: number;

  @Column({ type: 'int', default: 5 })
  displayDuration: number;

  @Column({ type: 'text', nullable: true })
  requestMessage: string | null;

  @Column({ type: 'text', nullable: true })
  rejectedReason: string | null;

  @Column({
    type: 'enum',
    enum: BannerPlacement,
    default: BannerPlacement.HOME,
  })
  placement: BannerPlacement;

  @Column({
    type: 'enum',
    enum: BannerTargetAudience,
    default: BannerTargetAudience.ALL,
  })
  targetAudience: BannerTargetAudience;

  @Column({ type: 'jsonb', default: '[]' })
  targetLocations: Array<{ province: string; city: string }>;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  userId: string;

  @ManyToOne(() => Shop, { nullable: true })
  @JoinColumn({ name: 'shopId' })
  shop: Shop;

  @Column({ nullable: true })
  shopId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
