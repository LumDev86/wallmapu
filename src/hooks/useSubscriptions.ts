import { useQuery } from "@tanstack/react-query";
import { subscriptionsAPI } from "@/services/api";

interface UseSubscriptionsFilters {
  search?: string;
  status?: string;
  plan?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export function useSubscriptions(filters: UseSubscriptionsFilters) {
  return useQuery({
    queryKey: ['subscriptions', filters],
    queryFn: () => subscriptionsAPI.getAll(filters),
  });
}

export function useSubscriptionStats() {
  return useQuery({
    queryKey: ['subscription-stats'],
    queryFn: () => subscriptionsAPI.getStats(),
  });
}
