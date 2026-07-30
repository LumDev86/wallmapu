import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useCategories, useDeleteCategory, useUpdateCategory } from "@/hooks/useCategories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Search,
  Plus,
  Loader2,
  Edit,
  Trash2,
  ChevronDown,
  ChevronRight,
  FolderTree,
  Layers,
  ImageIcon,
  Eye,
  EyeOff,
} from "lucide-react";
import { Category } from "@/services/api";
import { CategoryModal } from "@/components/categories/CategoryModal";

export default function CategoriesPage() {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [parentCategory, setParentCategory] = useState<Category | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<Category | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const { data, isLoading } = useCategories();
  const deleteMutation = useDeleteCategory();
  const updateMutation = useUpdateCategory();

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

  const toggleExpand = (categoryId: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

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

  const handleToggleActive = (cat: Category) => {
    updateMutation.mutate({
      id: cat.id,
      data: { isActive: !cat.isActive },
    });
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

  // Renderizar imagen o placeholder
  const renderCategoryImage = (category: { icon?: string; image?: string }, size: "sm" | "md" = "md") => {
    const sizeClasses = size === "sm" ? "h-8 w-8" : "h-12 w-12";
    const imgSrc = category.image || category.icon;

    if (imgSrc && (imgSrc.startsWith("http") || imgSrc.startsWith("/"))) {
      return (
        <img
          src={imgSrc}
          alt="Categoría"
          className={`${sizeClasses} rounded-lg object-cover`}
        />
      );
    }

    if (category.icon) {
      return <span className="text-2xl">{category.icon}</span>;
    }

    return (
      <div className={`${sizeClasses} rounded-lg bg-muted flex items-center justify-center`}>
        <ImageIcon className="h-5 w-5 text-muted-foreground" />
      </div>
    );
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
              <div className="rounded-lg bg-primary/10 p-2.5">
                <FolderTree className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{categories.length}</p>
                <p className="text-sm text-muted-foreground">Categorías principales</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-500/10 p-2.5">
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
              <div className="rounded-lg bg-green-500/10 p-2.5">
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

        {/* Categories List */}
        <div className="rounded-xl border border-border bg-card">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <FolderTree className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No se encontraron categorías</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredCategories.map((category) => {
                const isExpanded = expandedCategories.has(category.id);
                const hasSubcategories = (category.subcategories?.length || 0) > 0;

                return (
                  <div key={category.id}>
                    {/* Categoría principal */}
                    <div className="flex items-center gap-4 p-4 hover:bg-muted/50 transition-colors">
                      {/* Expand button */}
                      <button
                        onClick={() => hasSubcategories && toggleExpand(category.id)}
                        className={`p-1 rounded hover:bg-muted ${!hasSubcategories && "invisible"}`}
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>

                      {/* Image */}
                      {renderCategoryImage(category)}

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-foreground truncate">
                            {category.name}
                          </h3>
                          <Badge variant="outline" className="text-xs">
                            Orden: {category.order}
                          </Badge>
                          {!category.isActive && (
                            <Badge variant="secondary" className="text-xs">
                              Inactiva
                            </Badge>
                          )}
                        </div>
                        {category.description && (
                          <p className="text-sm text-muted-foreground truncate mt-0.5">
                            {category.description}
                          </p>
                        )}
                        {hasSubcategories && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {category.subcategories?.length} subcategorías
                          </p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleAddSubcategory(category)}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Subcategoría
                        </Button>
                        <button
                          onClick={() => handleToggleActive(category)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                            category.isActive
                              ? "bg-green-100 text-green-700 hover:bg-green-200"
                              : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                          }`}
                        >
                          {category.isActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          {category.isActive ? "Activa" : "Inactiva"}
                        </button>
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
                          disabled={hasSubcategories}
                          title={hasSubcategories ? "Elimina las subcategorías primero" : "Eliminar"}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {/* Subcategorías */}
                    {isExpanded && category.subcategories && category.subcategories.length > 0 && (
                      <div className="bg-muted/30">
                        {category.subcategories.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex items-center gap-4 p-4 pl-14 hover:bg-muted/50 transition-colors border-t border-border/50"
                          >
                            {/* Image */}
                            {renderCategoryImage(sub, "sm")}

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <h4 className="font-medium text-foreground truncate">
                                  {sub.name}
                                </h4>
                                <Badge variant="outline" className="text-xs">
                                  Orden: {sub.order}
                                </Badge>
                                {!sub.isActive && (
                                  <Badge variant="secondary" className="text-xs">
                                    Inactiva
                                  </Badge>
                                )}
                              </div>
                              {sub.description && (
                                <p className="text-sm text-muted-foreground truncate mt-0.5">
                                  {sub.description}
                                </p>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleToggleActive(sub)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                                  sub.isActive
                                    ? "bg-green-100 text-green-700 hover:bg-green-200"
                                    : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                                }`}
                              >
                                {sub.isActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                                {sub.isActive ? "Activa" : "Inactiva"}
                              </button>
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
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
