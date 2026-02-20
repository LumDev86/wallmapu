import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Badge } from "@/components/ui/badge";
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
import { Banner } from "@/services/api";
import { useBanners, useBannerStats, useDeleteBanner, useDeactivateBanner } from "@/hooks/useBanners";
import { BannerStatsCards } from "@/components/banners/BannerStatsCards";
import { BannerApprovalModal } from "@/components/banners/BannerApprovalModal";
import { BannerRejectModal } from "@/components/banners/BannerRejectModal";
import { BannerCreateModal } from "@/components/banners/BannerCreateModal";
import { BannerEditModal } from "@/components/banners/BannerEditModal";
import {
  Search,
  CheckCircle,
  XCircle,
  Trash2,
  Ban,
  Image,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
} from "lucide-react";

const ITEMS_PER_PAGE = 10;

const statusLabels: Record<string, string> = {
  pending_review: "Pendiente",
  active: "Activo",
  rejected: "Rechazado",
  inactive: "Inactivo",
};

const statusColors: Record<string, string> = {
  pending_review: "bg-yellow-100 text-yellow-800",
  active: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  inactive: "bg-gray-100 text-gray-800",
};

const placementLabels: Record<string, string> = {
  home: "Inicio",
  map: "Mapa",
  both: "Ambos",
};

export default function BannersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [placementFilter, setPlacementFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Modales
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [bannerToEdit, setBannerToEdit] = useState<Banner | null>(null);
  const [bannerToApprove, setBannerToApprove] = useState<Banner | null>(null);
  const [bannerToReject, setBannerToReject] = useState<Banner | null>(null);
  const [bannerToDelete, setBannerToDelete] = useState<Banner | null>(null);
  const [bannerToDeactivate, setBannerToDeactivate] = useState<Banner | null>(null);

  // Queries y mutations
  const { data: statsData, isLoading: statsLoading } = useBannerStats();
  const { data, isLoading } = useBanners({
    search: search || undefined,
    status: statusFilter && statusFilter !== "all" ? statusFilter : undefined,
    placement: placementFilter && placementFilter !== "all" ? placementFilter : undefined,
    page: currentPage,
    limit: ITEMS_PER_PAGE,
  });
  const deleteMutation = useDeleteBanner();
  const deactivateMutation = useDeactivateBanner();

  const banners = data?.data || [];
  const totalPages = data?.pagination?.totalPages || 1;

  const handleDeleteConfirm = () => {
    if (bannerToDelete) {
      deleteMutation.mutate(bannerToDelete.id, {
        onSuccess: () => setBannerToDelete(null),
      });
    }
  };

  const handleDeactivateConfirm = () => {
    if (bannerToDeactivate) {
      deactivateMutation.mutate(bannerToDeactivate.id, {
        onSuccess: () => setBannerToDeactivate(null),
      });
    }
  };

  const formatDate = (date: string) => {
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
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Banners Publicitarios</h2>
            <p className="text-muted-foreground">
              Gestiona los banners publicitarios de la app
            </p>
          </div>
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Crear Banner
          </Button>
        </div>

        {/* Stats Cards */}
        <BannerStatsCards stats={statsData} isLoading={statsLoading} />

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por título o tienda..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filtrar por estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="pending_review">Pendientes</SelectItem>
              <SelectItem value="active">Activos</SelectItem>
              <SelectItem value="rejected">Rechazados</SelectItem>
              <SelectItem value="inactive">Inactivos</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={placementFilter}
            onValueChange={(value) => {
              setPlacementFilter(value);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filtrar por ubicacion" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las ubicaciones</SelectItem>
              <SelectItem value="home">Inicio (Home)</SelectItem>
              <SelectItem value="map">Mapa</SelectItem>
              <SelectItem value="both">Ambos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[60px]">Imagen</TableHead>
                <TableHead>Título</TableHead>
                <TableHead>Tienda</TableHead>
                <TableHead>Ubicacion</TableHead>
                <TableHead>Ciudades destino</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : banners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                    No se encontraron banners
                  </TableCell>
                </TableRow>
              ) : (
                banners.map((banner) => (
                  <TableRow key={banner.id}>
                    <TableCell>
                      {banner.imageUrl ? (
                        <img
                          src={banner.imageUrl}
                          alt={banner.title}
                          className="w-12 h-8 object-cover rounded"
                        />
                      ) : (
                        <div className="w-12 h-8 bg-secondary rounded flex items-center justify-center">
                          <Image className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{banner.title}</p>
                        {banner.description && (
                          <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {banner.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{banner.shop?.name || "-"}</p>
                          {banner.shop?.shopCode && (
                            <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 font-mono">
                              {banner.shop.shopCode}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {banner.user?.name || "-"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                        {placementLabels[banner.placement] || "Inicio"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {banner.targetLocations?.length > 0 ? (
                          banner.targetLocations.map((loc, i) => (
                            <span
                              key={i}
                              className="text-xs px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 dark:bg-purple-900 dark:text-purple-300"
                            >
                              {loc.city}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={statusColors[banner.status]}>
                        {statusLabels[banner.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(banner.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setBannerToEdit(banner)}
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {banner.status === "pending_review" && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setBannerToApprove(banner)}
                              className="text-green-600 hover:text-green-700 hover:bg-green-100"
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setBannerToReject(banner)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-100"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        {banner.status === "active" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setBannerToDeactivate(banner)}
                            className="text-orange-600 hover:text-orange-700 hover:bg-orange-100"
                          >
                            <Ban className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setBannerToDelete(banner)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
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
              Página {currentPage} de {totalPages}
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

        {/* Modales */}
        <BannerCreateModal
          open={showCreateModal}
          onClose={() => setShowCreateModal(false)}
        />

        <BannerEditModal
          banner={bannerToEdit}
          onClose={() => setBannerToEdit(null)}
        />

        <BannerApprovalModal
          banner={bannerToApprove}
          onClose={() => setBannerToApprove(null)}
        />

        <BannerRejectModal
          banner={bannerToReject}
          onClose={() => setBannerToReject(null)}
        />

        {/* Alert Dialog para eliminar */}
        <AlertDialog open={!!bannerToDelete} onOpenChange={() => setBannerToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar banner?</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas eliminar el banner "{bannerToDelete?.title}"?
                Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-red-600 hover:bg-red-700"
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Eliminando..." : "Eliminar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Alert Dialog para desactivar */}
        <AlertDialog open={!!bannerToDeactivate} onOpenChange={() => setBannerToDeactivate(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Desactivar banner?</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Estás seguro de que deseas desactivar el banner "{bannerToDeactivate?.title}"?
                El banner dejará de mostrarse en el Home.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeactivateConfirm}
                className="bg-orange-600 hover:bg-orange-700"
                disabled={deactivateMutation.isPending}
              >
                {deactivateMutation.isPending ? "Desactivando..." : "Desactivar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
