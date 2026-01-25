export enum BannerStatus {
  PENDING_REVIEW = 'pending_review',
  ACTIVE = 'active',
  REJECTED = 'rejected',
  INACTIVE = 'inactive',
}

export interface Banner {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  status: BannerStatus;
  linkUrl?: string;
  priority: number;
  requestMessage?: string;
  rejectedReason?: string;
  userId: string;
  shopId: string;
  createdAt: string;
  updatedAt: string;
  shop?: {
    id: string;
    name: string;
    logo?: string;
  };
}

export interface RequestBannerData {
  title: string;
  description?: string;
  requestMessage?: string;
  image?: {
    uri: string;
    type?: string;
    name?: string;
  };
}

export interface BannerRequestResponse {
  message: string;
  banner: Banner;
}
