'use client';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

const activityTypes = [
  'Restaurante',
  'Tour',
  'Hotel',
  'Museo',
  'Clase',
  'Paseo',
  'Visita',
];

interface TypeFilterProps {
  selectedTypes: string[];
  onToggleType: (type: string) => void;
  onClear: () => void;
}

export default function TypeFilter({
  selectedTypes,
  onToggleType,
  onClear,
}: TypeFilterProps) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">Tipo de Actividad</h3>

      <div className="space-y-2">
        {activityTypes.map((type) => (
          <div key={type} className="flex items-center gap-2">
            <Checkbox
              id={type}
              checked={selectedTypes.includes(type)}
              onCheckedChange={() => onToggleType(type)}
            />
            <label
              htmlFor={type}
              className="cursor-pointer text-sm text-muted-foreground"
            >
              {type}
            </label>
          </div>
        ))}
      </div>

      {selectedTypes.length > 0 && (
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
