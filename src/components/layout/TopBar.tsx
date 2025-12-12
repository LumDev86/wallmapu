import { useLocation } from "react-router-dom";
import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getOpenTicketsCount } from "@/lib/data";

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/users": "Usuarios",
  "/subscriptions": "Suscripciones",
  "/tickets": "Mesa de Ayuda",
  "/reports": "Reportes",
  "/settings": "Configuración",
};

export function TopBar() {
  const location = useLocation();
  const openTickets = getOpenTicketsCount();

  const getTitle = () => {
    for (const [path, title] of Object.entries(pageTitles)) {
      if (path === "/" && location.pathname === "/") return title;
      if (path !== "/" && location.pathname.startsWith(path)) return title;
    }
    return "CRM";
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card px-6">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-semibold text-foreground">{getTitle()}</h1>
      </div>

      <div className="flex items-center gap-4">
        {/* Search */}
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar..."
            className="w-64 bg-background pl-10"
          />
        </div>

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5 text-muted-foreground" />
          {openTickets > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {openTickets > 99 ? "99+" : openTickets}
            </span>
          )}
        </Button>
      </div>
    </header>
  );
}
