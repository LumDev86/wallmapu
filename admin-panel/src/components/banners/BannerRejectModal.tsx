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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Banner } from "@/services/api";
import { Loader2, XCircle, Store, User } from "lucide-react";
import { useRejectBanner } from "@/hooks/useBanners";

interface BannerRejectModalProps {
  banner: Banner | null;
  onClose: () => void;
}

export function BannerRejectModal({ banner, onClose }: BannerRejectModalProps) {
  const [reason, setReason] = useState("");

  const rejectMutation = useRejectBanner();

  const handleSubmit = () => {
    if (!banner || !reason.trim() || reason.trim().length < 10) return;

    rejectMutation.mutate(
      { id: banner.id, reason: reason.trim() },
      {
        onSuccess: () => {
          setReason("");
          onClose();
        },
      }
    );
  };

  return (
    <Dialog open={!!banner} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Rechazar Banner</DialogTitle>
          <DialogDescription>
            Indica el motivo del rechazo para informar al solicitante
          </DialogDescription>
        </DialogHeader>

        {banner && (
          <div className="space-y-6">
            {/* Información de la solicitud */}
            <div className="rounded-lg border border-border p-4 space-y-3">
              <h4 className="font-semibold">{banner.title}</h4>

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
            </div>

            {/* Motivo del rechazo */}
            <div className="space-y-2">
              <Label htmlFor="reason">Motivo del rechazo *</Label>
              <Textarea
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej: La imagen propuesta no cumple con los estándares de calidad..."
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                Mínimo 10 caracteres. Este mensaje será visible para el usuario.
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!reason.trim() || reason.trim().length < 10 || rejectMutation.isPending}
            variant="destructive"
          >
            {rejectMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="mr-2 h-4 w-4" />
            )}
            Rechazar Banner
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
