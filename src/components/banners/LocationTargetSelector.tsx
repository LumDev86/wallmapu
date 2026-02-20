import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MapPin, Plus, X } from "lucide-react";
import type { TargetLocation } from "@/services/api";

const PROVINCIAS_ARGENTINAS = [
  "Buenos Aires",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Ciudad Autonoma de Buenos Aires",
  "Cordoba",
  "Corrientes",
  "Entre Rios",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquen",
  "Rio Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucuman",
];

interface LocationTargetSelectorProps {
  value: TargetLocation[];
  onChange: (locations: TargetLocation[]) => void;
  readOnly?: boolean;
}

export function LocationTargetSelector({
  value,
  onChange,
  readOnly = false,
}: LocationTargetSelectorProps) {
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");

  const handleAdd = () => {
    if (!province || !city.trim()) return;

    // Avoid duplicates
    const exists = value.some(
      (loc) =>
        loc.province === province &&
        loc.city.toLowerCase() === city.trim().toLowerCase()
    );
    if (exists) return;

    onChange([...value, { province, city: city.trim() }]);
    setCity("");
  };

  const handleRemove = (index: number) => {
    if (readOnly) return;
    const updated = value.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Label>Ubicaciones destino *</Label>
        <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
      </div>

      {/* Location chips */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((loc, index) => (
            <Badge
              key={`${loc.province}-${loc.city}-${index}`}
              variant="secondary"
              className="flex items-center gap-1 px-3 py-1.5"
            >
              <MapPin className="h-3 w-3" />
              <span>
                {loc.city}, {loc.province}
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="ml-1 hover:text-destructive transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}

      {/* Add new location */}
      {!readOnly && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Select value={province} onValueChange={setProvince}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Provincia" />
              </SelectTrigger>
              <SelectContent>
                {PROVINCIAS_ARGENTINAS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ciudad"
              className="h-9"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAdd}
            disabled={!province || !city.trim()}
            className="h-9"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      )}

      {value.length === 0 && !readOnly && (
        <p className="text-xs text-muted-foreground">
          Agrega al menos una ubicacion donde se mostrara el banner
        </p>
      )}
    </div>
  );
}
