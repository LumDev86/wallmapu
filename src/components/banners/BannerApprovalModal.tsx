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
import { Banner, TargetLocation } from "@/services/api";
import { Loader2, CheckCircle, Store, User, Upload, X, Image } from "lucide-react";
import { useApproveBanner } from "@/hooks/useBanners";
import { uploadBannerImage } from "@/services/supabase";
import { LocationTargetSelector } from "./LocationTargetSelector";

interface BannerApprovalModalProps {
  banner: Banner | null;
  onClose: () => void;
}

export function BannerApprovalModal({ banner, onClose }: BannerApprovalModalProps) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [priority, setPriority] = useState("0");
  const [targetLocations, setTargetLocations] = useState<TargetLocation[]>(
    banner?.targetLocations || []
  );
  const [uploading, setUploading] = useState(false);
  const [useExistingImage, setUseExistingImage] = useState(true); // Usar imagen del usuario por defecto
  const fileInputRef = useRef<HTMLInputElement>(null);

  const approveMutation = useApproveBanner();

  // Sync targetLocations when banner changes
  useEffect(() => {
    if (banner) {
      setTargetLocations(banner.targetLocations || []);
    }
  }, [banner]);

  // Verificar si el banner ya tiene imagen subida por el usuario
  const hasUserImage = !!banner?.imageUrl;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validar tipo de archivo
      if (!file.type.startsWith('image/')) {
        alert('Por favor selecciona un archivo de imagen');
        return;
      }
      // Validar tamaño (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('La imagen no debe superar 5MB');
        return;
      }
      setImageFile(file);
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
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    if (!banner) return;

    // Si no hay imagen del usuario ni nueva imagen, no permitir aprobar
    if (!hasUserImage && !imageFile) {
      alert('Debes subir una imagen para el banner');
      return;
    }

    try {
      setUploading(true);

      let finalImageUrl = banner.imageUrl; // Usar imagen existente por defecto

      // Si el admin subió una nueva imagen, usarla en lugar de la del usuario
      if (imageFile) {
        finalImageUrl = await uploadBannerImage(imageFile, banner.shopId);
      }

      // Aprobar banner con la URL de la imagen
      approveMutation.mutate(
        {
          id: banner.id,
          data: {
            imageUrl: finalImageUrl,
            linkUrl: linkUrl.trim() || undefined,
            priority: parseInt(priority) || 0,
            targetLocations: targetLocations.length > 0 ? targetLocations : undefined,
          },
        },
        {
          onSuccess: () => {
            setImageFile(null);
            setImagePreview(null);
            setLinkUrl("");
            setPriority("0");
            setTargetLocations([]);
            setUseExistingImage(true);
            onClose();
          },
        }
      );
    } catch (error: any) {
      alert(error.message || 'Error al subir la imagen');
    } finally {
      setUploading(false);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isSubmitting = uploading || approveMutation.isPending;

  return (
    <Dialog open={!!banner} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Aprobar Banner</DialogTitle>
          <DialogDescription>
            Revisa la solicitud y sube la imagen del banner
          </DialogDescription>
        </DialogHeader>

        {banner && (
          <div className="space-y-6">
            {/* Información de la solicitud */}
            <div className="rounded-lg border border-border p-4 space-y-3">
              <h4 className="font-semibold text-lg">{banner.title}</h4>

              {banner.description && (
                <p className="text-sm text-muted-foreground">{banner.description}</p>
              )}

              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-muted-foreground" />
                  <span>{banner.shop?.name || "Tienda"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span>{banner.user?.name || "Usuario"}</span>
                </div>
              </div>

              {banner.requestMessage && (
                <div className="mt-3 p-3 bg-secondary rounded-md">
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Mensaje del solicitante:
                  </p>
                  <p className="text-sm">{banner.requestMessage}</p>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Solicitado: {formatDate(banner.createdAt)}
              </p>
            </div>

            {/* Formulario de aprobación */}
            <div className="space-y-4">
              {/* Imagen del banner */}
              <div className="space-y-2">
                <Label>Imagen del banner {!hasUserImage && '*'}</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {/* Mostrar imagen subida por el usuario */}
                {hasUserImage && !imagePreview && (
                  <div className="space-y-2">
                    <div className="relative">
                      <img
                        src={banner.imageUrl}
                        alt="Imagen del usuario"
                        className="w-full h-40 object-cover rounded-lg border"
                      />
                      <div className="absolute top-2 left-2 bg-green-600 text-white text-xs px-2 py-1 rounded">
                        Imagen del usuario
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
                      Cambiar imagen (opcional)
                    </Button>
                  </div>
                )}

                {/* Mostrar imagen nueva seleccionada por el admin */}
                {imagePreview && (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Preview"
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
                      onClick={handleRemoveImage}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {/* Mostrar selector si no hay imagen */}
                {!hasUserImage && !imagePreview && (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary hover:bg-secondary/50 transition-colors"
                  >
                    <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Haz clic para seleccionar una imagen
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      PNG, JPG o WEBP (máx. 5MB)
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="linkUrl">URL de destino (opcional)</Label>
                <Input
                  id="linkUrl"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://wallmapu.com/shop/..."
                />
                <p className="text-xs text-muted-foreground">
                  URL a la que llevará el banner al tocarlo
                </p>
              </div>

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
                  Mayor número = aparece primero en el carrusel
                </p>
              </div>

              {/* Ubicaciones destino */}
              <LocationTargetSelector
                value={targetLocations}
                onChange={setTargetLocations}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={(!hasUserImage && !imageFile) || isSubmitting}
            className="bg-green-600 hover:bg-green-700"
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle className="mr-2 h-4 w-4" />
            )}
            {uploading ? "Subiendo imagen..." : "Aprobar Banner"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
