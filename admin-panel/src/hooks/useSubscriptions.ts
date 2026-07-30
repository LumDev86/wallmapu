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

type SubscriptionPlan = 'basic' | 'advanced' | 'premium' | 'superpremium' | 'retailer' | 'wholesaler';

const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  basic: 'Básico',
  advanced: 'Premium',
  premium: 'Superpremium',
  superpremium: 'Superpremium',
  retailer: 'Minorista',
  wholesaler: 'Mayorista',
};

export function useActivateSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, plan }: { id: string; plan?: SubscriptionPlan }) =>
      subscriptionsAPI.activate(id, plan),
    onSuccess: (data) => {
      const planLabel = PLAN_LABELS[data.plan as SubscriptionPlan] || data.plan;
      toast({
        title: "Suscripción activada",
        description: `La suscripción ha sido activada como Plan ${planLabel}`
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

export function useChangePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: string }) =>
      subscriptionsAPI.changePlan(id, plan),
    onSuccess: (data) => {
      const planLabel = PLAN_LABELS[data.newPlan as SubscriptionPlan] || data.newPlan;
      toast({
        title: "Plan actualizado",
        description: `El plan ha sido cambiado a ${planLabel}`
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

export function useAdminCancelSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => subscriptionsAPI.adminCancel(id),
    onSuccess: () => {
      toast({
        title: "Suscripción cancelada",
        description: "La suscripción ha sido cancelada y las tiendas suspendidas"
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

export function useReactivateSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, plan }: { id: string; plan?: string }) =>
      subscriptionsAPI.reactivate(id, plan),
    onSuccess: (data) => {
      const planLabel = PLAN_LABELS[data.plan as SubscriptionPlan] || data.plan;
      toast({
        title: "Suscripción reactivada",
        description: `La suscripción ha sido reactivada como Plan ${planLabel}`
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
