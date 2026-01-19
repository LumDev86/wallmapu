import { useState } from "react";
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
import { Loader2, CheckCircle, Store, User } from "lucide-react";
import { useApproveBanner } from "@/hooks/useBanners";

interface BannerApprovalModalProps {
  banner: Banner | null;
  onClose: () => void;
}

export function BannerApprovalModal({ banner, onClose }: BannerApprovalModalProps) {
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [priority, setPriority] = useState("0");

  const approveMutation = useApproveBanner();

  const handleSubmit = () => {
    if (!banner || !imageUrl.trim()) return;

    approveMutation.mutate(
      {
        id: banner.id,
        data: {
          imageUrl: imageUrl.trim(),
          linkUrl: linkUrl.trim() || undefined,
          priority: parseInt(priority) || 0,
        },
      },
      {
        onSuccess: () => {
          setImageUrl("");
          setLinkUrl("");
          setPriority("0");
          onClose();
        },
      }
    );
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
              <div className="space-y-2">
                <Label htmlFor="imageUrl">URL de la imagen *</Label>
                <Input
                  id="imageUrl"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://storage.supabase.com/banners/..."
                />
                <p className="text-xs text-muted-foreground">
                  Sube la imagen a Supabase Storage y pega la URL aquí
                </p>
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
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!imageUrl.trim() || approveMutation.isPending}
            className="bg-green-600 hover:bg-green-700"
          >
            {approveMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle className="mr-2 h-4 w-4" />
            )}
            Aprobar Banner
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
