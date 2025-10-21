'use client';

import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

interface FilterSummaryProps {
  activeFiltersCount: number;
  onClearAll: () => void;
}

export default function FilterSummary({
  activeFiltersCount,
  onClearAll,
}: FilterSummaryProps) {
  if (activeFiltersCount === 0) return null;

  return (
    <div className="flex items-center justify-between rounded-md bg-primary/10 px-4 py-3">
      <span className="text-sm font-medium text-foreground">
        {activeFiltersCount} filtros activos
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={onClearAll}
        className="h-auto p-0 text-primary hover:text-primary-hover"
      >
        <X className="mr-1 h-4 w-4" />
        Limpiar todos
      </Button>
    </div>
  );
}
