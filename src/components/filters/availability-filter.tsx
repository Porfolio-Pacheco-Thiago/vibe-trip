'use client';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface AvailabilityFilterProps {
  selectedDate: Date | null;
  onDateChange: (date: Date | null) => void;
  onClear: () => void;
}

export default function AvailabilityFilter({
  selectedDate,
  onDateChange,
  onClear,
}: AvailabilityFilterProps) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">Disponibilidad</h3>

      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-start text-left font-normal bg-transparent"
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {selectedDate
              ? format(selectedDate, 'PPP', { locale: es })
              : 'Seleccionar fecha'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={selectedDate || undefined}
            onSelect={(date) => onDateChange(date || null)}
            disabled={(date) => date < new Date()}
            initialFocus
          />
        </PopoverContent>
      </Popover>

      {selectedDate && (
        <Button
          variant="outline"
          onClick={onClear}
          className="w-full text-sm bg-transparent"
        >
          Limpiar fecha
        </Button>
      )}
    </div>
  );
}
