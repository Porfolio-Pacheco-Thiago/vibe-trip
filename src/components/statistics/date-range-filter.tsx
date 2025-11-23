'use client';

import { useState } from 'react';
import { CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { DateRange } from 'react-day-picker';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export type DateRangePreset = 
  | 'last7days'
  | 'last30days'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'allTime'
  | 'custom';

interface DateRangeFilterProps {
  dateRange: DateRange | undefined;
  onDateRangeChange: (range: DateRange | undefined) => void;
  preset: DateRangePreset;
  onPresetChange: (preset: DateRangePreset) => void;
}

const getPresetRange = (preset: DateRangePreset): DateRange | undefined => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  
  switch (preset) {
    case 'last7days':
      return {
        from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6),
        to: now,
      };
    case 'last30days':
      return {
        from: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29),
        to: now,
      };
    case 'thisMonth':
      return {
        from: new Date(year, month, 1),
        to: now,
      };
    case 'lastMonth': {
      const lastMonth = month === 0 ? 11 : month - 1;
      const lastMonthYear = month === 0 ? year - 1 : year;
      return {
        from: new Date(lastMonthYear, lastMonth, 1),
        to: new Date(year, month, 0), // Last day of previous month
      };
    }
    case 'thisYear':
      return {
        from: new Date(year, 0, 1),
        to: now,
      };
    case 'allTime':
      return undefined;
    case 'custom':
      return undefined;
    default:
      return undefined;
  }
};

export function DateRangeFilter({
  dateRange,
  onDateRangeChange,
  preset,
  onPresetChange,
}: DateRangeFilterProps) {
  const [tempRange, setTempRange] = useState<DateRange | undefined>(dateRange);

  const handlePresetChange = (value: DateRangePreset) => {
    onPresetChange(value);
    if (value !== 'custom') {
      const range = getPresetRange(value);
      onDateRangeChange(range);
      setTempRange(range);
    }
  };

  const handleCustomDateChange = (range: DateRange | undefined) => {
    setTempRange(range);
  };

  const applyCustomRange = () => {
    onDateRangeChange(tempRange);
    onPresetChange('custom');
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select value={preset} onValueChange={handlePresetChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Seleccionar período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="last7days">Últimos 7 días</SelectItem>
          <SelectItem value="last30days">Últimos 30 días</SelectItem>
          <SelectItem value="thisMonth">Este mes</SelectItem>
          <SelectItem value="lastMonth">Mes anterior</SelectItem>
          <SelectItem value="thisYear">Este año</SelectItem>
          <SelectItem value="allTime">Todo el tiempo</SelectItem>
          <SelectItem value="custom">Personalizado</SelectItem>
        </SelectContent>
      </Select>

      {preset === 'custom' && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                'w-[280px] justify-start text-left font-normal',
                !tempRange && 'text-muted-foreground'
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {tempRange?.from ? (
                tempRange.to ? (
                  <>
                    {format(tempRange.from, 'dd/MM/yyyy', { locale: es })} -{' '}
                    {format(tempRange.to, 'dd/MM/yyyy', { locale: es })}
                  </>
                ) : (
                  format(tempRange.from, 'dd/MM/yyyy', { locale: es })
                )
              ) : (
                <span>Seleccionar rango</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={tempRange?.from}
              selected={tempRange}
              onSelect={handleCustomDateChange}
              numberOfMonths={2}
              locale={es}
            />
            <div className="border-t p-3">
              <Button
                onClick={applyCustomRange}
                className="w-full"
                disabled={!tempRange?.from || !tempRange?.to}
              >
                Aplicar rango
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {preset !== 'allTime' && dateRange && (
        <div className="text-sm text-muted-foreground">
          {dateRange.from && dateRange.to && (
            <>
              {format(dateRange.from, 'dd MMM yyyy', { locale: es })} -{' '}
              {format(dateRange.to, 'dd MMM yyyy', { locale: es })}
            </>
          )}
        </div>
      )}
    </div>
  );
}
