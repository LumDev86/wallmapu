import { useMemo, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { KPICard, StatCard } from "@/components/dashboard/KPICard";
import { demoData, getNewUsersCount, getSubscriptionsByStatus, getTicketsByStatus } from "@/lib/data";
import {
  Users,
  CreditCard,
  TicketCheck,
  TrendingUp,
  UserPlus,
  Clock,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function DashboardPage() {
  const [dateRange, setDateRange] = useState("30");

  const subscriptionStats = getSubscriptionsByStatus();
  const ticketStats = getTicketsByStatus();

  // Calculate metrics
  const totalUsers = demoData.users.length;
  const newUsersToday = getNewUsersCount(1);
  const newUsers7Days = getNewUsersCount(7);
  const newUsers30Days = getNewUsersCount(30);

  const confirmedSubs = subscriptionStats.confirmed || 0;
  const pendingSubs = subscriptionStats.pending || 0;
  const cancelledSubs = subscriptionStats.cancelled || 0;
  const totalSubs = confirmedSubs + pendingSubs + cancelledSubs;

  const openTickets = (ticketStats.open || 0) + (ticketStats.in_progress || 0);
  const resolvedTickets = (ticketStats.resolved || 0) + (ticketStats.closed || 0);

  const conversionRate = totalSubs > 0 ? Math.round((confirmedSubs / totalSubs) * 100) : 0;

  // Generate chart data
  const userTrendData = useMemo(() => {
    const days = parseInt(dateRange);
    const data = [];
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];

      const usersOnDay = demoData.users.filter((u) => {
        const userDate = u.createdAt.toISOString().split("T")[0];
        return userDate === dateStr;
      }).length;

      data.push({
        date: date.toLocaleDateString("es-AR", { day: "2-digit", month: "short" }),
        usuarios: usersOnDay,
      });
    }

    return data;
  }, [dateRange]);

  const subscriptionTrendData = useMemo(() => {
    const days = parseInt(dateRange);
    const data = [];
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];

      const confirmedOnDay = demoData.subscriptions.filter((s) => {
        const subDate = s.createdAt.toISOString().split("T")[0];
        return subDate === dateStr && s.status === "confirmed";
      }).length;

      const cancelledOnDay = demoData.subscriptions.filter((s) => {
        const subDate = s.createdAt.toISOString().split("T")[0];
        return subDate === dateStr && s.status === "cancelled";
      }).length;

      data.push({
        date: date.toLocaleDateString("es-AR", { day: "2-digit", month: "short" }),
        confirmadas: confirmedOnDay,
        canceladas: cancelledOnDay,
      });
    }

    return data;
  }, [dateRange]);

  const subscriptionPieData = [
    { name: "Confirmadas", value: confirmedSubs, color: "hsl(162, 95%, 40%)" },
    { name: "Pendientes", value: pendingSubs, color: "hsl(38, 92%, 50%)" },
    { name: "Canceladas", value: cancelledSubs, color: "hsl(0, 84%, 60%)" },
  ];

  const ticketsByCategory = useMemo(() => {
    const categories = ["billing", "technical", "account", "general", "feature_request"];
    const categoryLabels: Record<string, string> = {
      billing: "Facturación",
      technical: "Técnico",
      account: "Cuenta",
      general: "General",
      feature_request: "Sugerencias",
    };

    return categories.map((cat) => ({
      category: categoryLabels[cat],
      alta: demoData.tickets.filter((t) => t.category === cat && t.priority === "high").length,
      media: demoData.tickets.filter((t) => t.category === cat && t.priority === "medium").length,
      baja: demoData.tickets.filter((t) => t.category === cat && t.priority === "low").length,
    }));
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header with filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Resumen</h2>
            <p className="text-muted-foreground">Vista general del sistema</p>
          </div>
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Últimos 7 días</SelectItem>
              <SelectItem value="30">Últimos 30 días</SelectItem>
              <SelectItem value="90">Últimos 90 días</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <KPICard
            title="Total Usuarios"
            value={totalUsers}
            icon={Users}
            trend={{ value: 12, isPositive: true }}
            description="vs mes anterior"
          />
          <KPICard
            title="Nuevos (7 días)"
            value={newUsers7Days}
            icon={UserPlus}
            trend={{ value: 8, isPositive: true }}
            description="registros recientes"
          />
          <KPICard
            title="Suscripciones Activas"
            value={confirmedSubs}
            icon={CreditCard}
            trend={{ value: conversionRate, isPositive: true }}
            description={`${conversionRate}% conversión`}
          />
          <KPICard
            title="Tickets Abiertos"
            value={openTickets}
            icon={TicketCheck}
            trend={{ value: 5, isPositive: false }}
            description="requieren atención"
          />
        </div>

        {/* Charts Row 1 */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* User Registration Trend */}
          <StatCard>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-card-foreground">Registro de Usuarios</h3>
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={userTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="usuarios"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: "hsl(var(--primary))" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </StatCard>

          {/* Subscription Distribution */}
          <StatCard>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-card-foreground">Estado de Suscripciones</h3>
              <CreditCard className="h-5 w-5 text-primary" />
            </div>
            <div className="flex h-[280px] items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subscriptionPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {subscriptionPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(value) => (
                      <span className="text-sm text-muted-foreground">{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </StatCard>
        </div>

        {/* Charts Row 2 */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Subscription Trend */}
          <StatCard>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-card-foreground">Tendencia de Suscripciones</h3>
              <CheckCircle className="h-5 w-5 text-primary" />
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={subscriptionTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="confirmadas"
                    stroke="hsl(162, 95%, 40%)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="canceladas"
                    stroke="hsl(0, 84%, 60%)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </StatCard>

          {/* Tickets by Category */}
          <StatCard>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-card-foreground">Tickets por Categoría y Prioridad</h3>
              <AlertTriangle className="h-5 w-5 text-primary" />
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ticketsByCategory} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis
                    type="category"
                    dataKey="category"
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="alta" stackId="a" fill="hsl(0, 84%, 60%)" name="Alta" />
                  <Bar dataKey="media" stackId="a" fill="hsl(38, 92%, 50%)" name="Media" />
                  <Bar dataKey="baja" stackId="a" fill="hsl(162, 66%, 81%)" name="Baja" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </StatCard>
        </div>

        {/* Quick Stats Row */}
        <div className="grid gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint-100">
                <UserPlus className="h-5 w-5 text-mint-700" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Hoy</p>
                <p className="text-xl font-bold text-card-foreground">{newUsersToday}</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-status-pending/10">
                <Clock className="h-5 w-5 text-status-pending" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pendientes</p>
                <p className="text-xl font-bold text-card-foreground">{pendingSubs}</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-status-cancelled/10">
                <AlertTriangle className="h-5 w-5 text-status-cancelled" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Canceladas</p>
                <p className="text-xl font-bold text-card-foreground">{cancelledSubs}</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <CheckCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Resueltos</p>
                <p className="text-xl font-bold text-card-foreground">{resolvedTickets}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
