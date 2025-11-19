'use client';

import { Button } from '@/components/ui/button';
import { Calendar, Clock, List, X } from 'lucide-react';

export type BookingFilterType = 'all' | 'active' | 'past' | 'cancelled';

interface BookingFilterProps {
  selectedFilter: BookingFilterType;
  onFilterChange: (filter: BookingFilterType) => void;
  counts?: {
    all: number;
    active: number;
    past: number;
    cancelled: number;
  };
}

export default function BookingFilter({
  selectedFilter,
  onFilterChange,
  counts,
}: BookingFilterProps) {
  const filters: { value: BookingFilterType; label: string; icon: React.ReactNode }[] = [
    {
      value: 'all',
      label: 'Todas',
      icon: <List className="h-4 w-4" />,
    },
    {
      value: 'active',
      label: 'Activas',
      icon: <Clock className="h-4 w-4" />,
    },
    {
      value: 'past',
      label: 'Pasadas',
      icon: <Calendar className="h-4 w-4" />,
    },
    {
      value: 'cancelled',
      label: 'Canceladas',
      icon: <X className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {filters.map((filter) => {
        const isSelected = selectedFilter === filter.value;
        return (
          <Button
            key={filter.value}
            type="button"
            variant={isSelected ? 'default' : 'outline'}
            size="sm"
            onClick={() => onFilterChange(filter.value)}
            className="gap-2 cursor-pointer"
          >
            {filter.icon}
            {filter.label}
            {counts && (
              <span 
                className={`ml-1 px-1.5 py-0.5 text-xs rounded-full ${
                  isSelected 
                    ? 'bg-primary-foreground/20 text-primary-foreground' 
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {counts[filter.value]}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
