import { useQuery } from '@tanstack/react-query';
import { analyticsAPI, ShopRanking } from '@/services/api';

export function useShopsRanking(limit: number = 10) {
  return useQuery<ShopRanking[], Error>({
    queryKey: ['shops-ranking', limit],
    queryFn: () => analyticsAPI.getShopsRankingByClicks(limit),
    refetchInterval: 30000, // Auto-refresh cada 30 segundos
    refetchOnWindowFocus: true, // Refresh cuando vuelves a la pestaña
  });
}
