import { useState, useEffect, useRef } from "react";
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
import { MapPin, Plus, X, Loader2 } from "lucide-react";
import type { TargetLocation } from "@/services/api";

interface Provincia {
  id: string;
  nombre: string;
}

interface Localidad {
  id: string;
  nombre: string;
}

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
  const [citySearch, setCitySearch] = useState("");
  const [provincias, setProvincias] = useState<Provincia[]>([]);
  const [ciudades, setCiudades] = useState<Localidad[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [showCityList, setShowCityList] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);

  // Fetch provinces on mount
  useEffect(() => {
    fetch("https://apis.datos.gob.ar/georef/api/provincias?campos=id,nombre&max=25")
      .then((res) => res.json())
      .then((data) => {
        const sorted = (data.provincias || []).sort((a: Provincia, b: Provincia) =>
          a.nombre.localeCompare(b.nombre, "es")
        );
        setProvincias(sorted);
      })
      .catch(() => {});
  }, []);

  // Search cities when typing
  useEffect(() => {
    if (!province || citySearch.length < 2) {
      setCiudades([]);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      setLoadingCities(true);
      fetch(
        `https://apis.datos.gob.ar/georef/api/localidades?provincia=${encodeURIComponent(province)}&nombre=${encodeURIComponent(citySearch)}&campos=id,nombre&max=10`
      )
        .then((res) => res.json())
        .then((data) => {
          setCiudades(data.localidades || []);
          setShowCityList(true);
        })
        .catch(() => setCiudades([]))
        .finally(() => setLoadingCities(false));
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [province, citySearch]);

  const handleSelectCity = (ciudad: Localidad) => {
    const exists = value.some(
      (loc) => loc.province === province && loc.city === ciudad.nombre
    );
    if (!exists) {
      onChange([...value, { province, city: ciudad.nombre }]);
    }
    setCitySearch("");
    setCiudades([]);
    setShowCityList(false);
  };

  const handleRemove = (index: number) => {
    if (readOnly) return;
    onChange(value.filter((_, i) => i !== index));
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
            <Select
              value={province}
              onValueChange={(v) => {
                setProvince(v);
                setCitySearch("");
                setCiudades([]);
              }}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Provincia" />
              </SelectTrigger>
              <SelectContent>
                {provincias.map((p) => (
                  <SelectItem key={p.id} value={p.nombre}>
                    {p.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 relative">
            <Input
              ref={cityInputRef}
              value={citySearch}
              onChange={(e) => {
                setCitySearch(e.target.value);
                setShowCityList(true);
              }}
              onFocus={() => {
                if (ciudades.length > 0) setShowCityList(true);
              }}
              onBlur={() => {
                // Delay to allow click on suggestion
                setTimeout(() => setShowCityList(false), 200);
              }}
              placeholder={province ? "Buscar ciudad..." : "Selecciona provincia"}
              className="h-9"
              disabled={!province}
            />
            {showCityList && province && citySearch.length >= 2 && (
              <div className="absolute z-50 w-full mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover shadow-md">
                {loadingCities ? (
                  <div className="flex items-center justify-center p-3">
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </div>
                ) : ciudades.length === 0 ? (
                  <div className="p-3 text-center text-sm text-muted-foreground">
                    No se encontraron ciudades
                  </div>
                ) : (
                  ciudades.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectCity(c)}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-accent transition-colors"
                    >
                      {c.nombre}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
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
