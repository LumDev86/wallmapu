import { useLocation } from "react-router-dom";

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
    </header>
  );
}
