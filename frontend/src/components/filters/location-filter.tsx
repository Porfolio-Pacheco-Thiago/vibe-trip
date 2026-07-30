'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface LocationFilterProps {
  country: string;
  city: string;
  neighborhood: string;
  onCountryChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onNeighborhoodChange: (value: string) => void;
  onClear: () => void;
}

export default function LocationFilter({
  country,
  city,
  neighborhood,
  onCountryChange,
  onCityChange,
  onNeighborhoodChange,
  onClear,
}: LocationFilterProps) {
  // Usar inputs de texto para búsqueda flexible en lugar de dropdowns estáticos
  // Esto permite buscar cualquier ubicación en la base de datos

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">Ubicación</h3>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="country" className="text-sm text-muted-foreground">
            País
          </Label>
          <Input
            id="country"
            value={country}
            onChange={(e) => onCountryChange(e.target.value)}
            placeholder="Ej: Argentina, Uruguay..."
            className="w-full"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="city" className="text-sm text-muted-foreground">
            Ciudad
          </Label>
          <Input
            id="city"
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
            placeholder="Ej: Buenos Aires, Montevideo..."
            className="w-full"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="neighborhood" className="text-sm text-muted-foreground">
            Localidad/Barrio
          </Label>
          <Input
            id="neighborhood"
            value={neighborhood}
            onChange={(e) => onNeighborhoodChange(e.target.value)}
            placeholder="Ej: Palermo, Pocitos..."
            className="w-full"
          />
        </div>
      </div>

      {(country || city || neighborhood) && (
        <Button
          variant="outline"
          onClick={onClear}
          className="w-full text-sm bg-transparent"
        >
          Limpiar filtro
        </Button>
      )}
    </div>
  );
}
