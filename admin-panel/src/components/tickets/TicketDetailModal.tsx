import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Ticket } from "@/services/api";
import { StatusBadge, PriorityBadge, CategoryBadge } from "@/components/badges/TicketBadges";
import { Badge } from "@/components/ui/badge";
import { Send, Loader2 } from "lucide-react";
import { useTicket, useReplyToTicket, useUpdateTicketStatus } from "@/hooks/useTickets";

interface TicketDetailModalProps {
  ticket: Ticket | null;
  onClose: () => void;
}

export function TicketDetailModal({ ticket, onClose }: TicketDetailModalProps) {
  const [replyMessage, setReplyMessage] = useState("");
  const [newStatus, setNewStatus] = useState(ticket?.status || "");

  const { data: ticketDetails } = useTicket(ticket?.id || null);
  const replyMutation = useReplyToTicket();
  const updateStatusMutation = useUpdateTicketStatus();

  const handleSendReply = () => {
    if (!replyMessage.trim() || !ticket) return;
    replyMutation.mutate({ id: ticket.id, message: replyMessage }, {
      onSuccess: () => setReplyMessage("")
    });
  };

  const handleStatusUpdate = () => {
    if (!ticket || !newStatus) return;
    updateStatusMutation.mutate({ id: ticket.id, status: newStatus });
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Dialog open={!!ticket} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-8">{ticket?.subject}</DialogTitle>
          <DialogDescription>Ticket #{ticket?.id.substring(0, 8)}</DialogDescription>
        </DialogHeader>
        {ticketDetails && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-lg bg-secondary p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                {ticketDetails.user?.name?.charAt(0) || "?"}
              </div>
              <div className="flex-1">
                <p className="font-medium text-card-foreground">{ticketDetails.user?.name}</p>
                <p className="text-sm text-muted-foreground">{ticketDetails.user?.email}</p>
              </div>
              <div className="flex gap-2">
                <PriorityBadge priority={ticketDetails.priority} />
                <CategoryBadge category={ticketDetails.category} />
              </div>
            </div>

            <div className="rounded-lg border border-border p-4">
              <p className="text-sm text-muted-foreground mb-2">{formatDate(ticketDetails.createdAt)}</p>
              <p className="text-card-foreground">{ticketDetails.message}</p>
            </div>

            {ticketDetails.messages && ticketDetails.messages.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm font-medium">Respuestas:</p>
                {ticketDetails.messages.map((msg) => (
                  <div key={msg.id} className={`rounded-lg border p-3 ${msg.isAdminReply ? 'bg-primary/5 border-primary/20' : ''}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <p className="text-xs font-medium">{msg.sender?.name}</p>
                      {msg.isAdminReply && <Badge variant="secondary">Admin</Badge>}
                      <p className="text-xs text-muted-foreground ml-auto">{formatDate(msg.createdAt)}</p>
                    </div>
                    <p className="text-sm">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-foreground">Estado:</span>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Abierto</SelectItem>
                  <SelectItem value="in_progress">En progreso</SelectItem>
                  <SelectItem value="resolved">Resuelto</SelectItem>
                  <SelectItem value="closed">Cerrado</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" onClick={handleStatusUpdate} disabled={updateStatusMutation.isPending}>
                {updateStatusMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Actualizar"}
              </Button>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Responder</label>
              <Textarea
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Escribe tu respuesta..."
                rows={4}
              />
              <div className="flex justify-end">
                <Button onClick={handleSendReply} disabled={!replyMessage.trim() || replyMutation.isPending}>
                  {replyMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  Enviar respuesta
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
