'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { activityService, type AppActivity } from '@/services/activityService';
import { establishmentService, type EstablishmentOut } from '@/services/establishmentService';
import { getErrorMessage } from '@/lib/error-handler';
import TrendingCarousel from '@/components/activities/trending-carousel';
import ActivityList from '@/components/activities/activity-list';
import SearchBar from '@/components/search/search-bar';
import LocationFilter from '@/components/filters/location-filter';
import TypeFilter from '@/components/filters/type-filter';
import RatingFilter from '@/components/filters/rating-filter';
import PriceFilter from '@/components/filters/price-filter';
import AvailabilityFilter from '@/components/filters/availability-filter';
import { ActivityListLoading } from '@/components/activities/shared/activity-loading-states';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { SlidersHorizontal, X, MapPin, Star, TrendingUp, Navigation } from 'lucide-react';
import { format } from 'date-fns';

// Importar el mapa de forma dinámica para evitar problemas con SSR
const InteractiveSearchMap = dynamic(
  () => import('@/components/map/interactive-search-map'),
  { ssr: false }
);

// Constante de paginación
const PAGE_SIZE = 18;

export default function ActivitiesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [establishments, setEstablishments] = useState<EstablishmentOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 18; // 18 = 6 filas x 3 columnas (múltiplo perfecto de 3)
  
  const [sortBy, setSortBy] = useState<
    'popular' | 'price-asc' | 'price-desc' | 'rating'
  >('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filters, setFilters] = useState({
    location: { country: '', city: '', neighborhood: '' },
    types: [] as string[],
    rating: { min: 1, max: 5 },
    price: { min: 0, max: 10000 },
    availability: null as Date | null,
  });
  
  // Estados para mapa y geolocalización
  const [showMap, setShowMap] = useState(false);
  const [mapBounds, setMapBounds] = useState<{
    north: number;
    south: number;
    east: number;
    west: number;
  } | null>(null);
  const [selectedEstablishmentIds, setSelectedEstablishmentIds] = useState<number[]>([]);
  const [activitiesFromEstablishments, setActivitiesFromEstablishments] = useState<AppActivity[]>([]);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  // Estados para paginación
  const [displayedCount, setDisplayedCount] = useState(PAGE_SIZE);
  const loadMoreButtonRef = useRef<HTMLDivElement>(null);

  // Cargar actividades desde la API
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    console.log('📍 Fetching activities from:', `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/activities`);
    
    // Cargar ambos en paralelo
    Promise.all([
      activityService.fetchAppActivities(0, PAGE_SIZE),
      establishmentService.getPublicEstablishments()
    ])
      .then(([activitiesData, establishmentsData]) => {
        console.log('✅ Activities loaded:', activitiesData.length, 'activities');
        console.log('✅ Establishments loaded:', establishmentsData.length, 'establishments');
        if (mounted) {
          setActivities(activitiesData);
          setEstablishments(establishmentsData);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        console.error('❌ Error al cargar datos:', err);
        if (mounted) {
          setError(getErrorMessage(err));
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

  // Cargar actividades de los establecimientos seleccionados
  useEffect(() => {
    if (selectedEstablishmentIds.length === 0) {
      setActivitiesFromEstablishments([]);
      return;
    }

    let mounted = true;
    console.log('📍 Cargando actividades de', selectedEstablishmentIds.length, 'establecimientos...');

    // Cargar actividades de todos los establecimientos seleccionados en paralelo
    Promise.all(
      selectedEstablishmentIds.map(id => 
        establishmentService.getEstablishmentActivities(id)
          .catch(err => {
            console.error(`Error cargando actividades del establecimiento ${id}:`, err);
            return []; // Retornar array vacío en caso de error
          })
      )
    )
      .then(results => {
        // results es un array de arrays, necesitamos aplanarlo
        const allActivities = results.flat();
        console.log('✅ Actividades de establecimientos cargadas:', allActivities.length);
        
        if (mounted) {
          // TODO: Convertir las actividades del backend al formato AppActivity
          // Por ahora, asumimos que vienen en el formato correcto
          setActivitiesFromEstablishments(allActivities as AppActivity[]);
        }
      }, 400);
    } catch (err) {
      console.error('❌ Error loading more activities:', err);
      // No mostramos error fatal, solo dejamos de cargar más
      setHasMore(false);
    } finally {
      setLoadingMore(false);
  // Cargar actividades de los establecimientos seleccionados
  useEffect(() => {
    if (selectedEstablishmentIds.length === 0) {
      setActivitiesFromEstablishments([]);
      return;
    }

    let mounted = true;
    console.log('📍 Cargando actividades de', selectedEstablishmentIds.length, 'establecimientos...');

    // Cargar actividades de todos los establecimientos seleccionados en paralelo
    Promise.all(
      selectedEstablishmentIds.map(id => 
        establishmentService.getEstablishmentActivities(id)
          .catch(err => {
            console.error(`Error cargando actividades del establecimiento ${id}:`, err);
            return []; // Retornar array vacío en caso de error
          })
      )
    )
      .then(results => {
        // results es un array de arrays, necesitamos aplanarlo
        const allActivities = results.flat();
        console.log('✅ Actividades de establecimientos cargadas:', allActivities.length);
        
        if (mounted) {
          // TODO: Convertir las actividades del backend al formato AppActivity
          // Por ahora, asumimos que vienen en el formato correcto
          setActivitiesFromEstablishments(allActivities as AppActivity[]);
        }
      });

    return () => {
      mounted = false;
    };
  }, [selectedEstablishmentIds]);

  // Función para obtener ubicación del usuario
  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setUserLocation(location);
          // Opcional: filtrar por proximidad
          console.log('Ubicación del usuario:', location);
        },
        (error) => {
          console.error('Error obteniendo ubicación:', error);
          alert('No se pudo obtener tu ubicación. Verifica los permisos del navegador.');
        }
      );
    } else {
      alert('Tu navegador no soporta geolocalización');
  // Función para cargar más actividades
  const loadMoreActivities = async () => {
    if (loadingMore || !hasMore) return;
    
    // Guardamos la cantidad actual de actividades ANTES de cargar más
    const currentActivityCount = filteredActivities.length;
    
    setLoadingMore(true);
    const nextPage = page + 1;
    const skip = nextPage * PAGE_SIZE;
    
    console.log('📍 Loading more activities:', { page: nextPage, skip, limit: PAGE_SIZE, currentCount: currentActivityCount });
    
    try {
      const moreActivities = await activityService.fetchAppActivities(skip, PAGE_SIZE);
      console.log('✅ More activities loaded:', moreActivities.length);
      
      setActivities(prev => [...prev, ...moreActivities]);
      setPage(nextPage);
      setHasMore(moreActivities.length === PAGE_SIZE);
      
      // Scroll hacia la primera actividad nueva después de que React renderice
      setTimeout(() => {
        // En un grid de 3 columnas, la primera nueva tarjeta está en la posición currentActivityCount
        const activityCards = document.querySelectorAll('[data-activity-card]');
        const firstNewCard = activityCards[currentActivityCount];
        
        if (firstNewCard) {
          // Hacemos scroll para que la primera tarjeta nueva esté visible en la parte superior
          const offsetTop = firstNewCard.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo({
            top: offsetTop,
            behavior: 'smooth'
          });
        }
      }, 400);
    } catch (err) {
      console.error('❌ Error loading more activities:', err);
      // No mostramos error fatal, solo dejamos de cargar más
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  const filteredActivities = useMemo(() => {
    // Si hay un área seleccionada en el mapa, usar solo las actividades de esos establecimientos
    const sourceActivities = mapBounds && activitiesFromEstablishments.length > 0 
      ? activitiesFromEstablishments 
      : activities;

    let filtered = sourceActivities.filter((activity) => {
      // Search
      if (
        searchQuery &&
        !activity.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !activity.description?.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      
      // Nota: El filtro por área del mapa ya está aplicado al usar activitiesFromEstablishments
      // No necesitamos filtrar nuevamente aquí
      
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

    // Ordenamiento - Solo aplicar si el usuario cambió explícitamente el criterio de ordenamiento
    // o si hay filtros activos. De lo contrario, mantener el orden original del servidor (paginado)
    const hasActiveFiltersOrSearch = 
      searchQuery !== '' || 
      filters.location.country !== '' ||
      filters.location.city !== '' ||
      filters.location.neighborhood !== '' ||
      filters.types.length > 0 ||
      filters.rating.min !== 1 ||
      filters.rating.max !== 5 ||
      filters.price.min !== 0 ||
      filters.price.max !== 10000 ||
      filters.availability !== null;

    // Solo ordenar si hay filtros activos o el usuario cambió el sortBy
    // Esto evita que se reordenen las actividades cuando simplemente se cargan más páginas
    if (hasActiveFiltersOrSearch || sortBy !== 'popular') {
      switch (sortBy) {
        case 'popular':
          filtered = filtered.sort((a, b) => {
            if (b.rating !== a.rating) return b.rating - a.rating;
            return b.reviews - a.reviews;
          });
          break;
        case 'price-asc':
          filtered = filtered.sort((a, b) => a.price - b.price);
          break;
        case 'price-desc':
          filtered = filtered.sort((a, b) => b.price - a.price);
          break;
        case 'rating':
          filtered = filtered.sort((a, b) => b.rating - a.rating);
          break;
      }
    }

    return filtered;
  }, [searchQuery, filters, activities, activitiesFromEstablishments, sortBy, mapBounds]);

  // Actividades paginadas para mostrar
  const paginatedActivities = useMemo(() => {
    return filteredActivities.slice(0, displayedCount);
  }, [filteredActivities, displayedCount]);

  // Verificar si hay más actividades para mostrar
  const hasMore = displayedCount < filteredActivities.length;

  // Resetear paginación cuando cambien los filtros
  useEffect(() => {
    setDisplayedCount(PAGE_SIZE);
  }, [searchQuery, filters, sortBy, mapBounds, selectedEstablishmentIds]);

  // Función para cargar más actividades
  const loadMoreActivities = useCallback(() => {
    if (loadingMore || !hasMore) return;
    
    setLoadingMore(true);
    
    // Simular un pequeño delay para mejor UX
    setTimeout(() => {
      setDisplayedCount(prev => Math.min(prev + PAGE_SIZE, filteredActivities.length));
      setLoadingMore(false);
    }, 300);
  }, [loadingMore, hasMore, filteredActivities.length]);

  // Top 10 más populares (basado en rating y reviews)
  const topPopular = useMemo(() => {
    return [...activities]
      .sort((a, b) => {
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
    if (mapBounds) count++;
    return count;
  }, [filters, mapBounds]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilters({
      location: { country: '', city: '', neighborhood: '' },
      types: [],
      rating: { min: 1, max: 5 },
      price: { min: 0, max: 10000 },
      availability: null,
    });
    setMapBounds(null);
    setSelectedEstablishmentIds([]);
    setDisplayedCount(PAGE_SIZE);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50/30 via-white to-purple-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      <style jsx global>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes pulse-subtle {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.8;
          }
        }
        .animate-slideDown {
          animation: slideDown 0.3s ease-out;
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out;
        }
        .animate-fadeInUp {
          animation: fadeInUp 0.6s ease-out;
        }
      `}</style>

      {/* HEADER SECTION - Simplificado */}
      <section className="bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Título */}
          <h1 className="text-3xl md:text-4xl font-bold text-center mb-6 text-gray-900 dark:text-white">
            Explorá actividades
          </h1>

          {/* Buscador y filtros */}
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 flex gap-2">
                <SearchBar value={searchQuery} onChange={setSearchQuery} />
                <Button
                  onClick={getUserLocation}
                  size="lg"
                  variant="outline"
                  className="px-4"
                  title="Usar mi ubicación"
                >
                  <Navigation className="w-5 h-5" />
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowMap(true)}
                  size="lg"
                  variant="secondary"
                  className="px-6 py-6 gap-2"
                >
                  <MapPin className="w-5 h-5" />
                  Mapa
                  {mapBounds && (
                    <span className="ml-1 px-2 py-0.5 bg-blue-600 text-white text-xs rounded-full font-bold">
                      ●
                    </span>
                  )}
                </Button>
                <Button
                  onClick={() => setShowFilters(!showFilters)}
                  size="lg"
                  variant="default"
                  className="px-6 py-6"
                >
                  <SlidersHorizontal className="w-5 h-5 mr-2" />
                  Filtros
                  {activeFiltersCount > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-primary text-primary-foreground text-xs rounded-full font-bold">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PANEL DE FILTROS - Mejorado */}
      {showFilters && (
        <section className="sticky top-16 z-40 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-xl animate-slideDown">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg">
                  <SlidersHorizontal className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    Filtros avanzados
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Personalizá tu búsqueda
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearAllFilters}
                    className="text-sm"
                  >
                    <X className="w-4 h-4 mr-1" />
                    Limpiar todo
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFilters(false)}
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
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
          </div>
        </section>
      )}

      {/* FILTROS ACTIVOS - Chips visuales */}
      {activeFiltersCount > 0 && (
        <section className="bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Filtros activos:
              </span>
              {filters.location.city && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-sm font-medium">
                  <MapPin className="w-3 h-3" />
                  {filters.location.city}
                  <button
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        location: { ...f.location, city: '', neighborhood: '' },
                      }))
                    }
                    className="ml-1 hover:text-blue-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {filters.types.map((type) => (
                <span
                  key={type}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-full text-sm font-medium"
                >
                  {type}
                  <button
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        types: f.types.filter((t) => t !== type),
                      }))
                    }
                    className="ml-1 hover:text-purple-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {(filters.rating.min !== 1 || filters.rating.max !== 5) && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 rounded-full text-sm font-medium">
                  <Star className="w-3 h-3" />
                  {filters.rating.min} - {filters.rating.max} ★
                  <button
                    onClick={() =>
                      setFilters((f) => ({ ...f, rating: { min: 1, max: 5 } }))
                    }
                    className="ml-1 hover:text-yellow-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {mapBounds && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-sm font-medium">
                  <MapPin className="w-3 h-3" />
                  Área seleccionada en mapa
                  <button
                    onClick={() => setMapBounds(null)}
                    className="ml-1 hover:text-blue-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TOP 10 MÁS POPULARES */}
      {!loading && !error && topPopular.length > 0 && (
        <section className="py-12 bg-gradient-to-r from-orange-50/50 via-yellow-50/50 to-pink-50/50 dark:from-orange-950/20 dark:via-yellow-950/20 dark:to-pink-950/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-400 to-orange-500 text-white rounded-full text-sm font-bold mb-4 shadow-lg">
                <TrendingUp className="w-4 h-4" />
                Top 10
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-orange-600 to-pink-600 mb-2">
                Las más populares ahora
              </h2>
              <p className="text-gray-600 dark:text-gray-400 text-lg">
                Las actividades favoritas de nuestros viajeros
              </p>
            </div>
            <TrendingCarousel activities={topPopular} />
          </div>
        </section>
      )}

      {/* RESULTADOS - Mejorado */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Barra de controles */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                {loading
                  ? 'Cargando...'
                  : `${filteredActivities.length} actividades`}
              </h2>
              {searchQuery && (
                <p className="text-gray-600 dark:text-gray-400">
                  Resultados para:{' '}
                  <span className="font-semibold">
                    &quot;{searchQuery}&quot;
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              {/* Selector de ordenamiento */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="flex-1 md:flex-initial px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              >
                <option value="popular">Más populares</option>
                <option value="rating">Mejor valoradas</option>
                <option value="price-asc">Precio: menor a mayor</option>
                <option value="price-desc">Precio: mayor a menor</option>
              </select>

              {/* Vista grid/list */}
              <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded transition-all ${
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-gray-700 shadow-sm'
                      : 'hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                  title="Vista cuadrícula"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <rect
                      x="3"
                      y="3"
                      width="7"
                      height="7"
                      strokeWidth="2"
                      rx="1"
                    />
                    <rect
                      x="14"
                      y="3"
                      width="7"
                      height="7"
                      strokeWidth="2"
                      rx="1"
                    />
                    <rect
                      x="3"
                      y="14"
                      width="7"
                      height="7"
                      strokeWidth="2"
                      rx="1"
                    />
                    <rect
                      x="14"
                      y="14"
                      width="7"
                      height="7"
                      strokeWidth="2"
                      rx="1"
                    />
                  </svg>
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded transition-all ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-gray-700 shadow-sm'
                      : 'hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                  title="Vista lista"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <line
                      x1="8"
                      y1="6"
                      x2="21"
                      y2="6"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="8"
                      y1="12"
                      x2="21"
                      y2="12"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="8"
                      y1="18"
                      x2="21"
                      y2="18"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="3"
                      y1="6"
                      x2="3.01"
                      y2="6"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="3"
                      y1="12"
                      x2="3.01"
                      y2="12"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="3"
                      y1="18"
                      x2="3.01"
                      y2="18"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Contenido */}
          {loading ? (
            <ActivityListLoading viewMode={viewMode} count={9} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
                <svg
                  className="w-12 h-12 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 text-center">
                Servidor temporalmente no disponible
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6 text-center max-w-md">
                Nuestro equipo está trabajando para solucionar el problema.
                <br />
                Podés intentar nuevamente en unos minutos.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button
                  onClick={() => window.location.reload()}
                  className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white"
                >
                  Reintentar
                </Button>
                <BackButton 
                  label="Volver"
                  variant="ghost"
                />
              </div>
            </div>
          ) : filteredActivities.length > 0 ? (
            <>
              <div className="animate-fadeIn">
                <ActivityList activities={filteredActivities} viewMode={viewMode} />
              </div>
              
              {/* Botón "Cargar más" - Solo se muestra si hay más actividades disponibles */}
              {!searchQuery && 
                activeFiltersCount === 0 && 
                hasMore && 
                !loading && (
                <div className="flex justify-center mt-16 pb-8">
                  <Button
                    onClick={loadMoreActivities}
                    disabled={loadingMore}
                    size="lg"
                    className="px-10 py-6 text-base font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    {loadingMore ? (
                      <>
                        <svg
                          className="w-5 h-5 animate-spin mr-2 inline"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="2"
                            fill="none"
                            opacity="0.3"
                          />
                          <path
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        <span>Cargando más actividades...</span>
                      </>
                    ) : (
                      <>
                        <svg
                          className="w-5 h-5 ml-2 inline"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                        <span>Cargar más actividades</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
                <svg
                  className="w-12 h-12 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <circle cx="11" cy="11" r="8" strokeWidth="2" />
                  <path
                    strokeLinecap="round"
                    strokeWidth="2"
                    d="m21 21-4.35-4.35"
                  />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                No encontramos resultados
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6 text-center max-w-md">
                Intentá con otros filtros o términos de búsqueda para descubrir
                más experiencias
              </p>
              <Button
                onClick={clearAllFilters}
                className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white px-6 py-3 rounded-xl shadow-lg transition-all duration-300 hover:scale-105"
              >
                <X className="w-4 h-4 mr-2" />
                Limpiar todos los filtros
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Mapa interactivo */}
      {showMap && (
        <InteractiveSearchMap
          establishments={establishments}
          activities={activities}
          onBoundsChange={(bounds) => {
            setMapBounds(bounds);
            
            if (bounds) {
              // Identificar establecimientos dentro del área seleccionada
              const establishmentsInArea = establishments.filter(e => {
                if (!e.latitude || !e.longitude) return false;
                return (
                  e.latitude >= bounds.south &&
                  e.latitude <= bounds.north &&
                  e.longitude >= bounds.west &&
                  e.longitude <= bounds.east
                );
              });
              
              console.log('🗺️ Establecimientos en el área seleccionada:', establishmentsInArea.length);
              
              // Guardar los IDs para cargar sus actividades
              setSelectedEstablishmentIds(establishmentsInArea.map(e => e.id));
              
              setShowMap(false); // Cerrar el mapa después de seleccionar
            } else {
              // Si se limpia la selección, limpiar también los establecimientos seleccionados
              setSelectedEstablishmentIds([]);
            }
          }}
          onClose={() => setShowMap(false)}
        />
      )}
    </main>
  );
}
