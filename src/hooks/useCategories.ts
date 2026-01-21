import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { categoriesAPI, CreateCategoryData, UpdateCategoryData } from "@/services/api";
import { toast } from "@/hooks/use-toast";

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesAPI.getAll(),
  });
}

export function useCategory(id: string) {
  return useQuery({
    queryKey: ['category', id],
    queryFn: () => categoriesAPI.getById(id),
    enabled: !!id,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCategoryData) => categoriesAPI.create(data),
    onSuccess: () => {
      toast({
        title: "Categoría creada",
        description: "La categoría ha sido creada exitosamente"
      });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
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

export function useUpdateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCategoryData }) =>
      categoriesAPI.update(id, data),
    onSuccess: () => {
      toast({
        title: "Categoría actualizada",
        description: "La categoría ha sido actualizada exitosamente"
      });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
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

export function useDeleteCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => categoriesAPI.delete(id),
    onSuccess: () => {
      toast({
        title: "Categoría eliminada",
        description: "La categoría ha sido eliminada exitosamente"
      });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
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
