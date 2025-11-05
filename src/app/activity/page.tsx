'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { activityService, type AppActivity } from '@/services/activityService';
import { establishmentService, type EstablishmentOut } from '@/services/establishmentService';
import { getErrorMessage } from '@/lib/error-handler';
import { useAlert } from '@/hooks/use-alert';
import TrendingCarousel from '@/components/activities/trending-carousel';
import ActivityList from '@/components/activities/activity-list';
import SearchBar from '@/components/search/search-bar';
import LocationFilter from '@/components/filters/location-filter';
import TypeFilter from '@/components/filters/type-filter';
import RatingFilter from '@/components/filters/rating-filter';
import PriceFilter from '@/components/filters/price-filter';
import AvailabilityFilter from '@/components/filters/availability-filter';
import { ActivityListLoading } from '@/components/activities/shared/activity-loading-states';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { SlidersHorizontal, X, MapPin, Star, TrendingUp, Navigation, AlertCircle, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';

// Importar el mapa de forma dinámica para evitar problemas con SSR
const InteractiveSearchMap = dynamic(
  () => import('@/components/map/interactive-search-map'),
  { ssr: false }
);

// Constante de paginación
const PAGE_SIZE = 18;

export default function ActivitiesPage() {
  const { showAlert } = useAlert();
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [establishments, setEstablishments] = useState<EstablishmentOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  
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
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  // Estados para paginación
  const [displayedCount, setDisplayedCount] = useState(PAGE_SIZE);
  const [backendPage, setBackendPage] = useState(0);
  
  // Ref para hacer scroll a las nuevas actividades
  const newActivitiesRef = useRef<HTMLDivElement>(null);

  // Cargar actividades con TODOS los filtros aplicados en el backend
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setPage(0);
    console.log('📍 Fetching activities with filters:', { 
      searchQuery, 
      filters, 
      mapBounds,
      userLocation 
    });

    // Construir filtros completos para enviar al backend
    const activityFilters: Parameters<typeof activityService.fetchAppActivities>[0] = {
      skip: 0,
      limit: PAGE_SIZE,
    };

    // Búsqueda por nombre
    if (searchQuery) {
      activityFilters.search = searchQuery;
    }

    // Filtro por tipo
    if (filters.types.length > 0) {
      // La API acepta un solo tipo, usar el primero seleccionado (convertir a minúsculas)
      activityFilters.tipo = filters.types[0].toLowerCase();
    }

    // Filtros de precio
    if (filters.price.min > 0) {
      activityFilters.min_precio = filters.price.min;
    }
    if (filters.price.max < 10000) {
      activityFilters.max_precio = filters.price.max;
    }

    // Filtros de calificación
    if (filters.rating.min > 1) {
      activityFilters.min_calificacion = filters.rating.min;
    }
    if (filters.rating.max < 5) {
      activityFilters.max_calificacion = filters.rating.max;
    }

    // Filtros geográficos - Bounding Box del mapa (tiene prioridad)
    if (mapBounds) {
      activityFilters.min_lat = mapBounds.south;
      activityFilters.max_lat = mapBounds.north;
      activityFilters.min_lng = mapBounds.west;
      activityFilters.max_lng = mapBounds.east;
    }
    // Si no hay bounding box pero hay ubicación del usuario, usar radio
    else if (userLocation) {
      activityFilters.lat = userLocation.lat;
      activityFilters.lng = userLocation.lng;
      activityFilters.radius = 10; // 10 km por defecto
    }

    console.log('🔍 Sending filters to API:', activityFilters);

    Promise.all([
      activityService.fetchAppActivities(activityFilters),
      establishmentService.getPublicEstablishments()
    ])
      .then(([activitiesData, establishmentsData]) => {
        console.log('✅ Activities loaded:', activitiesData.length);
        console.log('✅ Establishments loaded:', establishmentsData.length);
        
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
  }, [searchQuery, filters, mapBounds, userLocation]); // Re-cargar cuando cambien los filtros

  // Función para obtener ubicación del usuario con alertas personalizadas
  const getUserLocation = () => {
    if (!navigator.geolocation) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Geolocalización no disponible',
        description: 'Tu navegador no soporta geolocalización. Por favor, intenta en otro navegador.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(location);
        showAlert({
          variant: 'success',
          appearance: 'light',
          title: 'Ubicación obtenida',
          description: `Latitud: ${location.lat.toFixed(4)}°, Longitud: ${location.lng.toFixed(4)}°`,
        });
        console.log('✅ Ubicación del usuario:', location);
      },
      (error) => {
        console.error('❌ Error obteniendo ubicación:', error);
        
        let errorMessage = 'No se pudo obtener tu ubicación';
        let errorTitle = 'Error de ubicación';

        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorTitle = 'Permiso denegado';
            errorMessage = 'Has rechazado el acceso a tu ubicación. Verifica los permisos en la configuración de tu navegador.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorTitle = 'Ubicación no disponible';
            errorMessage = 'La información de ubicación no está disponible en este momento.';
            break;
          case error.TIMEOUT:
            errorTitle = 'Tiempo agotado';
            errorMessage = 'La solicitud de ubicación tardó demasiado. Intenta nuevamente.';
            break;
        }

        showAlert({
          variant: 'destructive',
          appearance: 'light',
          title: errorTitle,
          description: errorMessage,
        });
      }
    );
  };

  // Las actividades ya vienen filtradas del backend, solo aplicamos ordenamiento local
  const filteredActivities = useMemo(() => {
    let result = [...activities];

    // Aplicar filtros del cliente
    result = result.filter((activity) => {
      // Type filter (convertir a minúsculas para comparación)
      if (filters.types.length > 0) {
        if (!filters.types.map(t => t.toLowerCase()).includes(activity.type.toLowerCase())) {
          return false;
        }
      }

      // Rating filter
      if (activity.rating < filters.rating.min || activity.rating > filters.rating.max) {
        return false;
      }

      // Location filters (ciudad/país si se seleccionan manualmente)
      if (
        filters.location.neighborhood &&
        activity.location.neighborhood !== filters.location.neighborhood
      ) {
        return false;
      }
      if (
        filters.location.city &&
        activity.location.city !== filters.location.city
      ) {
        return false;
      }
      if (
        filters.location.country &&
        activity.location.country !== filters.location.country
      ) {
        return false;
      }
      
      // Availability filter (fechas disponibles)
      if (filters.availability) {
        const dateStr = format(filters.availability, 'yyyy-MM-dd');
        if (!activity.availableDates?.includes(dateStr)) {
          return false;
        }
      }
      
      return true;
    });

    // Ordenamiento local
    switch (sortBy) {
      case 'popular':
        result.sort((a, b) => {
          if (b.rating !== a.rating) return b.rating - a.rating;
          return b.reviews - a.reviews;
        });
        break;
      case 'price-asc':
        result.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        result.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        result.sort((a, b) => b.rating - a.rating);
        break;
    }

    return result;
  }, [activities, filters.location, filters.availability, filters.types, filters.rating, sortBy]);

  // Actividades paginadas para mostrar
  const paginatedActivities = useMemo(() => {
    return filteredActivities.slice(0, displayedCount);
  }, [filteredActivities, displayedCount]);

  // Verificar si hay más actividades para mostrar
  // Mostrar el botón si:
  // 1. Ya hay más actividades cargadas que las mostradas, O
  // 2. El último fetch del backend devolvió PAGE_SIZE completo (probablemente hay más)
  const hasMore = displayedCount < filteredActivities.length || 
                  (activities.length % PAGE_SIZE === 0 && activities.length > 0 && activities.length < 200);
  
  // Debug logs
  console.log('📊 Pagination State:', {
    displayedCount,
    filteredActivitiesLength: filteredActivities.length,
    activitiesLength: activities.length,
    hasMore,
    backendPage,
    loadingMore,
    calculation: `${displayedCount} < ${filteredActivities.length} = ${displayedCount < filteredActivities.length}`,
    backendHasMore: activities.length % PAGE_SIZE === 0 && activities.length > 0
  });

  // Resetear paginación cuando cambien los filtros
  useEffect(() => {
    setDisplayedCount(PAGE_SIZE);
    setBackendPage(0);
  }, [searchQuery, filters, sortBy, mapBounds]);

  // Función para cargar más actividades
  const loadMoreActivities = useCallback(() => {
    const oldDisplayedCount = displayedCount;
    const newDisplayedCount = displayedCount + PAGE_SIZE;
    setDisplayedCount(newDisplayedCount);
    
    // Hacer scroll a las nuevas actividades después de un pequeño delay
    setTimeout(() => {
      if (newActivitiesRef.current) {
        const cardHeight = 400; // Altura aproximada de una card
        const scrollPosition = oldDisplayedCount * (cardHeight / 3); // Dividir entre 3 por las columnas
        window.scrollTo({
          top: scrollPosition,
          behavior: 'smooth'
        });
      }
    }, 100);
    
    // Si nos acercamos al final de lo que tenemos cargado, traer más del backend
    if (newDisplayedCount >= activities.length - 5 && activities.length < 200 && !loadingMore) {
      // Cargar siguiente página del backend (máximo 200 actividades por seguridad)
      setLoadingMore(true);
      const nextPage = backendPage + 1;
      const backendFilters: Parameters<typeof activityService.fetchAppActivities>[0] = {
        skip: nextPage * PAGE_SIZE,
        limit: PAGE_SIZE,
      };
      
      activityService.fetchAppActivities(backendFilters)
        .then((newActivities) => {
          if (newActivities.length > 0) {
            setActivities(prev => [...prev, ...newActivities]);
            setBackendPage(nextPage);
          }
          setLoadingMore(false);
        })
        .catch(() => {
          setLoadingMore(false);
        });
    }
  }, [displayedCount, activities.length, backendPage, loadingMore]);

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

      {/* HEADER SECTION - Mejorado visualmente */}
      <section className="relative bg-gradient-to-b from-white/95 to-white dark:from-gray-800/95 dark:to-gray-800 backdrop-blur-sm border-b border-gray-200/50 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Título principal */}
          <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-500 via-cyan-500 to-teal-600 dark:from-teal-400 dark:via-cyan-400 dark:to-teal-500 mb-2 animate-fadeIn">
              Explorá actividades
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-lg">
              Descubrí las mejores experiencias para tu viaje
            </p>
          </div>

          {/* Buscador principal - Full width */}
          <div className="flex gap-2">
            <div className="flex-1">
              <SearchBar value={searchQuery} onChange={setSearchQuery} />
            </div>
            <Button
              onClick={getUserLocation}
              size="lg"
              variant="outline"
              className="shrink-0 h-12 px-4 sm:px-6 font-semibold border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-teal-50 dark:hover:bg-gray-600 hover:text-teal-600 dark:hover:text-teal-400 hover:border-teal-400 dark:hover:border-teal-500 transition-all duration-200 group"
              title="Detectar mi ubicación actual"
            >
              <Navigation className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
              <span className="hidden sm:inline ml-2">Mi ubicación</span>
            </Button>
          </div>

          {/* Botones de Mapa y Filtros - Lado a lado */}
          <div className="flex gap-3 flex-col sm:flex-row">
            <Button
              onClick={() => setShowMap(true)}
              size="lg"
              variant="secondary"
              className="flex-1 gap-2 py-6 font-semibold bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600"
            >
              <MapPin className="w-5 h-5" />
              Mapa
              {mapBounds && (
                <span className="ml-auto px-2.5 py-0.5 bg-blue-600 text-white text-xs rounded-full font-bold animate-pulse">
                  Activo
                </span>
              )}
            </Button>
            <Button
              onClick={() => setShowFilters(!showFilters)}
              size="lg"
              variant={showFilters ? "default" : "outline"}
              className={`flex-1 gap-2 py-6 font-semibold transition-all ${
                showFilters
                  ? 'bg-teal-600 dark:bg-teal-600 text-white'
                  : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              Filtros
              {activeFiltersCount > 0 && (
                <span className="ml-auto px-2.5 py-0.5 bg-gradient-to-r from-blue-500 to-purple-500 text-white text-xs rounded-full font-bold shadow-md">
                  {activeFiltersCount}
                </span>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* PANEL DE FILTROS - Premium */}
      {showFilters && (
        <section className="sticky top-16 z-40 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-xl shadow-blue-500/10 animate-slideDown">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {/* Header del panel */}
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-xl shadow-lg">
                  <SlidersHorizontal className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
                    Refina tu búsqueda
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Personaliza los filtros para encontrar la actividad perfecta
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearAllFilters}
                    className="text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 border-red-200 dark:border-red-800"
                  >
                    <X className="w-4 h-4 mr-2" />
                    Limpiar
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFilters(false)}
                  className="hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  <X className="w-6 h-6" />
                </Button>
              </div>
            </div>

            {/* Grid de filtros */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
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

      {/* TOP 10 MÁS POPULARES - Solo se muestra sin filtros ni búsqueda */}
      {!loading && !error && topPopular.length > 0 && !searchQuery && activeFiltersCount === 0 && (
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
                {loading ? (
                  'Cargando...'
                ) : filteredActivities.length === 0 ? (
                  'No se encontraron actividades'
                ) : (
                  'Actividades'
                )}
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
              <div className="animate-fadeIn" ref={newActivitiesRef}>
                <ActivityList activities={paginatedActivities} viewMode={viewMode} />
              </div>
              
              {/* Botón "Cargar más" - Solo se muestra si hay más actividades disponibles */}
              {hasMore && (
                <div className="flex justify-center mt-16 pb-8">
                  <Button
                    onClick={loadMoreActivities}
                    disabled={loadingMore}
                    size="lg"
                    className="px-10 py-6 text-base font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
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
                        <span>Cargando más...</span>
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
            console.log('🗺️ Área seleccionada en el mapa:', bounds);
            setMapBounds(bounds);
            setShowMap(false); // Cerrar el mapa después de seleccionar
            
            // Las actividades se recargarán automáticamente con el nuevo bounding box
            // gracias al useEffect que escucha cambios en mapBounds
          }}
          onClose={() => setShowMap(false)}
        />
      )}
    </main>
  );
}
