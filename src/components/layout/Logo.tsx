import { cn } from "@/lib/utils";

interface LogoProps {
  collapsed?: boolean;
  className?: string;
}

export function Logo({ collapsed = false, className }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* Logo placeholder - isotipo */}
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5 text-primary-foreground"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
      </div>
      
      {/* Full logo text - only when not collapsed */}
      {!collapsed && (
        <div className="flex flex-col">
          <span className="text-lg font-bold leading-tight text-sidebar-foreground">
            AdminCRM
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-sidebar-muted">
            Panel de Control
          </span>
        </div>
      )}
    </div>
  );
}
