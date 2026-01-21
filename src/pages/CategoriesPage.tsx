import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useCategories, useDeleteCategory } from "@/hooks/useCategories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  Plus,
  Loader2,
  Edit,
  Trash2,
  ChevronRight,
  FolderTree,
  Layers,
} from "lucide-react";
import { Category } from "@/services/api";
import { CategoryModal } from "@/components/categories/CategoryModal";

export default function CategoriesPage() {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [parentCategory, setParentCategory] = useState<Category | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<Category | null>(null);

  const { data, isLoading } = useCategories();
  const deleteMutation = useDeleteCategory();

  const categories = data?.categories || [];

  // Filtrar categorías por búsqueda
  const filteredCategories = categories.filter((cat) => {
    const matchesSearch =
      cat.name.toLowerCase().includes(search.toLowerCase()) ||
      cat.subcategories?.some((sub) =>
        sub.name.toLowerCase().includes(search.toLowerCase())
      );
    return matchesSearch;
  });

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setParentCategory(null);
    setModalOpen(true);
  };

  const handleAddSubcategory = (parent: Category) => {
    setEditingCategory(null);
    setParentCategory(parent);
    setModalOpen(true);
  };

  const handleCreate = () => {
    setEditingCategory(null);
    setParentCategory(null);
    setModalOpen(true);
  };

  const handleDelete = () => {
    if (deleteCategory) {
      deleteMutation.mutate(deleteCategory.id, {
        onSuccess: () => setDeleteCategory(null),
      });
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditingCategory(null);
    setParentCategory(null);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Categorías</h2>
            <p className="text-muted-foreground">
              Gestiona las categorías y subcategorías de productos
            </p>
          </div>
          <Button onClick={handleCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Nueva Categoría
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <FolderTree className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{categories.length}</p>
                <p className="text-sm text-muted-foreground">Categorías</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-500/10 p-2">
                <Layers className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {categories.reduce(
                    (acc, cat) => acc + (cat.subcategories?.length || 0),
                    0
                  )}
                </p>
                <p className="text-sm text-muted-foreground">Subcategorías</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-500/10 p-2">
                <FolderTree className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {categories.length +
                    categories.reduce(
                      (acc, cat) => acc + (cat.subcategories?.length || 0),
                      0
                    )}
                </p>
                <p className="text-sm text-muted-foreground">Total</p>
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar categorías..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Table */}
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">Orden</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Subcategorías</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin" />
                  </TableCell>
                </TableRow>
              ) : filteredCategories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center">
                    <p className="text-muted-foreground">
                      No se encontraron categorías
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredCategories.map((category) => (
                  <>
                    {/* Categoría padre */}
                    <TableRow key={category.id} className="bg-muted/30">
                      <TableCell className="font-medium">
                        {category.order}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {category.icon && (
                            <span className="text-xl">{category.icon}</span>
                          )}
                          <span className="font-semibold">{category.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {category.description || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {category.subcategories?.length || 0} subcategorías
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {category.isActive ? (
                          <Badge className="bg-green-500/10 text-green-700">
                            Activa
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-500/10 text-gray-700">
                            Inactiva
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleAddSubcategory(category)}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Sub
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(category)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteCategory(category)}
                            disabled={
                              (category.subcategories?.length || 0) > 0
                            }
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>

                    {/* Subcategorías */}
                    {category.subcategories?.map((sub) => (
                      <TableRow key={sub.id}>
                        <TableCell className="text-muted-foreground pl-8">
                          {sub.order}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 pl-6">
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            {sub.icon && (
                              <span className="text-lg">{sub.icon}</span>
                            )}
                            <span>{sub.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {sub.description || "-"}
                        </TableCell>
                        <TableCell>-</TableCell>
                        <TableCell>
                          {sub.isActive ? (
                            <Badge className="bg-green-500/10 text-green-700">
                              Activa
                            </Badge>
                          ) : (
                            <Badge className="bg-gray-500/10 text-gray-700">
                              Inactiva
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(sub)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteCategory(sub)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <CategoryModal
        open={modalOpen}
        onClose={handleCloseModal}
        category={editingCategory}
        parentCategory={parentCategory}
        categories={categories}
      />

      {/* Dialog Eliminar */}
      <AlertDialog
        open={!!deleteCategory}
        onOpenChange={() => setDeleteCategory(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar categoría?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción desactivará la categoría "{deleteCategory?.name}". Los
              productos asociados no se eliminarán.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Eliminar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
