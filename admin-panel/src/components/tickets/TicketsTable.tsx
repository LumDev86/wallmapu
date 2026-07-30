import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Ticket } from "@/services/api";
import { StatusBadge, PriorityBadge, CategoryBadge } from "@/components/badges/TicketBadges";
import { MessageCircle, Clock, Loader2, Filter } from "lucide-react";

interface TicketsTableProps {
  tickets: Ticket[];
  isLoading: boolean;
  onViewTicket: (ticket: Ticket) => void;
}

export function TicketsTable({ tickets, isLoading, onViewTicket }: TicketsTableProps) {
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
    <div className="rounded-xl border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ticket</TableHead>
            <TableHead>Usuario</TableHead>
            <TableHead>Categoría</TableHead>
            <TableHead>Prioridad</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Fecha</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={7} className="py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin mx-auto" />
              </TableCell>
            </TableRow>
          ) : tickets.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="py-12 text-center">
                <div className="flex flex-col items-center gap-2">
                  <Filter className="h-8 w-8 text-muted-foreground/50" />
                  <p className="text-muted-foreground">No se encontraron tickets</p>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            tickets.map((ticket) => (
              <TableRow key={ticket.id} className="group">
                <TableCell>
                  <div>
                    <p className="font-medium text-card-foreground line-clamp-1">{ticket.subject}</p>
                    <p className="text-xs text-muted-foreground">#{ticket.id.substring(0, 8)}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                      {ticket.user?.name?.charAt(0) || "?"}
                    </div>
                    <span className="text-sm text-card-foreground">{ticket.user?.name || "N/A"}</span>
                  </div>
                </TableCell>
                <TableCell><CategoryBadge category={ticket.category} /></TableCell>
                <TableCell><PriorityBadge priority={ticket.priority} /></TableCell>
                <TableCell><StatusBadge status={ticket.status} /></TableCell>
                <TableCell>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDate(ticket.createdAt)}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onViewTicket(ticket)}
                    className="opacity-0 group-hover:opacity-100"
                  >
                    <MessageCircle className="mr-1 h-4 w-4" />
                    Ver
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
