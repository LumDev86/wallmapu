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
import { Banner } from "@/services/api";
import { Loader2, CheckCircle, Store, User, Upload, X, Image } from "lucide-react";
import { useApproveBanner } from "@/hooks/useBanners";
import { uploadBannerImage } from "@/services/supabase";

interface BannerApprovalModalProps {
  banner: Banner | null;
  onClose: () => void;
}

export function BannerApprovalModal({ banner, onClose }: BannerApprovalModalProps) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [priority, setPriority] = useState("0");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const approveMutation = useApproveBanner();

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
    if (!banner || !imageFile) return;

    try {
      setUploading(true);

      // Subir imagen a Supabase
      const imageUrl = await uploadBannerImage(imageFile, banner.shopId);

      // Aprobar banner con la URL de la imagen
      approveMutation.mutate(
        {
          id: banner.id,
          data: {
            imageUrl,
            linkUrl: linkUrl.trim() || undefined,
            priority: parseInt(priority) || 0,
          },
        },
        {
          onSuccess: () => {
            setImageFile(null);
            setImagePreview(null);
            setLinkUrl("");
            setPriority("0");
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
              {/* Upload de imagen */}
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
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!imageFile || isSubmitting}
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
