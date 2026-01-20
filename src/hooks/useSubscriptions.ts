import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { subscriptionsAPI } from "@/services/api";
import { toast } from "@/hooks/use-toast";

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

export function useActivateSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => subscriptionsAPI.activate(id),
    onSuccess: () => {
      toast({
        title: "Suscripción activada",
        description: "La suscripción ha sido activada exitosamente"
      });
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['subscription-stats'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    },
  });
}
