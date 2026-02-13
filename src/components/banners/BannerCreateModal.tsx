import { useState, useRef } from "react";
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
import { Loader2, Plus, Upload, X, Search } from "lucide-react";
import { useCreateBanner, useShops } from "@/hooks/useBanners";
import { uploadBannerImage } from "@/services/supabase";
import type { Shop } from "@/services/api";

interface BannerCreateModalProps {
  open: boolean;
  onClose: () => void;
}

export function BannerCreateModal({ open, onClose }: BannerCreateModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [priority, setPriority] = useState("0");
  const [displayDuration, setDisplayDuration] = useState("5");
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [shopSearch, setShopSearch] = useState("");
  const [showShopList, setShowShopList] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createMutation = useCreateBanner();
  const { data: shopsData, isLoading: shopsLoading } = useShops(
    shopSearch.length >= 2 ? shopSearch : undefined
  );

  const shops = shopsData?.data || [];

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Por favor selecciona un archivo de imagen");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert("La imagen no debe superar 5MB");
        return;
      }
      setImageFile(file);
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
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSelectShop = (shop: Shop) => {
    setSelectedShop(shop);
    setShopSearch("");
    setShowShopList(false);
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setLinkUrl("");
    setPriority("0");
    setDisplayDuration("5");
    setSelectedShop(null);
    setShopSearch("");
    setShowShopList(false);
    setImageFile(null);
    setImagePreview(null);
    setUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (!selectedShop || !imageFile || !title.trim()) return;

    try {
      setUploading(true);

      // Upload image to Supabase
      const imageUrl = await uploadBannerImage(imageFile, selectedShop.id);

      // Create banner via API
      createMutation.mutate(
        {
          title: title.trim(),
          description: description.trim() || undefined,
          imageUrl,
          linkUrl: linkUrl.trim() || undefined,
          priority: parseInt(priority) || 0,
          displayDuration: parseInt(displayDuration) || 5,
          shopId: selectedShop.id,
        },
        {
          onSuccess: () => {
            resetForm();
            onClose();
          },
        }
      );
    } catch (error: any) {
      alert(error.message || "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const isSubmitting = uploading || createMutation.isPending;
  const canSubmit = title.trim() && selectedShop && imageFile && !isSubmitting;

  return (
    <Dialog
      open={open}
      onOpenChange={() => {
        if (!isSubmitting) {
          resetForm();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear Banner</DialogTitle>
          <DialogDescription>
            Crea un banner publicitario para mostrar en el Home de la app
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Titulo */}
          <div className="space-y-2">
            <Label htmlFor="title">Titulo *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Ofertas de Verano"
              maxLength={100}
            />
          </div>

          {/* Descripcion */}
          <div className="space-y-2">
            <Label htmlFor="description">Descripcion</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripcion opcional del banner"
              maxLength={500}
              rows={2}
            />
          </div>

          {/* Tienda */}
          <div className="space-y-2">
            <Label>Tienda *</Label>
            {selectedShop ? (
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/50">
                <div>
                  <p className="font-medium text-sm">{selectedShop.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedShop.type === "wholesaler" ? "Mayorista" : "Minorista"}
                    {selectedShop.shopCode && ` - ${selectedShop.shopCode}`}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedShop(null)}
                  className="h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={shopSearch}
                    onChange={(e) => {
                      setShopSearch(e.target.value);
                      setShowShopList(true);
                    }}
                    onFocus={() => setShowShopList(true)}
                    placeholder="Buscar tienda por nombre..."
                    className="pl-10"
                  />
                </div>
                {showShopList && (shopSearch.length >= 2) && (
                  <div className="absolute z-50 w-full mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover shadow-md">
                    {shopsLoading ? (
                      <div className="flex items-center justify-center p-4">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : shops.length === 0 ? (
                      <div className="p-4 text-center text-sm text-muted-foreground">
                        No se encontraron tiendas
                      </div>
                    ) : (
                      shops.map((shop) => (
                        <button
                          key={shop.id}
                          type="button"
                          onClick={() => handleSelectShop(shop)}
                          className="w-full px-4 py-2 text-left hover:bg-accent transition-colors"
                        >
                          <p className="text-sm font-medium">{shop.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {shop.type === "wholesaler" ? "Mayorista" : "Minorista"}
                            {shop.shopCode && ` - ${shop.shopCode}`}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Imagen */}
          <div className="space-y-2">
            <Label>Imagen del banner *</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />

            {imagePreview ? (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-40 object-cover rounded-lg border"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-8 w-8"
                  onClick={handleRemoveImage}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary hover:bg-secondary/50 transition-colors"
              >
                <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  Haz clic para seleccionar una imagen
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  PNG, JPG o WEBP (max. 5MB)
                </p>
              </div>
            )}
          </div>

          {/* Link URL */}
          <div className="space-y-2">
            <Label htmlFor="linkUrl">URL de destino (opcional)</Label>
            <Input
              id="linkUrl"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
            />
            <p className="text-xs text-muted-foreground">
              URL a la que llevara el banner al tocarlo
            </p>
          </div>

          {/* Prioridad */}
          <div className="space-y-2">
            <Label htmlFor="priority">Prioridad</Label>
            <Input
              id="priority"
              type="number"
              min="0"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              placeholder="0"
            />
            <p className="text-xs text-muted-foreground">
              Mayor numero = aparece primero en el carrusel
            </p>
          </div>

          {/* Duracion */}
          <div className="space-y-2">
            <Label htmlFor="displayDuration">Duracion (segundos)</Label>
            <Input
              id="displayDuration"
              type="number"
              min="2"
              max="30"
              value={displayDuration}
              onChange={(e) => setDisplayDuration(e.target.value)}
              placeholder="5"
            />
            <p className="text-xs text-muted-foreground">
              Segundos que se muestra el banner antes de pasar al siguiente
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              resetForm();
              onClose();
            }}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            {uploading ? "Subiendo imagen..." : "Crear Banner"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
