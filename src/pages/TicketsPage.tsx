import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTickets } from "@/hooks/useTickets";
import { Ticket } from "@/services/api";
import { TicketFilters } from "@/components/tickets/TicketFilters";
import { TicketsTable } from "@/components/tickets/TicketsTable";
import { TicketDetailModal } from "@/components/tickets/TicketDetailModal";

const ITEMS_PER_PAGE = 10;

export default function TicketsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const { data, isLoading } = useTickets({
    search: search || undefined,
    status: statusFilter && statusFilter !== "all" ? statusFilter : undefined,
    priority: priorityFilter && priorityFilter !== "all" ? priorityFilter : undefined,
    category: categoryFilter && categoryFilter !== "all" ? categoryFilter : undefined,
    page: currentPage,
    limit: ITEMS_PER_PAGE,
  });

  const tickets = data?.data || [];
  const totalPages = data?.pagination?.totalPages || 1;
  const total = data?.pagination?.total || 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Mesa de Ayuda</h2>
          <p className="text-muted-foreground">Gestiona los tickets de soporte</p>
        </div>

        <TicketFilters
          search={search}
          onSearchChange={(v) => { setSearch(v); setCurrentPage(1); }}
          statusFilter={statusFilter}
          onStatusChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}
          priorityFilter={priorityFilter}
          onPriorityChange={(v) => { setPriorityFilter(v); setCurrentPage(1); }}
          categoryFilter={categoryFilter}
          onCategoryChange={(v) => { setCategoryFilter(v); setCurrentPage(1); }}
        />

        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {isLoading ? "Cargando..." : `Mostrando ${tickets.length} de ${total} tickets`}
          </p>
        </div>

        <TicketsTable
          tickets={tickets}
          isLoading={isLoading}
          onViewTicket={setSelectedTicket}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Página {currentPage} de {totalPages}</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        <TicketDetailModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
        />
      </div>
    </DashboardLayout>
  );
}
