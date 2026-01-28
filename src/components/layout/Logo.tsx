import { cn } from "@/lib/utils";

interface LogoProps {
  collapsed?: boolean;
  className?: string;
}

export function Logo({ collapsed = false, className }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* Logo wallmapu */}
      <div className="flex h-10 w-10 items-center justify-center rounded-lg overflow-hidden bg-white shadow-md p-1.5">
        <img
          src="/logo-wallmapu.png"
          alt="wallmapu Logo"
          className="h-full w-full object-contain"
        />
      </div>

      {/* Full logo text - only when not collapsed */}
      {!collapsed && (
        <div className="flex flex-col">
          <span className="text-lg font-bold leading-tight text-sidebar-foreground">
            wallmapu
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-sidebar-muted">
            CRM Panel
          </span>
        </div>
      )}
    </div>
  );
}
