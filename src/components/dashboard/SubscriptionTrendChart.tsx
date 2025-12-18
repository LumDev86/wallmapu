import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSubscriptionTrend } from "@/hooks/useAnalytics";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Loader2 } from "lucide-react";

export function SubscriptionTrendChart() {
  const { data, isLoading } = useSubscriptionTrend(30);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tendencia de Suscripciones</CardTitle>
          <CardDescription>Últimos 30 días por estado</CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  if (!data?.data || data.data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tendencia de Suscripciones</CardTitle>
          <CardDescription>Últimos 30 días por estado</CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center">
          <p className="text-muted-foreground">No hay datos disponibles</p>
        </CardContent>
      </Card>
    );
  }

  // Agrupar datos por fecha
  const groupedData = data.data.reduce((acc: any, item: any) => {
    const date = new Date(item.date).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
    if (!acc[date]) {
      acc[date] = { date, active: 0, pending: 0, cancelled: 0 };
    }
    if (item.status === 'active') acc[date].active += parseInt(item.count);
    if (item.status === 'pending') acc[date].pending += parseInt(item.count);
    if (item.status === 'cancelled') acc[date].cancelled += parseInt(item.count);
    return acc;
  }, {});

  const chartData = Object.values(groupedData);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tendencia de Suscripciones</CardTitle>
        <CardDescription>Últimos 30 días por estado</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis
              dataKey="date"
              className="text-xs"
              tick={{ fill: 'hsl(var(--muted-foreground))' }}
            />
            <YAxis
              className="text-xs"
              tick={{ fill: 'hsl(var(--muted-foreground))' }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px',
              }}
            />
            <Legend />
            <Area
              type="monotone"
              dataKey="active"
              stackId="1"
              stroke="#22c55e"
              fill="#22c55e"
              fillOpacity={0.6}
              name="Activas"
            />
            <Area
              type="monotone"
              dataKey="pending"
              stackId="1"
              stroke="#eab308"
              fill="#eab308"
              fillOpacity={0.6}
              name="Pendientes"
            />
            <Area
              type="monotone"
              dataKey="cancelled"
              stackId="1"
              stroke="#ef4444"
              fill="#ef4444"
              fillOpacity={0.6}
              name="Canceladas"
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
