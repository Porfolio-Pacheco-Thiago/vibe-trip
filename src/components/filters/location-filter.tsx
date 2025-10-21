'use client';

import { locations } from '@/lib/activities-data';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
  const countries = Object.keys(locations);
  const cities =
    country && locations[country as keyof typeof locations]
      ? Object.keys(
          ((locations as Record<string, unknown>)[country] as Record<
            string,
            unknown
          >) || {}
        )
      : [];
  const neighborhoods: string[] =
    country &&
    city &&
    (
      (locations as Record<string, unknown>)[country] as Record<
        string,
        string[]
      >
    )[city]
      ? (
          (locations as Record<string, unknown>)[country] as Record<
            string,
            string[]
          >
        )[city]
      : [];

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-foreground">Ubicación</h3>

      <div className="space-y-2">
        <Select value={country} onValueChange={onCountryChange}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="País" />
          </SelectTrigger>
          <SelectContent>
            {countries.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={city} onValueChange={onCityChange} disabled={!country}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Ciudad" />
          </SelectTrigger>
          <SelectContent>
            {cities.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={neighborhood}
          onValueChange={onNeighborhoodChange}
          disabled={!city}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Localidad/Barrio" />
          </SelectTrigger>
          <SelectContent>
            {neighborhoods.map((n: string) => (
              <SelectItem key={n} value={n}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
