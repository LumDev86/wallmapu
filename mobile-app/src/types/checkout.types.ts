export type DeliveryType = 'delivery' | 'pickup';
export type PaymentMethod = 'transferencia' | 'efectivo';

export interface CheckoutWhatsappDto {
  deliveryType: DeliveryType;
  paymentMethod: PaymentMethod;
  deliveryAddress?: string;
  deliveryCity?: string;
  deliveryProvince?: string;
  deliveryBarrio?: string;
  deliveryPhone?: string;
  notes?: string;
  selectedBankAccountId?: string;
}

export interface ShopWhatsappInfo {
  shopId: string;
  shopName: string;
  shopPhone: string;
  whatsappUrl: string;
  orderId: string;
  orderTotal: number;
  itemCount: number;
}

export interface WhatsappCheckoutResponse {
  shops: ShopWhatsappInfo[];
  totalOrders: number;
  message: string;
}
