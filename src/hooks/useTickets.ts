import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ticketsAPI } from "@/services/api";
import { toast } from "@/hooks/use-toast";

interface UseTicketsFilters {
  search?: string;
  status?: string;
  priority?: string;
  category?: string;
  page?: number;
  limit?: number;
}

export function useTickets(filters: UseTicketsFilters) {
  return useQuery({
    queryKey: ['tickets', filters],
    queryFn: () => ticketsAPI.getAll(filters),
  });
}

export function useTicket(id: string | null) {
  return useQuery({
    queryKey: ['ticket', id],
    queryFn: () => ticketsAPI.getById(id!),
    enabled: !!id,
  });
}

export function useTicketStats() {
  return useQuery({
    queryKey: ['ticket-stats'],
    queryFn: () => ticketsAPI.getStats(),
  });
}

export function useReplyToTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      ticketsAPI.replyToTicket(id, message),
    onSuccess: (_, variables) => {
      toast({
        title: "Respuesta enviada",
        description: "El mensaje ha sido enviado al usuario"
      });
      queryClient.invalidateQueries({ queryKey: ['ticket', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    },
  });
}

export function useUpdateTicketStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      ticketsAPI.updateStatus(id, status),
    onSuccess: (_, variables) => {
      toast({
        title: "Estado actualizado",
        description: "El estado del ticket ha sido actualizado"
      });
      queryClient.invalidateQueries({ queryKey: ['ticket', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    },
  });
}
