import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { Category } from "@/services/api";
import { useCreateCategory, useUpdateCategory } from "@/hooks/useCategories";

interface CategoryModalProps {
  open: boolean;
  onClose: () => void;
  category: Category | null;
  parentCategory: Category | null;
  categories: Category[];
}

export function CategoryModal({
  open,
  onClose,
  category,
  parentCategory,
  categories,
}: CategoryModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("");
  const [order, setOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [selectedParentId, setSelectedParentId] = useState<string>("");

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();

  const isEditing = !!category;
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  // Resetear formulario cuando cambia el modal
  useEffect(() => {
    if (open) {
      if (category) {
        // Editando categoría existente
        setName(category.name);
        setDescription(category.description || "");
        setIcon(category.icon || "");
        setOrder(String(category.order));
        setIsActive(category.isActive);
        setSelectedParentId(category.parentId || "");
      } else if (parentCategory) {
        // Creando subcategoría
        setName("");
        setDescription("");
        setIcon("");
        setOrder("0");
        setIsActive(true);
        setSelectedParentId(parentCategory.id);
      } else {
        // Creando categoría nueva
        setName("");
        setDescription("");
        setIcon("");
        setOrder("0");
        setIsActive(true);
        setSelectedParentId("");
      }
    }
  }, [open, category, parentCategory]);

  const handleSubmit = async () => {
    if (!name.trim()) return;

    const data = {
      name: name.trim(),
      description: description.trim() || undefined,
      icon: icon.trim() || undefined,
      order: parseInt(order) || 0,
      isActive,
      parentId: selectedParentId || undefined,
    };

    if (isEditing && category) {
      updateMutation.mutate(
        { id: category.id, data },
        { onSuccess: onClose }
      );
    } else {
      createMutation.mutate(data, { onSuccess: onClose });
    }
  };

  const getTitle = () => {
    if (isEditing) {
      return category?.parentId ? "Editar Subcategoría" : "Editar Categoría";
    }
    return parentCategory ? "Nueva Subcategoría" : "Nueva Categoría";
  };

  const getDescription = () => {
    if (parentCategory) {
      return `Subcategoría de "${parentCategory.name}"`;
    }
    if (isEditing && category?.parentId) {
      const parent = categories.find((c) => c.id === category.parentId);
      return parent ? `Subcategoría de "${parent.name}"` : "";
    }
    return "Completa los datos de la categoría";
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{getTitle()}</DialogTitle>
          <DialogDescription>{getDescription()}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Alimentos"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripción de la categoría..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="icon">Ícono (emoji)</Label>
              <Input
                id="icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="🐕"
                maxLength={4}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="order">Orden</Label>
              <Input
                id="order"
                type="number"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          {/* Selector de categoría padre (solo si no viene de parentCategory) */}
          {!parentCategory && !category?.parentId && (
            <div className="space-y-2">
              <Label>Categoría padre (opcional)</Label>
              <Select
                value={selectedParentId || "none"}
                onValueChange={(value) => setSelectedParentId(value === "none" ? "" : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Ninguna (categoría principal)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Ninguna (categoría principal)</SelectItem>
                  {categories
                    .filter((c) => c.id !== category?.id)
                    .map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.icon} {cat.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Si seleccionas una categoría padre, esta será una subcategoría
              </p>
            </div>
          )}

          {isEditing && (
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Estado</Label>
                <p className="text-sm text-muted-foreground">
                  {isActive ? "La categoría está activa" : "La categoría está inactiva"}
                </p>
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={!name.trim() || isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? "Guardar cambios" : "Crear categoría"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
