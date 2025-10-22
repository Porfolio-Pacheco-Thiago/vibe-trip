'use client';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

interface RatingFilterProps {
  min: number;
  max: number;
  onChange: (values: number[]) => void;
  onClear: () => void;
}

export default function RatingFilter({
  min,
  max,
  onChange,
  onClear,
}: RatingFilterProps) {
  const isFiltered = min !== 1 || max !== 5;

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">Calificación</h3>

      <div className="space-y-4">
        <div className="px-2">
          <Slider
            min={1}
            max={5}
            step={0.1}
            value={[min, max]}
            onValueChange={onChange}
            className="w-full"
          />
        </div>

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {min.toFixed(1)}★ - {max.toFixed(1)}★
          </span>
        </div>
      </div>

      {isFiltered && (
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
