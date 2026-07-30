import { useState, useEffect, useRef } from "react";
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
import { Loader2, Upload, X } from "lucide-react";
import { Category } from "@/services/api";
import { useCreateCategory, useUpdateCategory } from "@/hooks/useCategories";
import { uploadCategoryImage } from "@/services/supabase";

// Emojis predefinidos para subcategorías de mascotas/veterinaria
const EMOJI_CATEGORIES = {
  "Perros": ["🐕", "🐶", "🐩", "🦮", "🐕‍🦺", "🦴", "🐾"],
  "Gatos": ["🐈", "🐱", "🐈‍⬛", "😺", "😸", "🙀", "😻"],
  "Roedores": ["🐹", "🐭", "🐰", "🐇", "🐿️", "🦔"],
  "Aves": ["🐦", "🦜", "🐤", "🐥", "🦆", "🦉", "🦅", "🐧"],
  "Peces y acuáticos": ["🐠", "🐟", "🐡", "🦈", "🐙", "🦑", "🐚", "🦐"],
  "Reptiles": ["🐢", "🦎", "🐍", "🐊", "🦖", "🦕"],
  "Granja": ["🐴", "🐮", "🐷", "🐑", "🐐", "🦙", "🐔", "🦃"],
  "Salud y medicina": ["💊", "💉", "🩺", "🏥", "❤️‍🩹", "🩹", "⚕️", "🔬"],
  "Alimentación": ["🥩", "🍖", "🦴", "🥣", "🍲", "🥫", "🌾", "🥕"],
  "Higiene y cuidado": ["🛁", "✂️", "🧴", "🪮", "🧽", "🪥", "💅", "🧹"],
  "Accesorios": ["🏠", "🛏️", "🧸", "🎾", "🎀", "👔", "🎒", "📿"],
  "Transporte": ["🚗", "✈️", "🧳", "📦", "🏕️"],
};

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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();

  const isEditing = !!category;
  const isSubmitting = createMutation.isPending || updateMutation.isPending || uploading;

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
        setExistingImage((category as any).image || null);
        setImageFile(null);
        setImagePreview(null);
      } else if (parentCategory) {
        // Creando subcategoría
        setName("");
        setDescription("");
        setIcon("");
        setOrder("0");
        setIsActive(true);
        setSelectedParentId(parentCategory.id);
        setExistingImage(null);
        setImageFile(null);
        setImagePreview(null);
      } else {
        // Creando categoría nueva
        setName("");
        setDescription("");
        setIcon("");
        setOrder("0");
        setIsActive(true);
        setSelectedParentId("");
        setExistingImage(null);
        setImageFile(null);
        setImagePreview(null);
      }
    }
  }, [open, category, parentCategory]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validar tipo de archivo
      if (!file.type.startsWith('image/')) {
        alert('Por favor selecciona un archivo de imagen');
        return;
      }
      // Validar tamaño (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        alert('La imagen no debe superar 2MB');
        return;
      }
      setImageFile(file);
      setExistingImage(null);
      // Crear preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setExistingImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) return;

    try {
      setUploading(true);

      let imageUrl: string | undefined = existingImage || undefined;

      // Si hay una nueva imagen, subirla
      if (imageFile) {
        imageUrl = await uploadCategoryImage(imageFile, name.trim());
      }

      const data = {
        name: name.trim(),
        description: description.trim() || undefined,
        icon: icon.trim() || undefined,
        image: imageUrl,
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
    } catch (error: any) {
      alert(error.message || 'Error al subir la imagen');
    } finally {
      setUploading(false);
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

          {/* Input de imagen */}
          <div className="space-y-2">
            <Label>Imagen (opcional)</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />

            {imagePreview || existingImage ? (
              <div className="relative">
                <img
                  src={imagePreview || existingImage || ''}
                  alt="Preview"
                  className="w-full h-32 object-cover rounded-lg border"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-7 w-7"
                  onClick={handleRemoveImage}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary hover:bg-secondary/50 transition-colors"
              >
                <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  Toca para subir imagen
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  PNG, JPG o WEBP (máx. 2MB)
                </p>
              </div>
            )}
          </div>

          {/* Selector de ícono/emoji para subcategorías */}
          {(parentCategory || selectedParentId || category?.parentId) && (
            <div className="space-y-2">
              <Label>Ícono</Label>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-12 w-12 rounded-lg border-2 border-dashed border-border flex items-center justify-center text-2xl bg-muted/50">
                  {icon || "?"}
                </div>
                {icon && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIcon("")}
                    className="text-muted-foreground"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Quitar
                  </Button>
                )}
              </div>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2">
                {Object.entries(EMOJI_CATEGORIES).map(([categoryName, emojis]) => (
                  <div key={categoryName} className="mb-2">
                    <p className="text-xs font-medium text-muted-foreground mb-1 px-1">
                      {categoryName}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {emojis.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setIcon(emoji)}
                          className={`h-8 w-8 rounded-md text-lg hover:bg-primary/20 transition-colors flex items-center justify-center ${
                            icon === emoji ? "bg-primary/30 ring-2 ring-primary" : "hover:bg-muted"
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ícono manual para categorías principales */}
          {!parentCategory && !selectedParentId && !category?.parentId && (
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
          )}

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
