export type SubscriptionPlan = 'basic' | 'advanced' | 'premium' | 'superpremium' | 'retailer' | 'wholesaler';

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'cancelled' | 'failed';

export type BillingCycle = 'monthly' | 'quarterly' | 'semestral';

export interface Subscription {
  id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  startDate: string;
  endDate?: string;
  amount: number;
  billingCycle: BillingCycle;
  autoRenew: boolean;
  lastPaymentDate?: string;
  nextPaymentDate?: string;
  shopId: string;
  initPoint?: string; // URL de pago de Mercado Pago (camelCase)
  init_point?: string; // URL de pago de Mercado Pago (snake_case del backend)
  failedPaymentAttempts: number;
  canRetryPayment: boolean;
  attemptsRemaining: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSubscriptionRequest {
  plan: SubscriptionPlan;
  shopId: string;
  billingCycle?: BillingCycle;
  autoRenew?: boolean;
  launchInstallments?: boolean;
}

export interface PaymentStatusResponse {
  subscription: Subscription;
  status: SubscriptionStatus;
  canRetryPayment: boolean;
  attemptsRemaining: number;
  message: string;
}

export interface SubscriptionStats {
  total: number;
  active: number;
  pending: number;
  failed: number;
  expired: number;
  cancelled: number;
}

export interface SubscriptionPlanConfig {
  id: string; // slug
  name: string;
  price: number;
  quarterlyPrice?: number | null;
  semestralPrice?: number | null;
  semestralInstallmentPrice?: number | null;
  currency: string;
  description?: string;
  features: string[];
  targetRole: string;
  maxProducts?: number;
  maxImages?: number;
  hasAnalytics?: boolean;
  hasBanners?: boolean;
  hasHighlight?: boolean;
  hasSearchPriority?: boolean;
  recommended?: boolean;
  displayOrder?: number;
}
