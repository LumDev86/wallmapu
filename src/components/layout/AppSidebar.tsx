import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { useAuth } from "@/contexts/AuthContext";
import { getOpenTicketsCount } from "@/lib/data";
import {
  LayoutDashboard,
  Users,
  CreditCard,
  TicketCheck,
  FileBarChart,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const navItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Usuarios", url: "/users", icon: Users },
  { title: "Suscripciones", url: "/subscriptions", icon: CreditCard },
  { title: "Mesa de Ayuda", url: "/tickets", icon: TicketCheck },
  { title: "Reportes", url: "/reports", icon: FileBarChart },
  { title: "Configuración", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { admin, logout } = useAuth();
  const openTickets = getOpenTicketsCount();

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <aside
      className={cn(
        "relative flex h-screen flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300 sticky top-0",
        collapsed ? "w-[72px]" : "w-64"
      )}
    >
      {/* Header with logo */}
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
        <Logo collapsed={collapsed} />
        {!collapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(true)}
            className="h-8 w-8 text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(false)}
          className="absolute -right-3 top-20 z-10 h-6 w-6 rounded-full border border-sidebar-border bg-sidebar text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
        >
          <ChevronRight className="h-3 w-3" />
        </Button>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3 scrollbar-thin">
        {navItems.map((item) => {
          const active = isActive(item.url);
          const badge = item.title === "Mesa de Ayuda" ? openTickets : undefined;

          const content = (
            <NavLink
              key={item.url}
              to={item.url}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              <item.icon className={cn("h-5 w-5 shrink-0", active ? "" : "text-sidebar-muted group-hover:text-sidebar-accent-foreground")} />
              {!collapsed && (
                <>
                  <span className="flex-1">{item.title}</span>
                  {badge !== undefined && badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-status-open px-1.5 text-[10px] font-bold text-primary-foreground">
                      {badge}
                    </span>
                  )}
                </>
              )}
              {collapsed && badge !== undefined && badge > 0 && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-status-open" />
              )}
            </NavLink>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.url} delayDuration={0}>
                <TooltipTrigger asChild>
                  <div className="relative">{content}</div>
                </TooltipTrigger>
                <TooltipContent side="right" className="flex items-center gap-2">
                  {item.title}
                  {badge !== undefined && badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-status-open px-1.5 text-[10px] font-bold text-primary-foreground">
                      {badge}
                    </span>
                  )}
                </TooltipContent>
              </Tooltip>
            );
          }

          return content;
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-sidebar-border p-3">
        <div
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2",
            collapsed && "justify-center px-2"
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent">
            <Shield className="h-4 w-4 text-sidebar-primary" />
          </div>
          {!collapsed && (
            <div className="flex-1 overflow-hidden">
              <p className="truncate text-sm font-medium text-sidebar-foreground">
                {admin?.name}
              </p>
              <p className="truncate text-xs text-sidebar-muted">
                {admin?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
              </p>
            </div>
          )}
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              className="h-8 w-8 shrink-0 text-sidebar-muted hover:bg-sidebar-accent hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          )}
        </div>
        {collapsed && (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                className="mt-2 h-8 w-8 w-full text-sidebar-muted hover:bg-sidebar-accent hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Cerrar sesión</TooltipContent>
          </Tooltip>
        )}
      </div>
    </aside>
  );
}
