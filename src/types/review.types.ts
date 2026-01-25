export interface ReviewUser {
  id: string;
  name: string;
  photo?: string;
}

export interface Review {
  id: string;
  rating: number;
  comment?: string;
  user: ReviewUser;
  shopId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewListResponse {
  data: Review[];
  total: number;
  averageRating: number;
  ratingDistribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
}

export interface CreateReviewRequest {
  shopId: string;
  rating: number;
  comment?: string;
}

export interface UpdateReviewRequest {
  rating?: number;
  comment?: string;
}
