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

export interface TargetLocation {
  province: string;
  city: string;
}

export interface Banner {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  status: BannerStatus;
  placement?: BannerPlacement;
  linkUrl?: string;
  priority: number;
  displayDuration?: number;
  requestMessage?: string;
  rejectedReason?: string;
  userId: string;
  shopId: string;
  targetLocations: TargetLocation[];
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
