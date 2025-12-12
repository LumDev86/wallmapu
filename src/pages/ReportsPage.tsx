import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { demoData } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileSpreadsheet, Users, CreditCard, TicketCheck } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function ReportsPage() {
  const [exportType, setExportType] = useState<string>("users");

  const exportToCSV = (type: string) => {
    let data: string[][] = [];
    let filename = "";

    switch (type) {
      case "users":
        filename = "usuarios.csv";
        data = [
          ["ID", "Nombre", "Email", "Teléfono", "Rol", "Provincia", "Ciudad", "Dirección", "Activo", "Fecha Registro"],
          ...demoData.users.map((u) => [
            u.id,
            u.name,
            u.email,
            u.phone,
            u.role,
            u.province,
            u.city,
            u.address,
            u.isActive ? "Sí" : "No",
            u.createdAt.toISOString(),
          ]),
        ];
        break;

      case "subscriptions":
        filename = "suscripciones.csv";
        data = [
          ["ID", "Usuario ID", "Plan", "Estado", "Fecha Inicio", "Fecha Fin", "Motivo Cancelación"],
          ...demoData.subscriptions.map((s) => [
            s.id,
            s.userId,
            s.plan,
            s.status,
            s.startDate.toISOString(),
            s.endDate?.toISOString() || "",
            s.cancelReason || "",
          ]),
        ];
        break;

      case "tickets":
        filename = "tickets.csv";
        data = [
          ["ID", "Usuario ID", "Asunto", "Categoría", "Prioridad", "Estado", "Fecha Creación", "Fecha Cierre"],
          ...demoData.tickets.map((t) => [
            t.id,
            t.userId,
            t.subject,
            t.category,
            t.priority,
            t.status,
            t.createdAt.toISOString(),
            t.closedAt?.toISOString() || "",
          ]),
        ];
        break;
    }

    const csvContent = data.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Exportación exitosa",
      description: `El archivo ${filename} ha sido descargado`,
    });
  };

  const reports = [
    {
      id: "users",
      title: "Usuarios",
      description: "Exporta la lista completa de usuarios registrados",
      icon: Users,
      count: demoData.users.length,
    },
    {
      id: "subscriptions",
      title: "Suscripciones",
      description: "Exporta todas las suscripciones con su estado actual",
      icon: CreditCard,
      count: demoData.subscriptions.length,
    },
    {
      id: "tickets",
      title: "Tickets",
      description: "Exporta el historial de tickets de soporte",
      icon: TicketCheck,
      count: demoData.tickets.length,
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-bold text-foreground">Reportes</h2>
          <p className="text-muted-foreground">Exporta datos del sistema en formato CSV</p>
        </div>

        {/* Export Cards */}
        <div className="grid gap-6 md:grid-cols-3">
          {reports.map((report) => (
            <Card key={report.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <report.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{report.title}</CardTitle>
                    <CardDescription>{report.count} registros</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm text-muted-foreground">{report.description}</p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => exportToCSV(report.id)}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Exportar CSV
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Export */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Exportación Rápida
            </CardTitle>
            <CardDescription>Selecciona el tipo de datos y descarga el archivo</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-2 block text-sm font-medium text-foreground">
                  Tipo de reporte
                </label>
                <Select value={exportType} onValueChange={setExportType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="users">Usuarios</SelectItem>
                    <SelectItem value="subscriptions">Suscripciones</SelectItem>
                    <SelectItem value="tickets">Tickets</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={() => exportToCSV(exportType)}>
                <Download className="mr-2 h-4 w-4" />
                Descargar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
