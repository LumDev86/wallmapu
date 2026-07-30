import { useQuery } from "@tanstack/react-query";
import { analyticsAPI } from "@/services/api";

export function useDashboardMetrics() {
  return useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: () => analyticsAPI.getDashboard(),
    refetchInterval: 60000, // Refetch every minute
  });
}

export function useUserStats() {
  return useQuery({
    queryKey: ['user-stats'],
    queryFn: () => analyticsAPI.getUserStats(),
  });
}

export function useUserRegistrationTrend(days: number = 30) {
  return useQuery({
    queryKey: ['user-registration-trend', days],
    queryFn: () => analyticsAPI.getUserRegistrationTrend(days),
  });
}

export function useSubscriptionTrend(days: number = 30) {
  return useQuery({
    queryKey: ['subscription-trend', days],
    queryFn: () => analyticsAPI.getSubscriptionTrend(days),
  });
}

export function useUsersByProvince() {
  return useQuery({
    queryKey: ['users-by-province'],
    queryFn: () => analyticsAPI.getUsersByProvince(),
  });
}
