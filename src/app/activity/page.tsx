'use client';

import { useState, useMemo, useEffect } from 'react';
import { activityService, type AppActivity } from '@/services/activityService';
import TrendingCarousel from '@/components/activities/trending-carousel';
import ActivityList from '@/components/activities/activity-list';
import SearchBar from '@/components/search/search-bar';
import LocationFilter from '@/components/filters/location-filter';
import TypeFilter from '@/components/filters/type-filter';
import RatingFilter from '@/components/filters/rating-filter';
import PriceFilter from '@/components/filters/price-filter';
import AvailabilityFilter from '@/components/filters/availability-filter';
import FilterSummary from '@/components/filters/filter-summary';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { format } from 'date-fns';

export default function ActivitiesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    location: { country: '', city: '', neighborhood: '' },
    types: [] as string[],
    rating: { min: 1, max: 5 },
    price: { min: 0, max: 10000 },
    availability: null as Date | null,
  });

  // Cargar actividades desde la API
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    activityService
      .fetchAppActivities()
      .then((data: AppActivity[]) => {
        if (mounted) {
          setActivities(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        console.error('Error al cargar actividades:', err);
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Error desconocido');
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredActivities = useMemo(() => {
    const filtered = activities.filter((activity) => {
      // Search
      if (
        searchQuery &&
        !activity.name.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      // Location
      if (
        filters.location.neighborhood &&
        activity.location.neighborhood !== filters.location.neighborhood
      ) {
        return false;
      } else if (
        filters.location.city &&
        activity.location.city !== filters.location.city
      ) {
        return false;
      } else if (
        filters.location.country &&
        activity.location.country !== filters.location.country
      ) {
        return false;
      }
      // Type
      if (filters.types.length > 0 && !filters.types.includes(activity.type)) {
        return false;
      }
      // Rating - Solo filtrar si la actividad tiene rating asignado
      if (activity.rating > 0) {
        if (
          activity.rating < filters.rating.min ||
          activity.rating > filters.rating.max
        ) {
          return false;
        }
      }
      // Price
      if (
        activity.price < filters.price.min ||
        activity.price > filters.price.max
      ) {
        return false;
      }
      // Availability
      if (filters.availability) {
        const dateStr = format(filters.availability, 'yyyy-MM-dd');
        if (!activity.availableDates?.includes(dateStr)) {
          return false;
        }
      }
      return true;
    });
    
    return filtered;
  }, [searchQuery, filters, activities]);

  // Top 10 más populares (basado en rating y reviews)
  const topPopular = useMemo(() => {
    return [...activities]
      .sort((a, b) => {
        // Ordenar por rating primero, luego por reviews
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.reviews - a.reviews;
      })
      .slice(0, 10);
  }, [activities]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (
      filters.location.country ||
      filters.location.city ||
      filters.location.neighborhood
    )
      count++;
    if (filters.types.length > 0) count++;
    if (filters.rating.min !== 1 || filters.rating.max !== 5) count++;
    if (filters.price.min !== 0 || filters.price.max !== 10000) count++;
    if (filters.availability) count++;
    return count;
  }, [filters]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilters({
      location: { country: '', city: '', neighborhood: '' },
      types: [],
      rating: { min: 1, max: 5 },
      price: { min: 0, max: 10000 },
      availability: null,
    });
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border bg-card px-4 py-10 md:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl flex flex-col items-center text-center gap-4">
          <h1 className="text-3xl md:text-4xl font-extrabold text-primary drop-shadow-sm">
            Explorá actividades
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-2">
            Encontrá experiencias únicas y reservá tu próxima aventura
          </p>
          <div className="w-full flex flex-col md:flex-row gap-3 items-center justify-center mt-2">
            <div className="flex-1 w-full max-w-xl">
              <SearchBar value={searchQuery} onChange={setSearchQuery} />
            </div>
            <Button
              variant="default"
              size="lg"
              className="flex items-center gap-2 px-6 py-3 font-semibold text-base shadow-md"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-controls="filters-panel"
            >
              <span>Filtros</span>
              {activeFiltersCount > 0 && (
                <span className="ml-1 text-xs bg-primary/10 text-primary rounded px-2 py-0.5">
                  {activeFiltersCount}
                </span>
              )}
              {showFilters ? (
                <ChevronUp className="ml-2 size-5" />
              ) : (
                <ChevronDown className="ml-2 size-5" />
              )}
            </Button>
          </div>
          {activeFiltersCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="mt-2"
            >
              Limpiar filtros
            </Button>
          )}
          {showFilters && (
            <div
              id="filters-panel"
              className="mt-8 mx-auto max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 bg-background/80 rounded-2xl p-6 border border-border shadow-lg"
            >
              <LocationFilter
                country={filters.location.country}
                city={filters.location.city}
                neighborhood={filters.location.neighborhood}
                onCountryChange={(country) =>
                  setFilters((f) => ({
                    ...f,
                    location: {
                      ...f.location,
                      country,
                      city: '',
                      neighborhood: '',
                    },
                  }))
                }
                onCityChange={(city) =>
                  setFilters((f) => ({
                    ...f,
                    location: { ...f.location, city, neighborhood: '' },
                  }))
                }
                onNeighborhoodChange={(neighborhood) =>
                  setFilters((f) => ({
                    ...f,
                    location: { ...f.location, neighborhood },
                  }))
                }
                onClear={() =>
                  setFilters((f) => ({
                    ...f,
                    location: { country: '', city: '', neighborhood: '' },
                  }))
                }
              />
              <TypeFilter
                selectedTypes={filters.types}
                onToggleType={(type) =>
                  setFilters((f) => ({
                    ...f,
                    types: f.types.includes(type)
                      ? f.types.filter((t) => t !== type)
                      : [...f.types, type],
                  }))
                }
                onClear={() => setFilters((f) => ({ ...f, types: [] }))}
              />
              <RatingFilter
                min={filters.rating.min}
                max={filters.rating.max}
                onChange={([min, max]) =>
                  setFilters((f) => ({ ...f, rating: { min, max } }))
                }
                onClear={() =>
                  setFilters((f) => ({ ...f, rating: { min: 1, max: 5 } }))
                }
              />
              <PriceFilter
                min={filters.price.min}
                max={filters.price.max}
                onMinChange={(min) =>
                  setFilters((f) => ({ ...f, price: { ...f.price, min } }))
                }
                onMaxChange={(max) =>
                  setFilters((f) => ({ ...f, price: { ...f.price, max } }))
                }
                onClear={() =>
                  setFilters((f) => ({ ...f, price: { min: 0, max: 10000 } }))
                }
              />
              <AvailabilityFilter
                selectedDate={filters.availability}
                onDateChange={(availability) =>
                  setFilters((f) => ({ ...f, availability }))
                }
                onClear={() =>
                  setFilters((f) => ({ ...f, availability: null }))
                }
              />
            </div>
          )}
          <FilterSummary
            activeFiltersCount={activeFiltersCount}
            onClearAll={clearAllFilters}
          />
        </div>
      </section>
      {/* TOP 10 MÁS POPULARES */}
      {!loading && !error && topPopular.length > 0 && (
        <section className="px-4 py-6 md:px-6 lg:px-8 bg-gradient-to-r from-primary/5 to-blue-50 dark:from-primary/10 dark:to-blue-950/20">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-foreground md:text-3xl flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" className="text-yellow-500" viewBox="0 0 16 16">
                  <path d="M3.612 15.443c-.386.198-.824-.149-.746-.592l.83-4.73L.173 6.765c-.329-.314-.158-.888.283-.95l4.898-.696L7.538.792c.197-.39.73-.39.927 0l2.184 4.327 4.898.696c.441.062.612.636.282.95l-3.522 3.356.83 4.73c.078.443-.36.79-.746.592L8 13.187l-4.389 2.256z"/>
                </svg>
                Top 10 Más Populares
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Las actividades mejor valoradas y más reservadas
              </p>
            </div>
          </div>
          <TrendingCarousel activities={topPopular} />
        </section>
      )}
      <section className="px-4 py-6 md:px-6 lg:px-8">
        <h2 className="mb-4 text-xl font-bold text-foreground md:text-2xl">
          Todas las Actividades
        </h2>
        {loading ? (
          <div className="py-12 text-center">
            <p className="text-lg text-muted-foreground">Cargando actividades...</p>
          </div>
        ) : error ? (
          <div className="py-12 text-center">
            <p className="text-lg text-destructive mb-4">Error: {error}</p>
            <Button
              onClick={() => window.location.reload()}
              className="bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              Reintentar
            </Button>
          </div>
        ) : filteredActivities.length > 0 ? (
          <ActivityList activities={filteredActivities} />
        ) : (
          <div className="py-12 text-center">
            <p className="text-lg text-muted-foreground">
              No se encontraron resultados
            </p>
            <Button
              onClick={clearAllFilters}
              className="mt-4 bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}
