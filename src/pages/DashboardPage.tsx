import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useDashboardMetrics } from "@/hooks/useAnalytics";
import { useTicketStats } from "@/hooks/useTickets";
import { useSubscriptionStats } from "@/hooks/useSubscriptions";
import { UserRegistrationChart } from "@/components/dashboard/UserRegistrationChart";
import { SubscriptionTrendChart } from "@/components/dashboard/SubscriptionTrendChart";
import { ProvinceDistributionChart } from "@/components/dashboard/ProvinceDistributionChart";
import { ShopsRankingCard } from "@/components/dashboard/ShopsRankingCard";
import { subscriptionsAPI } from "@/services/api";
import { Users, UserCheck, UserPlus, CreditCard, MessageCircle, TrendingUp, Loader2, QrCode } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function DashboardPage() {
  const { data: metrics, isLoading: metricsLoading } = useDashboardMetrics();
  const { data: ticketStats, isLoading: ticketsLoading } = useTicketStats();
  const { data: subStats, isLoading: subsLoading } = useSubscriptionStats();
  const [generatingCodes, setGeneratingCodes] = useState(false);
  const { toast } = useToast();

  const isLoading = metricsLoading || ticketsLoading || subsLoading;

  const handleGenerateShopCodes = async () => {
    try {
      setGeneratingCodes(true);
      const result = await subscriptionsAPI.generateShopCodes();
      toast({
        title: "Códigos generados",
        description: `Se generaron ${result.generated} códigos de tienda.`,
      });
      // Recargar la página para ver los nuevos códigos
      window.location.reload();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudieron generar los códigos",
        variant: "destructive",
      });
    } finally {
      setGeneratingCodes(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Dashboard</h2>
          <p className="text-muted-foreground">Vista general del sistema</p>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-4">Usuarios</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Usuarios</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.users.total || 0}</div>
                <p className="text-xs text-muted-foreground">{metrics?.users.active || 0} activos</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Nuevos Hoy</CardTitle>
                <UserPlus className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.users.newToday || 0}</div>
                <p className="text-xs text-muted-foreground">{metrics?.users.new7Days || 0} últimos 7 días</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Minoristas</CardTitle>
                <UserCheck className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.users.byRole.retailers || 0}</div>
                <p className="text-xs text-muted-foreground">Usuarios minoristas</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Mayoristas</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.users.byRole.wholesalers || 0}</div>
                <p className="text-xs text-muted-foreground">Usuarios mayoristas</p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-4">Suscripciones</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total</CardTitle>
                <CreditCard className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{subStats?.total || 0}</div>
                <p className="text-xs text-muted-foreground">Todas las suscripciones</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Activas</CardTitle>
                <CreditCard className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{subStats?.byStatus.active || 0}</div>
                <p className="text-xs text-muted-foreground">En uso actualmente</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pendientes</CardTitle>
                <CreditCard className="h-4 w-4 text-yellow-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">{subStats?.byStatus.pending || 0}</div>
                <p className="text-xs text-muted-foreground">Esperando pago</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Ingresos</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${(subStats?.revenue.monthlyProjected || 0).toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">Mensuales proyectados</p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-4">Tickets de Soporte</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total</CardTitle>
                <MessageCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{ticketStats?.total || 0}</div>
                <p className="text-xs text-muted-foreground">Todos los tickets</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Abiertos</CardTitle>
                <MessageCircle className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{ticketStats?.open || 0}</div>
                <p className="text-xs text-muted-foreground">Requieren atención</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">En Progreso</CardTitle>
                <MessageCircle className="h-4 w-4 text-yellow-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">{ticketStats?.inProgress || 0}</div>
                <p className="text-xs text-muted-foreground">Siendo atendidos</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Resueltos</CardTitle>
                <MessageCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{ticketStats?.resolved || 0}</div>
                <p className="text-xs text-muted-foreground">Solucionados</p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-4">Tendencias</h3>
          <div className="grid gap-6 md:grid-cols-2">
            <UserRegistrationChart />
            <SubscriptionTrendChart />
          </div>
        </div>

        <div>
          <ProvinceDistributionChart />
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Ranking de Tiendas</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerateShopCodes}
              disabled={generatingCodes}
            >
              {generatingCodes ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4 mr-2" />
              )}
              Generar códigos
            </Button>
          </div>
          <ShopsRankingCard />
        </div>
      </div>
    </DashboardLayout>
  );
}
