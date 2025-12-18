import { useQuery } from '@tanstack/react-query';
import { analyticsAPI, ShopRanking } from '@/services/api';

export function useShopsRanking(limit: number = 10) {
  return useQuery<ShopRanking[], Error>({
    queryKey: ['shops-ranking', limit],
    queryFn: () => analyticsAPI.getShopsRankingByClicks(limit),
  });
}
