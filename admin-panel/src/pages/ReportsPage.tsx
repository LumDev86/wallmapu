import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { reportsAPI } from "@/services/api";
import { FileText, Download, Loader2, Users, CreditCard, MessageCircle, BarChart3 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function ReportsPage() {
  const [loadingReport, setLoadingReport] = useState<string | null>(null);

  // Filters for users report
  const [userRole, setUserRole] = useState("");
  const [userProvince, setUserProvince] = useState("");

  // Filters for subscriptions report
  const [subStatus, setSubStatus] = useState("");
  const [subPlan, setSubPlan] = useState("");

  // Filters for tickets report
  const [ticketStatus, setTicketStatus] = useState("");
  const [ticketPriority, setTicketPriority] = useState("");

  const handleDownloadReport = async (type: string, filters?: any) => {
    setLoadingReport(type);
    try {
      if (type === "users") {
        await reportsAPI.downloadUsersReport(filters);
      } else if (type === "subscriptions") {
        await reportsAPI.downloadSubscriptionsReport(filters);
      } else if (type === "tickets") {
        await reportsAPI.downloadTicketsReport(filters);
      } else if (type === "analytics") {
        await reportsAPI.downloadAnalyticsReport();
      }
      toast({
        title: "Reporte descargado",
        description: "El reporte PDF se ha descargado correctamente"
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al descargar el reporte",
        variant: "destructive"
      });
    } finally {
      setLoadingReport(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Reportes</h2>
          <p className="text-muted-foreground">Descarga reportes en formato PDF</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Users Report */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <CardTitle>Reporte de Usuarios</CardTitle>
              </div>
              <CardDescription>Listado completo de usuarios con sus datos</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Filtrar por rol</label>
                <Select value={userRole} onValueChange={setUserRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todos los roles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="client">Cliente</SelectItem>
                    <SelectItem value="retailer">Minorista</SelectItem>
                    <SelectItem value="wholesaler">Mayorista</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full"
                onClick={() => handleDownloadReport("users", {
                  role: userRole === 'all' ? undefined : userRole,
                })}
                disabled={loadingReport === "users"}
              >
                {loadingReport === "users" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Descargar PDF
              </Button>
            </CardContent>
          </Card>

          {/* Subscriptions Report */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                <CardTitle>Reporte de Suscripciones</CardTitle>
              </div>
              <CardDescription>Detalles de todas las suscripciones</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Filtrar por estado</label>
                <Select value={subStatus} onValueChange={setSubStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todos los estados" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="active">Activa</SelectItem>
                    <SelectItem value="pending">Pendiente</SelectItem>
                    <SelectItem value="cancelled">Cancelada</SelectItem>
                    <SelectItem value="expired">Expirada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Filtrar por plan</label>
                <Select value={subPlan} onValueChange={setSubPlan}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todos los planes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="retailer">Minorista</SelectItem>
                    <SelectItem value="wholesaler">Mayorista</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full"
                onClick={() => handleDownloadReport("subscriptions", {
                  status: subStatus === 'all' ? undefined : subStatus,
                  plan: subPlan === 'all' ? undefined : subPlan,
                })}
                disabled={loadingReport === "subscriptions"}
              >
                {loadingReport === "subscriptions" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Descargar PDF
              </Button>
            </CardContent>
          </Card>

          {/* Tickets Report */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-primary" />
                <CardTitle>Reporte de Tickets</CardTitle>
              </div>
              <CardDescription>Historial de tickets de soporte</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Filtrar por estado</label>
                <Select value={ticketStatus} onValueChange={setTicketStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todos los estados" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="open">Abierto</SelectItem>
                    <SelectItem value="in_progress">En progreso</SelectItem>
                    <SelectItem value="resolved">Resuelto</SelectItem>
                    <SelectItem value="closed">Cerrado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Filtrar por prioridad</label>
                <Select value={ticketPriority} onValueChange={setTicketPriority}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todas las prioridades" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="high">Alta</SelectItem>
                    <SelectItem value="medium">Media</SelectItem>
                    <SelectItem value="low">Baja</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full"
                onClick={() => handleDownloadReport("tickets", {
                  status: ticketStatus === 'all' ? undefined : ticketStatus,
                  priority: ticketPriority === 'all' ? undefined : ticketPriority,
                })}
                disabled={loadingReport === "tickets"}
              >
                {loadingReport === "tickets" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Descargar PDF
              </Button>
            </CardContent>
          </Card>

          {/* Analytics Report */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <CardTitle>Reporte de Analíticas</CardTitle>
              </div>
              <CardDescription>Métricas y estadísticas del CRM</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className="w-full"
                onClick={() => handleDownloadReport("analytics")}
                disabled={loadingReport === "analytics"}
              >
                {loadingReport === "analytics" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Descargar PDF
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
