'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface PriceFilterProps {
  min: number;
  max: number;
  onMinChange: (value: number) => void;
  onMaxChange: (value: number) => void;
  onClear: () => void;
}

export default function PriceFilter({
  min,
  max,
  onMinChange,
  onMaxChange,
  onClear,
}: PriceFilterProps) {
  const isFiltered = min !== 0 || max !== 10000;

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">Precio (USD)</h3>

      <div className="space-y-2">
        <div>
          <label className="mb-1 block text-sm text-muted-foreground">
            Precio mínimo
          </label>
          <Input
            type="number"
            min={0}
            max={10000}
            value={min}
            onChange={(e) => onMinChange(Number(e.target.value))}
            className="w-full"
            placeholder="$0 USD"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-muted-foreground">
            Precio máximo
          </label>
          <Input
            type="number"
            min={0}
            max={10000}
            value={max}
            onChange={(e) => onMaxChange(Number(e.target.value))}
            className="w-full"
            placeholder="$10,000 USD"
          />
        </div>

        <div className="text-sm text-muted-foreground">
          ${min.toLocaleString()} USD - ${max.toLocaleString()} USD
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
