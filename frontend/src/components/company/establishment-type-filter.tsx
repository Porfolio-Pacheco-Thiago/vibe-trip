'use client';

import type { EstablishmentType } from '@/types/company';
import { Button } from '@/components/ui/button';
import { Building2, UtensilsCrossed, MapPin } from 'lucide-react';

interface EstablishmentTypeFilterProps {
  selectedType: EstablishmentType | 'all';
  onTypeChange: (type: EstablishmentType | 'all') => void;
}

export default function EstablishmentTypeFilter({
  selectedType,
  onTypeChange,
}: EstablishmentTypeFilterProps) {
  const filterOptions: { value: EstablishmentType | 'all'; label: string; icon: React.ReactNode }[] = [
    { 
      value: 'all', 
      label: 'Todos', 
      icon: null 
    },
    { 
      value: 'tours_agency', 
      label: 'Agencia de tours', 
      icon: <Building2 className="w-4 h-4" /> 
    },
    { 
      value: 'restaurant', 
      label: 'Establecimiento gastronómico', 
      icon: <UtensilsCrossed className="w-4 h-4" /> 
    },
    { 
      value: 'tour', 
      label: 'Tours', 
      icon: <MapPin className="w-4 h-4" /> 
    },
  ];

  return (
    <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 animate-fadeIn delay-200">
      <span className="text-sm font-medium text-muted-foreground self-center">
        Filtrar por tipo:
      </span>
      <div className="flex flex-wrap gap-2">
        {filterOptions.map((option) => (
          <Button
            key={option.value}
            variant={selectedType === option.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => onTypeChange(option.value)}
            className="transition-all duration-200 hover:scale-105"
          >
            {option.icon && <span className="mr-2">{option.icon}</span>}
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
