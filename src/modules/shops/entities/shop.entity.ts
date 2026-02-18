import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Product } from '../../products/entities/product.entity';
import { Subscription } from '../../subscriptions/entities/subscription.entity';
import { Review } from '../../reviews/entities/review.entity';

export enum ShopType {
  RETAILER = 'retailer',
  WHOLESALER = 'wholesaler',
}

export enum ShopStatus {
  PENDING_PAYMENT = 'pending_payment',
  ACTIVE = 'active',
  EXPIRED = 'expired',
  SUSPENDED = 'suspended',
}

export enum TaxType {
  RESPONSABLE_INSCRIPTO = 'responsable_inscripto',
  MONOTRIBUTISTA = 'monotributista',
  EXENTO = 'exento',
}

export enum ShopCategory {
  PETSHOP = 'petshop',
  FORRAJERIA = 'forrajeria',
  VETERINARIA = 'veterinaria',
  PELUQUERIA = 'peluqueria',
  SERVICIOS = 'servicios',
  DISTRIBUIDOR = 'distribuidor',
}

@Entity('shops')
export class Shop {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column()
  address: string;

  @Column({ nullable: true })
  province: string;

  @Column({ nullable: true })
  city: string;

  @Column({ length: 10 })
  postalCode: string;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  latitude: number;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  longitude: number;

  @Column({
    type: 'enum',
    enum: ShopType,
  })
  type: ShopType;

  @Column({
    type: 'enum',
    enum: ShopCategory,
    nullable: true,
  })
  category: ShopCategory;

  @Column({
    type: 'enum',
    enum: ShopStatus,
    default: ShopStatus.PENDING_PAYMENT,
  })
  status: ShopStatus;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  email: string;

  @Column({ nullable: true })
  website: string;

  // Horarios de atención (JSON) - soporta múltiples turnos por día
  @Column({ type: 'jsonb', nullable: true })
  schedule: {
    monday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
    tuesday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
    wednesday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
    thursday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
    friday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
    saturday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
    sunday?: { shifts: { open: string; close: string }[] } | { open: string; close: string };
  };

  @Column({ nullable: true })
  logo: string;

  @Column({ nullable: true })
  banner: string;

  // Banner promocional (solo para plan wholesaler - máximo 1 banner)
  @Column({ type: 'jsonb', nullable: true })
  promotionalBanner: {
    title: string;
    subtitle: string;
    imageUrl: string;
    isActive: boolean;
    createdAt: string;
  };

  // Datos fiscales
  @Column({ type: 'varchar', length: 255, nullable: true })
  businessName: string; // Razón social

  @Column({ type: 'varchar', length: 11, nullable: true })
  cuit: string; // CUIT (11 dígitos sin guiones)

  @Column({
    type: 'enum',
    enum: TaxType,
    nullable: true,
  })
  taxType: TaxType; // Tipo de contribuyente

  @Column({ type: 'varchar', length: 255, nullable: true })
  fiscalAddress: string; // Domicilio fiscal

  // Datos bancarios para recibir pagos (múltiples cuentas)
  @Column({ type: 'jsonb', nullable: true, default: '[]' })
  bankAccounts: {
    id: string;
    bankName: string;
    bankAccount: string; // CBU/CVU
    bankAlias: string;
    accountHolder: string;
    isDefault: boolean;
  }[];

  // Campos legacy (retrocompatibilidad) - usar bankAccounts en su lugar
  @Column({ type: 'varchar', length: 255, nullable: true })
  bankAccount: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  bankAlias: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  accountHolder: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  bankName: string;

  // Código de autorización para distribuidores
  @Column({ type: 'varchar', length: 20, nullable: true })
  distributorCode: string;

  // Ingresos Brutos
  @Column({ type: 'varchar', length: 50, nullable: true })
  iibb: string;

  // Convenio Multilateral
  @Column({ default: false })
  convenioMultilateral: boolean;

  @Column({ default: true })
  isActive: boolean;

  // Contador de clicks/visitas al perfil de la tienda
  @Column({ type: 'int', default: 0 })
  clickCount: number;

  // Código único de tienda (generado al pagar suscripción)
  @Column({ type: 'varchar', length: 10, nullable: true, unique: true })
  shopCode: string;

  // Características del plan de suscripción
  @Column({ default: false })
  isHighlighted: boolean; // Destacado en mapa (plan advanced/premium)

  @Column({ default: false })
  hasSearchPriority: boolean; // Prioridad en búsqueda (plan advanced/premium)

  @Column({ default: false })
  hasAdvancedStats: boolean; // Estadísticas avanzadas (plan advanced/premium)

  // Plan actual de la tienda (para referencia rápida)
  @Column({ type: 'varchar', length: 20, nullable: true })
  subscriptionPlan: string;

  // Acceso gratuito (admin puede activar para que la tienda no requiera suscripción)
  @Column({ default: false })
  isFreeAccess: boolean;

  // Relaciones
  @ManyToOne(() => User, (user) => user.shops)
  owner: User;

  @OneToMany(() => Product, (product) => product.shop)
  products: Product[];

  @OneToMany(() => Review, (review) => review.shop)
  reviews: Review[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
