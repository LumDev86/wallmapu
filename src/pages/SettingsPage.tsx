import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Settings, Tag, AlertCircle, CheckCircle } from "lucide-react";

export default function SettingsPage() {
  const ticketCategories = [
    { id: "billing", label: "Facturación", count: 12 },
    { id: "technical", label: "Técnico", count: 28 },
    { id: "account", label: "Cuenta", count: 15 },
    { id: "general", label: "General", count: 8 },
    { id: "feature_request", label: "Sugerencias", count: 5 },
  ];

  const priorities = [
    { id: "high", label: "Alta", color: "bg-priority-high" },
    { id: "medium", label: "Media", color: "bg-priority-medium" },
    { id: "low", label: "Baja", color: "bg-mint-200" },
  ];

  const subscriptionStatuses = [
    { id: "confirmed", label: "Confirmada", color: "bg-status-confirmed" },
    { id: "pending", label: "Pendiente", color: "bg-status-pending" },
    { id: "cancelled", label: "Cancelada", color: "bg-status-cancelled" },
  ];

  const ticketStatuses = [
    { id: "open", label: "Abierto", color: "bg-status-open" },
    { id: "in_progress", label: "En progreso", color: "bg-status-in-progress" },
    { id: "resolved", label: "Resuelto", color: "bg-status-resolved" },
    { id: "closed", label: "Cerrado", color: "bg-status-closed" },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-bold text-foreground">Configuración</h2>
          <p className="text-muted-foreground">Administra las categorías, prioridades y estados del sistema</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Ticket Categories */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5 text-primary" />
                Categorías de Tickets
              </CardTitle>
              <CardDescription>Categorías disponibles para clasificar tickets</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {ticketCategories.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <span className="font-medium text-card-foreground">{cat.label}</span>
                    <Badge variant="secondary">{cat.count} tickets</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Priorities */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-primary" />
                Prioridades
              </CardTitle>
              <CardDescription>Niveles de prioridad para tickets</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {priorities.map((priority) => (
                  <div key={priority.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <span className={`h-3 w-3 rounded-full ${priority.color}`} />
                    <span className="font-medium text-card-foreground">{priority.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Subscription Statuses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-primary" />
                Estados de Suscripción
              </CardTitle>
              <CardDescription>Estados posibles para suscripciones</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {subscriptionStatuses.map((status) => (
                  <div key={status.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <span className={`h-3 w-3 rounded-full ${status.color}`} />
                    <span className="font-medium text-card-foreground">{status.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Ticket Statuses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-primary" />
                Estados de Tickets
              </CardTitle>
              <CardDescription>Estados posibles para tickets de soporte</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {ticketStatuses.map((status) => (
                  <div key={status.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <span className={`h-3 w-3 rounded-full ${status.color}`} />
                    <span className="font-medium text-card-foreground">{status.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
