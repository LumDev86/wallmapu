import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { bannersAPI, shopsAPI, type CreateBannerData } from "@/services/api";
import { toast } from "@/hooks/use-toast";

interface UseBannersFilters {
  status?: string;
  search?: string;
  placement?: string;
  page?: number;
  limit?: number;
}

// Hook para listar banners con filtros
export function useBanners(filters: UseBannersFilters) {
  return useQuery({
    queryKey: ['banners', filters],
    queryFn: () => bannersAPI.getAll(filters),
  });
}

// Hook para obtener un banner específico
export function useBanner(id: string | null) {
  return useQuery({
    queryKey: ['banner', id],
    queryFn: () => bannersAPI.getById(id!),
    enabled: !!id,
  });
}

// Hook para obtener estadísticas de banners
export function useBannerStats() {
  return useQuery({
    queryKey: ['banner-stats'],
    queryFn: () => bannersAPI.getStats(),
  });
}

// Hook para listar tiendas (selector en crear banner)
export function useShops(search?: string) {
  return useQuery({
    queryKey: ['shops', search],
    queryFn: () => shopsAPI.getAll({ search, limit: 50 }),
  });
}

// Hook para crear un banner (admin)
export function useCreateBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateBannerData) => bannersAPI.create(data),
    onSuccess: () => {
      toast({
        title: "Banner creado",
        description: "El banner ha sido creado y está activo"
      });
      queryClient.invalidateQueries({ queryKey: ['banners'] });
      queryClient.invalidateQueries({ queryKey: ['banner-stats'] });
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

// Hook para actualizar un banner (admin)
export function useUpdateBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, any> }) =>
      bannersAPI.update(id, data),
    onSuccess: () => {
      toast({
        title: "Banner actualizado",
        description: "El banner ha sido actualizado exitosamente"
      });
      queryClient.invalidateQueries({ queryKey: ['banners'] });
      queryClient.invalidateQueries({ queryKey: ['banner-stats'] });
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

// Hook para aprobar un banner
export function useApproveBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { imageUrl: string; linkUrl?: string; priority?: number } }) =>
      bannersAPI.approve(id, data),
    onSuccess: () => {
      toast({
        title: "Banner aprobado",
        description: "El banner ha sido aprobado y está activo"
      });
      queryClient.invalidateQueries({ queryKey: ['banners'] });
      queryClient.invalidateQueries({ queryKey: ['banner-stats'] });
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

// Hook para rechazar un banner
export function useRejectBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      bannersAPI.reject(id, reason),
    onSuccess: () => {
      toast({
        title: "Banner rechazado",
        description: "El banner ha sido rechazado"
      });
      queryClient.invalidateQueries({ queryKey: ['banners'] });
      queryClient.invalidateQueries({ queryKey: ['banner-stats'] });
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

// Hook para desactivar un banner
export function useDeactivateBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => bannersAPI.deactivate(id),
    onSuccess: () => {
      toast({
        title: "Banner desactivado",
        description: "El banner ha sido desactivado"
      });
      queryClient.invalidateQueries({ queryKey: ['banners'] });
      queryClient.invalidateQueries({ queryKey: ['banner-stats'] });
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

// Hook para eliminar un banner
export function useDeleteBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => bannersAPI.delete(id),
    onSuccess: () => {
      toast({
        title: "Banner eliminado",
        description: "El banner ha sido eliminado"
      });
      queryClient.invalidateQueries({ queryKey: ['banners'] });
      queryClient.invalidateQueries({ queryKey: ['banner-stats'] });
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
