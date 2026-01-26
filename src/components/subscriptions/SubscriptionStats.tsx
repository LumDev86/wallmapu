import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSubscriptionStats } from "@/hooks/useSubscriptions";
import { Loader2, TrendingUp, Users, DollarSign, RefreshCw } from "lucide-react";

export function SubscriptionStats() {
  const { data: stats, isLoading } = useSubscriptionStats();

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Cargando...</CardTitle>
            </CardHeader>
            <CardContent>
              <Loader2 className="h-4 w-4 animate-spin" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Suscripciones</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.total}</div>
          <p className="text-xs text-muted-foreground">
            {stats.byStatus.active} activas, {stats.byStatus.pending} pendientes
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Por Plan</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {(stats.byPlan.basic || 0) + (stats.byPlan.advanced || 0) + (stats.byPlan.premium || 0) + (stats.byPlan.retailer || 0) + (stats.byPlan.wholesaler || 0)}
          </div>
          <p className="text-xs text-muted-foreground">
            {stats.byPlan.basic || 0} básico, {stats.byPlan.advanced || 0} avanzado, {stats.byPlan.premium || 0} premium
          </p>
          {(stats.byPlan.retailer > 0 || stats.byPlan.wholesaler > 0) && (
            <p className="text-xs text-muted-foreground mt-1">
              Legacy: {stats.byPlan.retailer || 0} min., {stats.byPlan.wholesaler || 0} may.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Ingresos Proyectados</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${stats.revenue.monthlyProjected.toLocaleString()}</div>
          <p className="text-xs text-muted-foreground">{stats.revenue.currency} / mes</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Tasa de Renovación</CardTitle>
          <RefreshCw className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.renewalRate}</div>
          <p className="text-xs text-muted-foreground">
            {stats.activeWithAutoRenew} con auto-renovación
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
