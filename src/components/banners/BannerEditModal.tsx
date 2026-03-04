import { useState, useRef, useEffect } from "react";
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
import { Loader2, Save, Upload, X } from "lucide-react";
import { useUpdateBanner } from "@/hooks/useBanners";
import { uploadBannerImage } from "@/services/supabase";
import type { Banner, TargetLocation } from "@/services/api";
import { LocationTargetSelector } from "./LocationTargetSelector";

interface BannerEditModalProps {
  banner: Banner | null;
  onClose: () => void;
}

export function BannerEditModal({ banner, onClose }: BannerEditModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [priority, setPriority] = useState("0");
  const [displayDuration, setDisplayDuration] = useState("5");
  const [placement, setPlacement] = useState<"home" | "map" | "both">("home");
  const [targetAudience, setTargetAudience] = useState<"all" | "client" | "retailer">("all");
  const [targetLocations, setTargetLocations] = useState<TargetLocation[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateMutation = useUpdateBanner();

  // Pre-cargar datos del banner cuando se abre
  useEffect(() => {
    if (banner) {
      setTitle(banner.title || "");
      setDescription(banner.description || "");
      setLinkUrl(banner.linkUrl || "");
      setPriority(String(banner.priority || 0));
      setDisplayDuration(String((banner as any).displayDuration || 5));
      setPlacement(banner.placement || "home");
      setTargetAudience((banner as any).targetAudience || "all");
      setTargetLocations(banner.targetLocations || []);
      setImageFile(null);
      setImagePreview(null);
    }
  }, [banner]);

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

  const handleRemoveNewImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (!banner || !title.trim()) return;

    try {
      setUploading(true);

      let imageUrl: string | undefined;

      // Si se selecciono una nueva imagen, subirla
      if (imageFile) {
        imageUrl = await uploadBannerImage(imageFile, banner.shopId);
      }

      const data: Record<string, any> = {
        title: title.trim(),
        description: description.trim() || undefined,
        linkUrl: linkUrl.trim() || undefined,
        priority: parseInt(priority) || 0,
        displayDuration: parseInt(displayDuration) || 5,
        placement,
        targetAudience,
        ...(targetLocations.length > 0 ? { targetLocations } : {}),
      };

      if (imageUrl) {
        data.imageUrl = imageUrl;
      }

      updateMutation.mutate(
        { id: banner.id, data },
        {
          onSuccess: () => onClose(),
        }
      );
    } catch (error: any) {
      alert(error.message || "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const isSubmitting = uploading || updateMutation.isPending;

  return (
    <Dialog open={!!banner} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Banner</DialogTitle>
          <DialogDescription>
            Modifica los datos del banner publicitario
          </DialogDescription>
        </DialogHeader>

        {banner && (
          <div className="space-y-4 py-2">
            {/* Tienda (solo lectura) */}
            <div className="space-y-2">
              <Label>Tienda</Label>
              <div className="p-3 rounded-lg border border-border bg-secondary/50">
                <p className="font-medium text-sm">{banner.shop?.name || "—"}</p>
                {banner.shop?.shopCode && (
                  <p className="text-xs text-muted-foreground">{banner.shop.shopCode}</p>
                )}
              </div>
            </div>

            {/* Ubicacion */}
            <div className="space-y-2">
              <Label>Ubicacion</Label>
              <Select value={placement} onValueChange={(v: "home" | "map" | "both") => setPlacement(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar ubicacion" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="home">Inicio (Home)</SelectItem>
                  <SelectItem value="map">Mapa</SelectItem>
                  <SelectItem value="both">Ambos</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Donde se mostrara el banner en la app
              </p>
            </div>

            {/* Audiencia */}
            <div className="space-y-2">
              <Label>Audiencia</Label>
              <Select value={targetAudience} onValueChange={(v: "all" | "client" | "retailer") => setTargetAudience(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar audiencia" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="client">Solo Clientes</SelectItem>
                  <SelectItem value="retailer">Solo Minoristas</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                A quienes se les mostrara este banner
              </p>
            </div>

            {/* Ubicaciones destino */}
            <LocationTargetSelector
              value={targetLocations}
              onChange={setTargetLocations}
            />

            {/* Titulo */}
            <div className="space-y-2">
              <Label htmlFor="edit-title">Titulo *</Label>
              <Input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Ofertas de Verano"
                maxLength={100}
              />
            </div>

            {/* Descripcion */}
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descripcion</Label>
              <Textarea
                id="edit-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descripcion opcional del banner"
                maxLength={500}
                rows={2}
              />
            </div>

            {/* Imagen */}
            <div className="space-y-2">
              <Label>Imagen del banner</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />

              {/* Nueva imagen seleccionada */}
              {imagePreview ? (
                <div className="space-y-2">
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Nueva imagen"
                      className="w-full h-40 object-cover rounded-lg border"
                    />
                    <div className="absolute top-2 left-2 bg-blue-600 text-white text-xs px-2 py-1 rounded">
                      Nueva imagen
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8"
                      onClick={handleRemoveNewImage}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : banner.imageUrl ? (
                <div className="space-y-2">
                  <div className="relative">
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      className="w-full h-40 object-cover rounded-lg border"
                    />
                    <div className="absolute top-2 left-2 bg-green-600 text-white text-xs px-2 py-1 rounded">
                      Imagen actual
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Cambiar imagen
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
                </div>
              )}
            </div>

            {/* Link URL */}
            <div className="space-y-2">
              <Label htmlFor="edit-linkUrl">URL de destino (opcional)</Label>
              <Input
                id="edit-linkUrl"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            {/* Prioridad */}
            <div className="space-y-2">
              <Label htmlFor="edit-priority">Prioridad</Label>
              <Input
                id="edit-priority"
                type="number"
                min="0"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Mayor numero = aparece primero en el carrusel
              </p>
            </div>

            {/* Duracion */}
            <div className="space-y-2">
              <Label htmlFor="edit-displayDuration">Duracion (segundos)</Label>
              <Input
                id="edit-displayDuration"
                type="number"
                min="2"
                max="30"
                value={displayDuration}
                onChange={(e) => setDisplayDuration(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Segundos que se muestra el banner antes de pasar al siguiente
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!title.trim() || isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {uploading ? "Subiendo imagen..." : "Guardar Cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
