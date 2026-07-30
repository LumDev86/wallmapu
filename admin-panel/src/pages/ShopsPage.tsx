import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Store,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { shopsAPI } from "@/services/api";
import { toast } from "@/hooks/use-toast";

const ITEMS_PER_PAGE = 15;

const statusLabels: Record<string, string> = {
  active: "Activa",
  pending_payment: "Pago pendiente",
  expired: "Expirada",
  suspended: "Suspendida",
};

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  pending_payment: "bg-yellow-100 text-yellow-800",
  expired: "bg-red-100 text-red-800",
  suspended: "bg-gray-100 text-gray-800",
};

const typeLabels: Record<string, string> = {
  retailer: "Minorista",
  wholesaler: "Mayorista",
};

export default function ShopsPage() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [shopToDelete, setShopToDelete] = useState<{ id: string; name: string } | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["shops-admin", search, typeFilter, currentPage],
    queryFn: () =>
      shopsAPI.getAllAdmin({
        search: search || undefined,
        type: typeFilter && typeFilter !== "all" ? typeFilter : undefined,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
      }),
  });

  const deleteShopMutation = useMutation({
    mutationFn: (id: string) => shopsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shops-admin"] });
      toast({
        title: "Eliminada",
        description: "La tienda fue eliminada exitosamente",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo eliminar la tienda",
        variant: "destructive",
      });
    },
  });

  const handleDeleteShop = (shop: { id: string; name: string }) => {
    setShopToDelete(shop);
  };

  const handleDeleteConfirm = () => {
    if (shopToDelete) {
      deleteShopMutation.mutate(shopToDelete.id);
      setShopToDelete(null);
    }
  };

  const toggleFreeAccessMutation = useMutation({
    mutationFn: ({ id, isFreeAccess }: { id: string; isFreeAccess: boolean }) =>
      shopsAPI.toggleFreeAccess(id, isFreeAccess),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["shops-admin"] });
      toast({
        title: "Actualizado",
        description: data.message,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el acceso gratuito",
        variant: "destructive",
      });
    },
  });

  const shops = data?.data || [];
  const totalPages = data?.pagination?.totalPages || 1;

  const formatDate = (date?: string) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-bold text-foreground">Tiendas</h2>
          <p className="text-muted-foreground">
            Gestiona las tiendas y el acceso gratuito
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10"
            />
          </div>
          <Select
            value={typeFilter}
            onValueChange={(value) => {
              setTypeFilter(value);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Tipo de tienda" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="retailer">Minoristas</SelectItem>
              <SelectItem value="wholesaler">Mayoristas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tienda</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Dueno</TableHead>
                <TableHead>Creada</TableHead>
                <TableHead className="text-center">Acceso Gratuito</TableHead>
                <TableHead className="text-center">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : shops.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                    No se encontraron tiendas
                  </TableCell>
                </TableRow>
              ) : (
                shops.map((shop) => (
                  <TableRow key={shop.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {shop.logo ? (
                          <img
                            src={shop.logo}
                            alt={shop.name}
                            className="w-10 h-10 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                            <Store className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium">{shop.name}</p>
                          {shop.shopCode && (
                            <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-mono">
                              {shop.shopCode}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {typeLabels[shop.type] || shop.type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={statusColors[shop.status] || "bg-gray-100 text-gray-800"}>
                        {statusLabels[shop.status] || shop.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm capitalize">
                        {shop.subscriptionPlan || "-"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-sm">{shop.owner?.name || "-"}</p>
                        <p className="text-xs text-muted-foreground">{shop.owner?.email || ""}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(shop.createdAt)}
                    </TableCell>
                    <TableCell className="text-center">
                      <button
                        onClick={() =>
                          toggleFreeAccessMutation.mutate({
                            id: shop.id,
                            isFreeAccess: !shop.isFreeAccess,
                          })
                        }
                        disabled={toggleFreeAccessMutation.isPending}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          shop.isFreeAccess
                            ? "bg-green-100 text-green-700 hover:bg-green-200"
                            : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                        }`}
                      >
                        {shop.isFreeAccess ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldOff className="h-3.5 w-3.5" />
                        )}
                        {shop.isFreeAccess ? "Gratuito" : "Requiere pago"}
                      </button>
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteShop({ id: shop.id, name: shop.name })}
                        disabled={deleteShopMutation.isPending}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Pagina {currentPage} de {totalPages}
            </p>
            <div className="flex items-center gap-2">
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
        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!shopToDelete} onOpenChange={() => setShopToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar tienda?</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas eliminar la tienda <strong>"{shopToDelete?.name}"</strong>?
                <br /><br />
                <span className="text-red-600 font-medium">
                  Esta acción eliminará todos los datos asociados: productos, pedidos, reseñas, suscripciones y banners.
                  No se puede deshacer.
                </span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-red-600 hover:bg-red-700"
                disabled={deleteShopMutation.isPending}
              >
                {deleteShopMutation.isPending ? "Eliminando..." : "Eliminar tienda"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
