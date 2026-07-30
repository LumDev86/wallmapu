// Base API URL
const API_URL = import.meta.env.VITE_API_URL;

// Tipos
export interface UserShop {
  id: string;
  name: string;
  shopCode?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'admin' | 'client' | 'retailer' | 'wholesaler';
  province?: string;
  city?: string;
  address?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  shops?: UserShop[];
}

export interface Subscription {
  id: string;
  userId: string;
  plan: 'retailer' | 'wholesaler' | 'basic' | 'advanced' | 'premium' | 'superpremium';
  status: 'pending' | 'active' | 'cancelled' | 'expired' | 'paused' | 'failed';
  amount: number;
  startDate?: string;
  lastPaymentDate?: string;
  nextPaymentDate?: string;
  autoRenew: boolean;
  createdAt: string;
  updatedAt: string;
  user?: User;
}

export interface Ticket {
  id: string;
  userId: string;
  subject: string;
  message: string;
  category: 'billing' | 'technical' | 'account' | 'general' | 'feature_request';
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  user?: User;
  messages?: TicketMessage[];
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string;
  message: string;
  isAdminReply: boolean;
  createdAt: string;
  sender?: User;
}

export interface DashboardMetrics {
  users: {
    total: number;
    active: number;
    inactive: number;
    newToday: number;
    new7Days: number;
    new30Days: number;
    byRole: {
      clients: number;
      retailers: number;
      wholesalers: number;
    };
  };
  subscriptions: {
    total: number;
    active: number;
    pending: number;
    cancelled: number;
    usersWithActiveSubscription: number;
  };
}

export interface TicketStats {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
  openAndInProgress: number;
}

export interface SubscriptionStats {
  total: number;
  byStatus: {
    active: number;
    pending: number;
    cancelled: number;
    expired: number;
  };
  byPlan: {
    retailer: number;
    wholesaler: number;
    basic: number;
    advanced: number;
    premium: number;
  };
  revenue: {
    monthlyProjected: number;
    currency: string;
  };
  renewalRate: string;
  activeWithAutoRenew: number;
}

export interface ShopRanking {
  id: string;
  name: string;
  shopCode?: string;
  type: 'retailer' | 'wholesaler';
  clickCount: number;
  province?: string;
  city?: string;
  owner: {
    id: string;
    name: string;
    email: string;
  };
}

export interface Shop {
  id: string;
  name: string;
  shopCode?: string;
  address: string;
  province?: string;
  city?: string;
  type: 'retailer' | 'wholesaler';
  status: string;
  logo?: string;
  isFreeAccess?: boolean;
  subscriptionPlan?: string;
  clickCount?: number;
  createdAt?: string;
  owner?: { id: string; name: string; email: string };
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
  status: 'pending_review' | 'active' | 'rejected' | 'inactive';
  placement: 'home' | 'map' | 'both';
  linkUrl?: string;
  priority: number;
  requestMessage?: string;
  rejectedReason?: string;
  userId: string;
  shopId: string;
  targetLocations: TargetLocation[];
  targetAudience?: 'all' | 'client' | 'retailer';
  displayDuration?: number;
  createdAt: string;
  updatedAt: string;
  user?: User;
  shop?: Shop;
}

export interface BannerStats {
  total: number;
  pending: number;
  active: number;
  rejected: number;
  inactive: number;
}

// Helper para obtener el token
const getToken = (): string | null => {
  const adminData = localStorage.getItem('crm_admin');
  if (adminData) {
    try {
      const admin = JSON.parse(adminData);
      return admin.token || null;
    } catch {
      return null;
    }
  }
  return null;
};

// Helper para hacer peticiones
async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('crm_admin');
      window.location.href = '/login';
      throw new Error('Sesion expirada');
    }
    if (response.status === 403) {
      throw new Error('No tienes permisos para realizar esta acción. Verifica que tu cuenta sea administrador.');
    }
    const error = await response.json().catch(() => ({ message: 'Error desconocido' }));
    const message = Array.isArray(error.message) ? error.message.join(', ') : error.message;
    throw new Error(message || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

// ============= AUTH =============
export const authAPI = {
  login: async (email: string, password: string): Promise<{ token: string; user: User }> => {
    return fetchAPI('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  register: async (data: {
    email: string;
    password: string;
    name: string;
    phone: string;
    role: string;
    province?: string;
    city?: string;
    address?: string;
  }): Promise<{ user: User }> => {
    return fetchAPI('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  me: async (): Promise<User> => {
    return fetchAPI('/auth/me');
  },
};

// ============= USERS =============
export const usersAPI = {
  getAll: async (filters?: {
    search?: string;
    role?: string;
    province?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ data: User[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.role) params.append('role', filters.role);
    if (filters?.province) params.append('province', filters.province);
    if (filters?.isActive !== undefined) params.append('isActive', String(filters.isActive));
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/users/crm/list?${params}`);
  },

  getById: async (id: string): Promise<User> => {
    return fetchAPI(`/users/${id}`);
  },

  delete: async (id: string): Promise<{ message: string }> => {
    return fetchAPI(`/users/${id}`, {
      method: 'DELETE',
    });
  },
};

// ============= TICKETS =============
export const ticketsAPI = {
  getAll: async (filters?: {
    search?: string;
    status?: string;
    priority?: string;
    category?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Ticket[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.priority) params.append('priority', filters.priority);
    if (filters?.category) params.append('category', filters.category);
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/tickets/crm/list?${params}`);
  },

  getById: async (id: string): Promise<Ticket> => {
    return fetchAPI(`/tickets/${id}`);
  },

  replyToTicket: async (id: string, message: string): Promise<{ message: string; reply: TicketMessage }> => {
    return fetchAPI(`/tickets/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  updateStatus: async (id: string, status: string): Promise<{ message: string; ticket: Ticket }> => {
    return fetchAPI(`/tickets/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  getStats: async (): Promise<TicketStats> => {
    return fetchAPI('/tickets/stats');
  },
};

// ============= SUBSCRIPTIONS =============
export const subscriptionsAPI = {
  getAll: async (filters?: {
    search?: string;
    status?: string;
    plan?: string;
    userId?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Subscription[]; meta: any }> => {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.plan) params.append('plan', filters.plan);
    if (filters?.userId) params.append('userId', filters.userId);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/subscriptions?${params}`);
  },

  getStats: async (): Promise<SubscriptionStats> => {
    return fetchAPI('/subscriptions/stats');
  },

  activate: async (id: string, plan?: string): Promise<{ message: string; subscriptionId: string; plan: string }> => {
    return fetchAPI(`/subscriptions/${id}/activate`, {
      method: 'PATCH',
      body: JSON.stringify(plan ? { plan } : {}),
    });
  },

  changePlan: async (id: string, plan: string): Promise<{ message: string; subscriptionId: string; oldPlan: string; newPlan: string; newAmount: number }> => {
    return fetchAPI(`/subscriptions/${id}/change-plan`, {
      method: 'PATCH',
      body: JSON.stringify({ plan }),
    });
  },

  adminCancel: async (id: string): Promise<{ message: string; subscriptionId: string }> => {
    return fetchAPI(`/subscriptions/${id}/admin-cancel`, {
      method: 'PATCH',
    });
  },

  reactivate: async (id: string, plan?: string): Promise<{ message: string; subscriptionId: string; plan: string }> => {
    return fetchAPI(`/subscriptions/${id}/reactivate`, {
      method: 'PATCH',
      body: JSON.stringify(plan ? { plan } : {}),
    });
  },

  generateShopCodes: async (): Promise<{
    message: string;
    generated: number;
    shops: { id: string; name: string; shopCode: string }[];
  }> => {
    return fetchAPI('/subscriptions/generate-shop-codes', {
      method: 'POST',
    });
  },
};

// ============= ANALYTICS =============
export const analyticsAPI = {
  getDashboard: async (): Promise<DashboardMetrics> => {
    return fetchAPI('/analytics/dashboard');
  },

  getUserStats: async (): Promise<{ usersByRole: any[]; usersWithSubscription: any[] }> => {
    return fetchAPI('/analytics/users/stats');
  },

  getUserRegistrationTrend: async (days: number = 30): Promise<{ period: string; data: any[] }> => {
    return fetchAPI(`/analytics/users/registration-trend?days=${days}`);
  },

  getSubscriptionTrend: async (days: number = 30): Promise<{ period: string; data: any[] }> => {
    return fetchAPI(`/analytics/subscriptions/trend?days=${days}`);
  },

  getUsersByProvince: async (): Promise<any[]> => {
    return fetchAPI('/analytics/users/by-province');
  },
getShopsRankingByClicks: async (limit: number = 10): Promise<ShopRanking[]> => {    return fetchAPI(`/analytics/shops/ranking-by-clicks?limit=${limit}`);  },
};

// ============= REPORTS =============
export const reportsAPI = {
  downloadUsersReport: async (filters?: { role?: string; province?: string }) => {
    const token = getToken();
    const params = new URLSearchParams();
    if (filters?.role) params.append('role', filters.role);
    if (filters?.province) params.append('province', filters.province);

    const response = await fetch(`${API_URL}/reports/users?${params}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('Error al descargar el reporte');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-usuarios-${new Date().getTime()}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  downloadSubscriptionsReport: async (filters?: {
    status?: string;
    plan?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    const token = getToken();
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.plan) params.append('plan', filters.plan);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);

    const response = await fetch(`${API_URL}/reports/subscriptions?${params}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('Error al descargar el reporte');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-suscripciones-${new Date().getTime()}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  downloadTicketsReport: async (filters?: {
    status?: string;
    priority?: string;
    category?: string;
  }) => {
    const token = getToken();
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.priority) params.append('priority', filters.priority);
    if (filters?.category) params.append('category', filters.category);

    const response = await fetch(`${API_URL}/reports/tickets?${params}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('Error al descargar el reporte');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-tickets-${new Date().getTime()}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  downloadAnalyticsReport: async () => {
    const token = getToken();

    const response = await fetch(`${API_URL}/reports/analytics`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('Error al descargar el reporte');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-analiticas-${new Date().getTime()}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};

// ============= BANNERS =============
export interface CreateBannerData {
  title: string;
  description?: string;
  imageUrl: string;
  linkUrl?: string;
  priority?: number;
  displayDuration?: number;
  placement?: 'home' | 'map' | 'both';
  targetAudience?: 'all' | 'client' | 'retailer';
  shopId?: string;
  targetLocations: TargetLocation[];
}

export const bannersAPI = {
  getAll: async (filters?: {
    status?: string;
    search?: string;
    placement?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Banner[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.search) params.append('search', filters.search);
    if (filters?.placement) params.append('placement', filters.placement);
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/banners?${params}`);
  },

  getById: async (id: string): Promise<Banner> => {
    return fetchAPI(`/banners/${id}`);
  },

  getStats: async (): Promise<BannerStats> => {
    return fetchAPI('/banners/stats');
  },

  create: async (data: CreateBannerData): Promise<{ message: string; banner: Banner }> => {
    return fetchAPI('/banners', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: Partial<Omit<CreateBannerData, 'shopId'>> & { imageUrl?: string }): Promise<{ message: string; banner: Banner }> => {
    return fetchAPI(`/banners/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  approve: async (id: string, data: {
    imageUrl: string;
    linkUrl?: string;
    priority?: number;
    targetLocations?: TargetLocation[];
  }): Promise<{ message: string; banner: Banner }> => {
    return fetchAPI(`/banners/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  reject: async (id: string, reason: string): Promise<{ message: string; banner: Banner }> => {
    return fetchAPI(`/banners/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },

  deactivate: async (id: string): Promise<{ message: string; banner: Banner }> => {
    return fetchAPI(`/banners/${id}/deactivate`, {
      method: 'PATCH',
    });
  },

  delete: async (id: string): Promise<{ message: string }> => {
    return fetchAPI(`/banners/${id}`, {
      method: 'DELETE',
    });
  },
};

// ============= ORDERS (admin) =============
export const ordersAPI = {
  getAll: async (filters?: {
    search?: string;
    status?: string;
    fulfillmentStatus?: string;
    shopId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.fulfillmentStatus) params.append('fulfillmentStatus', filters.fulfillmentStatus);
    if (filters?.shopId) params.append('shopId', filters.shopId);
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/orders/admin?${params}`);
  },
};

// ============= SHOPS (para selector en banners) =============
export const shopsAPI = {
  getAll: async (filters?: {
    search?: string;
    type?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Shop[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.type) params.append('type', filters.type);
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/shops?${params}`);
  },

  getAllAdmin: async (filters?: {
    search?: string;
    type?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Shop[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.type) params.append('type', filters.type);
    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));

    return fetchAPI(`/shops/admin/all?${params}`);
  },

  toggleFreeAccess: async (id: string, isFreeAccess: boolean): Promise<{ message: string; shop: Shop }> => {
    return fetchAPI(`/shops/${id}/free-access`, {
      method: 'PATCH',
      body: JSON.stringify({ isFreeAccess }),
    });
  },

  delete: async (id: string): Promise<{ message: string }> => {
    return fetchAPI(`/shops/${id}`, {
      method: 'DELETE',
    });
  },
};

// ============= CATEGORIES =============
export interface Category {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  image?: string;
  order: number;
  isActive: boolean;
  parentId?: string | null;
  parent?: Category;
  subcategories?: Category[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryData {
  name: string;
  description?: string;
  icon?: string;
  image?: string;
  order?: number;
  parentId?: string;
}

export interface UpdateCategoryData {
  name?: string;
  description?: string;
  icon?: string;
  image?: string;
  order?: number;
  isActive?: boolean;
  parentId?: string | null;
}

export const categoriesAPI = {
  getAll: async (): Promise<{ total: number; categories: Category[] }> => {
    return fetchAPI('/categories/admin/all');
  },

  getById: async (id: string): Promise<Category> => {
    return fetchAPI(`/categories/${id}`);
  },

  create: async (data: CreateCategoryData): Promise<{ message: string; category: Category }> => {
    return fetchAPI('/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: UpdateCategoryData): Promise<{ message: string; category: Category }> => {
    return fetchAPI(`/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string): Promise<{ message: string }> => {
    return fetchAPI(`/categories/${id}`, {
      method: 'DELETE',
    });
  },
};
