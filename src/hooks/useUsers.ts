import { useQuery } from "@tanstack/react-query";
import { usersAPI } from "@/services/api";

interface UseUsersFilters {
  search?: string;
  role?: string;
  province?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export function useUsers(filters: UseUsersFilters) {
  return useQuery({
    queryKey: ['users', filters],
    queryFn: () => usersAPI.getAll(filters),
  });
}

export function useUser(id: string | null) {
  return useQuery({
    queryKey: ['user', id],
    queryFn: () => usersAPI.getById(id!),
    enabled: !!id,
  });
}
