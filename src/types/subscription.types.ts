export type SubscriptionPlan = 'basic' | 'advanced' | 'premium' | 'retailer' | 'wholesaler';

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'cancelled' | 'failed';

export type BillingCycle = 'monthly' | 'quarterly';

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
