import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useSubscriptions, useActivateSubscription, useChangePlan, useAdminCancelSubscription, useReactivateSubscription } from "@/hooks/useSubscriptions";
import { SubscriptionStats } from "@/components/subscriptions/SubscriptionStats";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Loader2, ChevronLeft, ChevronRight, CheckCircle, AlertTriangle, MoreHorizontal, ArrowUpDown, XCircle, RotateCcw } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ITEMS_PER_PAGE = 10;

type ActionType = 'activate' | 'change-plan' | 'cancel' | 'reactivate' | null;

export default function SubscriptionsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Estado para diálogos de acciones
  const [actionType, setActionType] = useState<ActionType>(null);
  const [actionSubId, setActionSubId] = useState<string | null>(null);
  const [actionSubStatus, setActionSubStatus] = useState<string>("");
  const [selectedPlan, setSelectedPlan] = useState<string>("basic");

  const { data, isLoading } = useSubscriptions({
    search: search || undefined,
    status: statusFilter && statusFilter !== "all" ? statusFilter : undefined,
    plan: planFilter && planFilter !== "all" ? planFilter : undefined,
    page: currentPage,
    limit: ITEMS_PER_PAGE,
  });

  const activateMutation = useActivateSubscription();
  const changePlanMutation = useChangePlan();
  const cancelMutation = useAdminCancelSubscription();
  const reactivateMutation = useReactivateSubscription();

  const isAnyMutating = activateMutation.isPending || changePlanMutation.isPending || cancelMutation.isPending || reactivateMutation.isPending;

  const subscriptions = data?.data || [];
  const totalPages = data?.meta?.totalPages || 1;
  const total = data?.meta?.total || 0;

  const formatDate = (date: string | undefined) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { class: string; label: string }> = {
      active: { class: "bg-green-500/10 text-green-700", label: "Activa" },
      pending: { class: "bg-yellow-500/10 text-yellow-700", label: "Pendiente" },
      cancelled: { class: "bg-red-500/10 text-red-700", label: "Cancelada" },
      expired: { class: "bg-gray-500/10 text-gray-700", label: "Expirada" },
    };
    const { class: className, label } = config[status] || config.pending;
    return <Badge className={className}>{label}</Badge>;
  };

  const getPlanBadge = (plan: string) => {
    const config: Record<string, { label: string; class: string }> = {
      retailer: { label: "Minorista", class: "" },
      wholesaler: { label: "Mayorista", class: "" },
      basic: { label: "Básico", class: "bg-blue-500/10 text-blue-700" },
      advanced: { label: "Premium", class: "bg-purple-500/10 text-purple-700" },
      premium: { label: "Superpremium", class: "bg-amber-500/10 text-amber-700" },
      superpremium: { label: "Superpremium", class: "bg-amber-500/10 text-amber-700" },
    };
    const { label, class: className } = config[plan] || { label: plan, class: "" };
    return <Badge variant="outline" className={className}>{label}</Badge>;
  };

  const openAction = (type: ActionType, subId: string, subStatus: string, subPlan: string) => {
    setActionType(type);
    setActionSubId(subId);
    setActionSubStatus(subStatus);
    setSelectedPlan(subPlan || "basic");
  };

  const closeAction = () => {
    setActionType(null);
    setActionSubId(null);
    setActionSubStatus("");
  };

  const handleConfirm = () => {
    if (!actionSubId) return;

    switch (actionType) {
      case 'activate':
        activateMutation.mutate({ id: actionSubId, plan: selectedPlan as any });
        break;
      case 'change-plan':
        changePlanMutation.mutate({ id: actionSubId, plan: selectedPlan });
        break;
      case 'cancel':
        cancelMutation.mutate(actionSubId);
        break;
      case 'reactivate':
        reactivateMutation.mutate({ id: actionSubId, plan: selectedPlan });
        break;
    }
    closeAction();
  };

  const getDialogConfig = () => {
    switch (actionType) {
      case 'activate':
        return {
          icon: <AlertTriangle className="h-5 w-5 text-amber-500" />,
          title: "Activación Manual de Suscripción",
          description: (
            <div className="space-y-3">
              <p>Esta acción es solo para <strong>casos excepcionales</strong>:</p>
              <ul className="list-disc list-inside text-sm space-y-1">
                <li>Fallo del webhook de Mercado Pago</li>
                <li>Soporte técnico a usuarios</li>
                <li>Testing en ambiente de desarrollo</li>
              </ul>
              <p className="text-amber-600 font-medium">El flujo normal es automático cuando el usuario paga.</p>
            </div>
          ),
          showPlanSelect: true,
          confirmLabel: "Confirmar Activación",
          confirmClass: "bg-amber-600 hover:bg-amber-700",
          confirmIcon: <CheckCircle className="h-4 w-4 mr-1" />,
        };
      case 'change-plan':
        return {
          icon: <ArrowUpDown className="h-5 w-5 text-blue-500" />,
          title: "Cambiar Plan de Suscripción",
          description: (
            <div className="space-y-3">
              <p>Vas a cambiar el plan de esta suscripción. Esto actualizará:</p>
              <ul className="list-disc list-inside text-sm space-y-1">
                <li>El monto de la suscripción</li>
                <li>Las características de la tienda (destacado, prioridad, etc.)</li>
              </ul>
            </div>
          ),
          showPlanSelect: true,
          confirmLabel: "Cambiar Plan",
          confirmClass: "bg-blue-600 hover:bg-blue-700",
          confirmIcon: <ArrowUpDown className="h-4 w-4 mr-1" />,
        };
      case 'cancel':
        return {
          icon: <XCircle className="h-5 w-5 text-red-500" />,
          title: "Cancelar Suscripción",
          description: (
            <div className="space-y-3">
              <p>Esta acción cancelará la suscripción y:</p>
              <ul className="list-disc list-inside text-sm space-y-1">
                <li>Cambiará el estado a <strong>cancelada</strong></li>
                <li>Desactivará la auto-renovación</li>
                <li>Suspenderá las tiendas del usuario (excepto las de acceso gratuito)</li>
              </ul>
              <p className="text-red-600 font-medium">Esta acción es reversible. Podés reactivar la suscripción después.</p>
            </div>
          ),
          showPlanSelect: false,
          confirmLabel: "Cancelar Suscripción",
          confirmClass: "bg-red-600 hover:bg-red-700",
          confirmIcon: <XCircle className="h-4 w-4 mr-1" />,
        };
      case 'reactivate':
        return {
          icon: <RotateCcw className="h-5 w-5 text-green-500" />,
          title: "Reactivar Suscripción",
          description: (
            <div className="space-y-3">
              <p>Esto reactivará la suscripción y:</p>
              <ul className="list-disc list-inside text-sm space-y-1">
                <li>Cambiará el estado a <strong>activa</strong></li>
                <li>Establecerá un nuevo período de 30 días</li>
                <li>Activará las tiendas del usuario</li>
              </ul>
            </div>
          ),
          showPlanSelect: true,
          confirmLabel: "Reactivar",
          confirmClass: "bg-green-600 hover:bg-green-700",
          confirmIcon: <RotateCcw className="h-4 w-4 mr-1" />,
        };
      default:
        return null;
    }
  };

  const dialogConfig = getDialogConfig();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Suscripciones</h2>
          <p className="text-muted-foreground">Gestiona las suscripciones de los usuarios</p>
        </div>

        <SubscriptionStats />

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por usuario o email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              className="pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Activa</SelectItem>
                <SelectItem value="pending">Pendiente</SelectItem>
                <SelectItem value="cancelled">Cancelada</SelectItem>
                <SelectItem value="expired">Expirada</SelectItem>
              </SelectContent>
            </Select>

            <Select value={planFilter} onValueChange={(v) => { setPlanFilter(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="basic">Básico</SelectItem>
                <SelectItem value="advanced">Premium</SelectItem>
                <SelectItem value="premium">Superpremium</SelectItem>
                <SelectItem value="retailer">Minorista (legacy)</SelectItem>
                <SelectItem value="wholesaler">Mayorista (legacy)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {isLoading ? "Cargando..." : `Mostrando ${subscriptions.length} de ${total} suscripciones`}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Monto</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Inicio</TableHead>
                <TableHead>Próximo Pago</TableHead>
                <TableHead>Auto-renovación</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-12 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : subscriptions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-12 text-center">
                    <p className="text-muted-foreground">No se encontraron suscripciones</p>
                  </TableCell>
                </TableRow>
              ) : (
                subscriptions.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{sub.user?.name || "N/A"}</p>
                        <p className="text-xs text-muted-foreground">{sub.user?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {sub.user?.shops && sub.user.shops.length > 0 && sub.user.shops[0].shopCode ? (
                        <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 font-mono font-medium">
                          {sub.user.shops[0].shopCode}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>{getPlanBadge(sub.plan)}</TableCell>
                    <TableCell>${Number(sub.amount).toLocaleString()}</TableCell>
                    <TableCell>{getStatusBadge(sub.status)}</TableCell>
                    <TableCell className="text-sm">{formatDate(sub.startDate)}</TableCell>
                    <TableCell className="text-sm">{formatDate(sub.nextPaymentDate)}</TableCell>
                    <TableCell>
                      {sub.autoRenew ? (
                        <Badge variant="outline" className="bg-green-500/10 text-green-700">Sí</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-gray-500/10 text-gray-700">No</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isAnyMutating}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {sub.status === "pending" && (
                            <DropdownMenuItem onClick={() => openAction('activate', sub.id, sub.status, sub.plan)}>
                              <CheckCircle className="h-4 w-4 mr-2 text-amber-600" />
                              Activar Manual
                            </DropdownMenuItem>
                          )}
                          {sub.status === "active" && (
                            <>
                              <DropdownMenuItem onClick={() => openAction('change-plan', sub.id, sub.status, sub.plan)}>
                                <ArrowUpDown className="h-4 w-4 mr-2 text-blue-600" />
                                Cambiar Plan
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => openAction('cancel', sub.id, sub.status, sub.plan)}
                                className="text-red-600 focus:text-red-600"
                              >
                                <XCircle className="h-4 w-4 mr-2" />
                                Cancelar
                              </DropdownMenuItem>
                            </>
                          )}
                          {(sub.status === "cancelled" || sub.status === "expired") && (
                            <DropdownMenuItem onClick={() => openAction('reactivate', sub.id, sub.status, sub.plan)}>
                              <RotateCcw className="h-4 w-4 mr-2 text-green-600" />
                              Reactivar
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3">
              <p className="text-sm text-muted-foreground">Página {currentPage} de {totalPages}</p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dialog de confirmación para todas las acciones */}
      <AlertDialog open={actionType !== null} onOpenChange={(open) => { if (!open) closeAction(); }}>
        <AlertDialogContent>
          {dialogConfig && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                  {dialogConfig.icon}
                  {dialogConfig.title}
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div>
                    {dialogConfig.description}
                    {dialogConfig.showPlanSelect && (
                      <div className="pt-3 mt-3 border-t">
                        <label className="text-sm font-medium text-foreground block mb-2">
                          {actionType === 'change-plan' ? 'Nuevo plan:' : 'Plan:'}
                        </label>
                        <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="basic">Básico ($35.000)</SelectItem>
                            <SelectItem value="advanced">Premium ($50.000)</SelectItem>
                            <SelectItem value="premium">Superpremium ($70.000)</SelectItem>
                            <SelectItem value="retailer">Minorista - legacy ($35.000)</SelectItem>
                            <SelectItem value="wholesaler">Mayorista - legacy ($35.000)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Volver</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirm} className={dialogConfig.confirmClass}>
                  {dialogConfig.confirmIcon}
                  {dialogConfig.confirmLabel}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
