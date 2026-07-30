import { Badge } from "@/components/ui/badge";

export const StatusBadge = ({ status }: { status: string }) => {
  const config = {
    open: { class: "bg-blue-500/10 text-blue-700", label: "Abierto" },
    in_progress: { class: "bg-yellow-500/10 text-yellow-700", label: "En progreso" },
    resolved: { class: "bg-green-500/10 text-green-700", label: "Resuelto" },
    closed: { class: "bg-gray-500/10 text-gray-700", label: "Cerrado" },
  };

  const { class: className, label } = config[status as keyof typeof config] || config.open;
  return <Badge className={className}>{label}</Badge>;
};

export const PriorityBadge = ({ priority }: { priority: string }) => {
  const config = {
    high: { class: "bg-red-500/10 text-red-700", label: "Alta" },
    medium: { class: "bg-orange-500/10 text-orange-700", label: "Media" },
    low: { class: "bg-blue-500/10 text-blue-700", label: "Baja" },
  };

  const { class: className, label } = config[priority as keyof typeof config] || config.low;
  return <Badge className={className}>{label}</Badge>;
};

export const CategoryBadge = ({ category }: { category: string }) => {
  const labels: Record<string, string> = {
    billing: "Facturación",
    technical: "Técnico",
    account: "Cuenta",
    general: "General",
    feature_request: "Sugerencias",
  };

  return <Badge variant="outline">{labels[category] || category}</Badge>;
};
