'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { establishmentService, type TourOut } from '@/services/establishmentService';
import { tourService, type TourFilters } from '@/services/tourService';
import { reviewService } from '@/services/reviewService';
import { getErrorMessage } from '@/lib/error-handler';
import { useAlert } from '@/hooks/use-alert';
import { useAuth } from '@/contexts/auth-context';
import ActivityList from '@/components/activities/activity-list';
import SearchBar from '@/components/search/search-bar';
import LocationFilter from '@/components/filters/location-filter';
import RatingFilter from '@/components/filters/rating-filter';
import PriceFilter from '@/components/filters/price-filter';
import AvailabilityFilter from '@/components/filters/availability-filter';
import { ActivityListLoading } from '@/components/activities/shared/activity-loading-states';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { SlidersHorizontal, X, MapPin, Star, Navigation, Compass, DollarSign, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

// Importar el mapa de forma dinámica para evitar problemas con SSR
const InteractiveSearchMap = dynamic(
  () => import('@/components/map/interactive-search-map'),
  { ssr: false }
);

// Constante de paginación
const PAGE_SIZE = 18;

export default function ToursPage() {
  const { showAlert } = useAlert();
  const { token } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [tours, setTours] = useState<TourOut[]>([]);
  const [reviewSummaries, setReviewSummaries] = useState<Record<number, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filters, setFilters] = useState({
    location: { country: '', city: '', neighborhood: '' },
    rating: { min: 1, max: 5 },
    price: { min: 0, max: 10000 },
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
  
  // Estados para disponibilidad
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [availableTourIds, setAvailableTourIds] = useState<Set<number>>(new Set());
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  
  // Estados para paginación
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  
  // Callback estable para manejar cambios de bounds del mapa
  const handleBoundsChange = useCallback((bounds: { north: number; south: number; east: number; west: number } | null) => {
    console.log('🗺️ Map bounds changed:', bounds);
    setMapBounds(bounds);
    setShowMap(false);
  }, []);

  // Construir filtros para la API
  const buildApiFilters = useCallback((): TourFilters => {
    const apiFilters: TourFilters = {
      skip: 0, // Se actualizará según la paginación
      limit: PAGE_SIZE,
    };

    // Búsqueda
    if (searchQuery) {
      apiFilters.search = searchQuery;
    }

    // Precio
    if (filters.price.min > 0) {
      apiFilters.min_price = filters.price.min;
    }
    if (filters.price.max < 10000) {
      apiFilters.max_price = filters.price.max;
    }

    // Rating/Score
    if (filters.rating.min > 1) {
      apiFilters.min_score = filters.rating.min;
    }
    if (filters.rating.max < 5) {
      apiFilters.max_score = filters.rating.max;
    }

    // Bounding box del mapa
    if (mapBounds) {
      apiFilters.min_lat = mapBounds.south;
      apiFilters.max_lat = mapBounds.north;
      apiFilters.min_lng = mapBounds.west;
      apiFilters.max_lng = mapBounds.east;
    }

    return apiFilters;
  }, [searchQuery, filters, mapBounds]);

  // Cargar tours con paginación
  const loadTours = useCallback(async (reset: boolean = false, currentSkip?: number) => {
    const skipValue = reset ? 0 : (currentSkip ?? skip);
    const apiFilters = buildApiFilters();
    apiFilters.skip = skipValue;
    apiFilters.limit = PAGE_SIZE;

    try {
      if (reset) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      console.log('🔄 Cargando tours con filtros:', apiFilters);
      const toursData = await tourService.getTours(apiFilters);
      
      console.log('✅ Tours cargados:', toursData.length);

      // Fetch review summaries for all tours
      const summaries: Record<number, any> = {};
      await Promise.allSettled(
        toursData.map(async (tour) => {
          try {
            const summary = await reviewService.getTourReviewsSummary(tour.id);
            if (summary) {
              summaries[tour.id] = summary;
            }
          } catch (error) {
            // Ignore errors, will use cached values as fallback
            console.warn(`Failed to fetch review summary for tour ${tour.id}:`, error);
          }
        })
      );
      
      // Update review summaries state
      setReviewSummaries(prev => ({ ...prev, ...summaries }));

      if (reset) {
        setTours(toursData);
        setSkip(PAGE_SIZE);
      } else {
        setTours(prev => [...prev, ...toursData]);
        setSkip(prev => prev + PAGE_SIZE);
      }

      // Si recibimos menos tours que el límite, no hay más
      setHasMore(toursData.length === PAGE_SIZE);
      setError(null);
    } catch (err: unknown) {
      console.error('❌ Error cargando tours:', err);
      setError(getErrorMessage(err));
      if (reset) {
        setTours([]);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [skip, buildApiFilters]);

  // Cargar tours iniciales cuando cambien los filtros
  useEffect(() => {
    setSkip(0);
    setHasMore(true);
    loadTours(true, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, filters.price, filters.rating, mapBounds]); // Recargar cuando cambien filtros que se envían al servidor

  // Función para obtener ubicación del usuario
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
      },
      (error) => {
        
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

  // Función para calcular distancia (fórmula de Haversine) - la declaramos antes del useMemo
  function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Verificar disponibilidad cuando se selecciona una fecha
  useEffect(() => {
    if (!selectedDate) {
      setAvailableTourIds(new Set());
      return;
    }

    setCheckingAvailability(true);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');

    Promise.allSettled(
      tours.map(async (tour) => {
        const slots = await establishmentService.getTourAvailability(tour.id, dateStr);
        return { 
          id: tour.id, 
          hasAvailability: Array.isArray(slots) && slots.some(s => s.capacity > 0) 
        };
      })
    ).then(results => {
      const available = new Set<number>();
      results.forEach(result => {
        if (result.status === 'fulfilled' && result.value.hasAvailability) {
          available.add(result.value.id);
        }
      });
      setAvailableTourIds(available);
      setCheckingAvailability(false);
    });
  }, [selectedDate, tours]);

  // Filtrar tours con TODOS los filtros (búsqueda, rating, precio Y ubicación)
  // Los tours ya tienen información de ubicación, no necesitamos cargar agencias
  const filteredTours = useMemo(() => {
    console.log('🔍 Filtrando tours. Total:', tours.length);
    let result = [...tours];

    // Búsqueda por nombre
    if (searchQuery) {
      result = result.filter((tour) =>
        tour.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
      console.log('  Después de búsqueda:', result.length);
    }

    // Rating filter - Solo filtrar si el tour tiene score
    const beforeRating = result.length;
    result = result.filter((tour) => {
      if (!tour.score) return true; // Si no tiene score, incluirlo
      const rating = tour.score || 0;
      return rating >= filters.rating.min && rating <= filters.rating.max;
    });
    if (beforeRating !== result.length) {
      console.log(`  Después de rating (${filters.rating.min}-${filters.rating.max}):`, result.length);
    }

    // Price filter - Convertir price a número correctamente
    const beforePrice = result.length;
    result = result.filter((tour) => {
      // Manejar tanto string como number
      const priceStr = typeof tour.price === 'string' ? tour.price : String(tour.price || 0);
      const price = parseFloat(priceStr) || 0;
      const inRange = price >= filters.price.min && price <= filters.price.max;
      if (!inRange && beforePrice === result.length) {
        console.log(`  ❌ Tour "${tour.title}" filtrado por precio: ${price} (rango: ${filters.price.min}-${filters.price.max})`);
      }
      return inRange;
    });
    if (beforePrice !== result.length) {
      console.log(`  Después de precio (${filters.price.min}-${filters.price.max}):`, result.length);
    }

    // FILTROS DE UBICACIÓN - Directamente sobre tours
    
    // País - búsqueda flexible en múltiples campos
    if (filters.location.country) {
      const beforeCountry = result.length;
      const countrySearch = filters.location.country.toLowerCase();
      result = result.filter((tour) =>
        tour.country?.toLowerCase().includes(countrySearch) ||
        tour.formatted_address?.toLowerCase().includes(countrySearch)
      );
      if (beforeCountry !== result.length) {
        console.log(`  Después de país "${filters.location.country}":`, result.length);
      }
    }

    // Ciudad - búsqueda flexible en múltiples campos
    if (filters.location.city) {
      const beforeCity = result.length;
      const citySearch = filters.location.city.toLowerCase();
      result = result.filter((tour) =>
        tour.locality?.toLowerCase().includes(citySearch) ||
        tour.formatted_address?.toLowerCase().includes(citySearch)
      );
      if (beforeCity !== result.length) {
        console.log(`  Después de ciudad "${filters.location.city}":`, result.length);
      }
    }

    // Barrio/Localidad - búsqueda flexible en múltiples campos
    if (filters.location.neighborhood) {
      const beforeNeighborhood = result.length;
      const neighborhoodSearch = filters.location.neighborhood.toLowerCase();
      result = result.filter((tour) =>
        tour.postal_code?.toLowerCase().includes(neighborhoodSearch) ||
        tour.formatted_address?.toLowerCase().includes(neighborhoodSearch) ||
        tour.locality?.toLowerCase().includes(neighborhoodSearch) ||
        tour.additional_info?.toLowerCase().includes(neighborhoodSearch)
      );
      if (beforeNeighborhood !== result.length) {
        console.log(`  Después de barrio "${filters.location.neighborhood}":`, result.length);
      }
    }

    // Bounding box del mapa
    if (mapBounds) {
      const beforeMap = result.length;
      result = result.filter((tour) => {
        const { latitude, longitude } = tour;
        if (!latitude || !longitude) return false;
        return (
          latitude >= mapBounds.south &&
          latitude <= mapBounds.north &&
          longitude >= mapBounds.west &&
          longitude <= mapBounds.east
        );
      });
      if (beforeMap !== result.length) {
        console.log('  Después de mapa:', result.length);
      }
    }

    // Distancia al usuario (si no hay bounding box del mapa)
    if (userLocation && !mapBounds) {
      const beforeDistance = result.length;
      result = result.filter((tour) => {
        if (!tour.latitude || !tour.longitude) return false;
        const distance = getDistance(
          userLocation.lat,
          userLocation.lng,
          tour.latitude,
          tour.longitude
        );
        return distance <= 10; // 10 km
      });
      if (beforeDistance !== result.length) {
        console.log('  Después de distancia (10km):', result.length);
      }
    }

    // Filtro por disponibilidad en fecha seleccionada
    if (selectedDate && availableTourIds.size > 0) {
      const beforeAvailability = result.length;
      result = result.filter((tour) => 
        availableTourIds.has(tour.id)
      );
      if (beforeAvailability !== result.length) {
        console.log('  Después de disponibilidad:', result.length);
      }
    }

    console.log('✅ Total filtrado final:', result.length);
    return result;
  }, [tours, searchQuery, filters, mapBounds, userLocation, selectedDate, availableTourIds]);

  // Ya no necesitamos cargar agencias para filtrar - los filtros ahora trabajan directamente sobre tours

  // Cargar más tours desde la API
  const loadMoreTours = useCallback(() => {
    if (!loadingMore && hasMore) {
      loadTours(false);
    }
  }, [loadTours, loadingMore, hasMore]);

  // Top 10 más populares
  const topPopular = useMemo(() => {
    return [...tours]
      .filter((a) => a.score)
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 10);
  }, [tours]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.location.country || filters.location.city) count++;
    if (filters.rating.min !== 1 || filters.rating.max !== 5) count++;
    if (filters.price.min !== 0 || filters.price.max !== 10000) count++;
    if (mapBounds) count++;
    if (userLocation && !mapBounds) count++; // Solo contar si no hay mapa activo
    if (selectedDate) count++;
    return count;
  }, [filters, mapBounds, userLocation, selectedDate]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilters({
      location: { country: '', city: '', neighborhood: '' },
      rating: { min: 1, max: 5 },
      price: { min: 0, max: 10000 },
    });
    setMapBounds(null);
    setUserLocation(null);
    setSelectedDate(null);
    setSkip(0);
    setHasMore(true);
  };

  const [agencies, setAgencies] = useState<Record<number, any>>({}); // agency_id -> agency

  useEffect(() => {
    if (!filteredTours?.length) return;

    const fetchAgencies = async () => {
      const entries = await Promise.all(
        filteredTours.map(async (tour) => {
          const agency = await establishmentService.getToursAgency(tour.agency_id, token!);
          return [tour.agency_id, agency];
        })
      );
      setAgencies(Object.fromEntries(entries));
    };

    fetchAgencies();
  }, [filteredTours, token]);

  const toursAsActivities = useMemo(() => {
    return filteredTours.map((tour) => {
      const agency = agencies[tour.agency_id];
      
      // Use review summary from /summary endpoint if available, otherwise fallback to cached values
      const summary = reviewSummaries[tour.id];
      
      const verifiedCount = summary?.verified_reviews_count ?? tour.verified_reviews_count ?? 0;
      const unverifiedCount = summary?.unverified_reviews_count ?? tour.unverified_reviews_count ?? 0;
      const totalCount = verifiedCount + unverifiedCount;
      
      // Calculate total rating from summary if available
      let totalRating = 0;
      let rawVerifiedScore = 0;
      
      if (summary) {
        // Use summary data (always fresh from /summary endpoint)
        const verifiedAvg = summary.verified_average_rating ?? null;
        const unverifiedAvg = summary.unverified_average_rating ?? null;
        
        // Calculate total average from summary
        if (totalCount > 0) {
          totalRating = ((verifiedAvg ?? 0) * verifiedCount + (unverifiedAvg ?? 0) * unverifiedCount) / totalCount;
        }
        rawVerifiedScore = verifiedAvg ?? 0;
      } else {
        // Fallback to cached values if summary not available
        totalRating = tour.total_score || 0;
        rawVerifiedScore = tour.verified_score || 0;
      }
      
      // Solo mostrar rating verificado si:
      // 1. Tiene verified_score
      // 2. Tiene al menos 1 reseña verificada
      // 3. El verified_score es razonable (>= 3.0 o es el único rating disponible)
      let verifiedRating = 0;
      let showVerified = false;
      if (rawVerifiedScore && verifiedCount > 0) {
        const vScore = parseFloat(rawVerifiedScore.toFixed(1));
        if (vScore >= 3.0 || unverifiedCount === 0) {
          verifiedRating = vScore;
          showVerified = true;
        }
      }
      
      // Calcular rating no verificado
      let unverifiedRating = 0;
      if (unverifiedCount > 0) {
        if (showVerified && verifiedCount > 0 && totalRating > 0) {
          // Si mostramos verificadas, derivar las no verificadas excluyéndolas
          unverifiedRating = parseFloat(((totalRating * totalCount - rawVerifiedScore * verifiedCount) / unverifiedCount).toFixed(1));
        } else if (verifiedCount > 0 && totalRating > 0) {
          // Si NO mostramos verificadas pero existen, excluirlas del cálculo
          unverifiedRating = parseFloat(((totalRating * totalCount - rawVerifiedScore * verifiedCount) / unverifiedCount).toFixed(1));
        } else {
          // Si no hay verificadas, usar total_score directamente
          unverifiedRating = totalRating;
        }
      }
      
      return {
        id: tour.id,
        name: tour.title,
        type: 'Tour',
        description: tour.description || 'Agencia de tours y excursiones',
        price: Number(tour.price) || 0,
        // Priority: verified rating > total rating
        rating: verifiedRating > 0 ? parseFloat(verifiedRating.toFixed(1)) : parseFloat(totalRating.toFixed(1)),
        reviews: 0,
        verifiedRating,
        unverifiedRating,
        verifiedReviewsCount: verifiedCount,
        unverifiedReviewsCount: unverifiedCount,
        location: {
          city: agency?.locality || '',
          country: agency?.country || '',
          neighborhood: '',
          address: agency?.formatted_address || '',
          coordinates: {
            lat: agency?.latitude || 0,
            lng: agency?.longitude || 0,
          },
        },
        image: '/placeholder.svg',
      };
    });
  }, [filteredTours, agencies, reviewSummaries]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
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

      {/* HEADER SECTION */}
      <section className="relative bg-gradient-to-b from-white/95 to-white dark:from-gray-900 dark:to-gray-900 backdrop-blur-sm border-b border-gray-200/50 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Título principal */}
          <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-500 via-emerald-500 to-teal-600 dark:from-green-400 dark:via-emerald-400 dark:to-teal-500 mb-2 animate-fadeIn">
              Explorá tours
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-lg flex items-center justify-center gap-2">
              <Compass className="w-5 h-5 dark:text-gray-400" />
              Descubrí las mejores excursiones y aventuras
            </p>
          </div>

          {/* Buscador principal */}
          <div className="flex gap-2">
            <div className="flex-1">
              <SearchBar value={searchQuery} onChange={setSearchQuery} />
            </div>
            <Button
              onClick={getUserLocation}
              size="lg"
              variant="outline"
              className="shrink-0 h-12 px-4 sm:px-6 font-semibold border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-green-50 dark:hover:bg-gray-600 hover:text-green-600 dark:hover:text-green-400 hover:border-green-400 dark:hover:border-green-500 transition-all duration-200 group"
              title="Detectar mi ubicación actual"
            >
              <Navigation className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
              <span className="hidden sm:inline ml-2">Mi ubicación</span>
            </Button>
          </div>

          {/* Botones de Mapa y Filtros */}
          <div className="flex gap-3 flex-col sm:flex-row">
            <Button
              onClick={() => setShowMap(true)}
              size="lg"
              variant="secondary"
              className="flex-1 gap-2 py-6 font-semibold bg-gradient-to-r from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] hover:from-[#28b5b5] hover:via-[#30cfcf] hover:to-[#9f82ff] text-white shadow-lg hover:shadow-xl transition-all duration-300"
            >
              <MapPin className="w-5 h-5" />
              Mapa
              {mapBounds && (
                <span className="ml-auto px-2.5 py-0.5 bg-white/90 text-[#30cfcf] text-xs rounded-full font-bold animate-pulse">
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
                  ? 'bg-green-600 dark:bg-green-600 text-white'
                  : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              Filtros
              {activeFiltersCount > 0 && (
                <span className="ml-auto px-2.5 py-0.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs rounded-full font-bold shadow-md">
                  {activeFiltersCount}
                </span>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* PANEL DE FILTROS */}
      {showFilters && (
        <section className="sticky top-16 z-40 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-xl shadow-green-500/10 animate-slideDown">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {/* Header del panel */}
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-gradient-to-br from-green-500 via-emerald-500 to-teal-500 rounded-xl shadow-lg">
                  <SlidersHorizontal className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
                    Refina tu búsqueda
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-300 mt-1">
                    Personaliza los filtros para encontrar el tour perfecto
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                onClear={() => setSelectedDate(null)}
              />
            </div>
          </div>
        </section>
      )}

      {/* FILTROS ACTIVOS */}
      {activeFiltersCount > 0 && (
        <section className="bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Filtros activos:
              </span>
              {filters.location.city && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full text-sm font-medium">
                  <MapPin className="w-3 h-3" />
                  {filters.location.city}
                  <button
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        location: { ...f.location, city: '', neighborhood: '' },
                      }))
                    }
                    className="ml-1 hover:text-green-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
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
              {(filters.price.min !== 0 || filters.price.max !== 10000) && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-full text-sm font-medium">
                  <DollarSign className="w-3 h-3" />
                  ${filters.price.min} - ${filters.price.max}
                  <button
                    onClick={() =>
                      setFilters((f) => ({ ...f, price: { min: 0, max: 10000 } }))
                    }
                    className="ml-1 hover:text-purple-600"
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
              {userLocation && !mapBounds && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 rounded-full text-sm font-medium">
                  <Navigation className="w-3 h-3" />
                  A 10 km de tu ubicación
                  <button
                    onClick={() => setUserLocation(null)}
                    className="ml-1 hover:text-teal-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {selectedDate && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 rounded-full text-sm font-medium">
                  <Calendar className="w-3 h-3" />
                  {format(selectedDate, "d 'de' MMMM", { locale: es })}
                  <button
                    onClick={() => setSelectedDate(null)}
                    className="ml-1 hover:text-emerald-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* RESULTADOS */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Barra de controles */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
                {loading ? (
                  'Cargando...'
                ) : filteredTours.length === 0 ? (
                  'No se encontraron tours'
                ) : (
                  `${filteredTours.length} Tours`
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
              {checkingAvailability && (
                <p className="text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <Calendar className="w-4 h-4 animate-pulse" />
                  Verificando disponibilidad...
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
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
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
                No se pudieron cargar los tours
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6 text-center max-w-md">
                {error === 'Se requiere autenticación para cargar los tours.' 
                  ? 'Por favor, inicia sesión para ver los tours disponibles.'
                  : 'Hubo un problema al conectar con el servidor. Por favor, intenta nuevamente.'}
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button
                  onClick={() => window.location.reload()}
                  className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
                >
                  Reintentar
                </Button>
                <BackButton 
                  label="Volver"
                  variant="ghost"
                />
              </div>
            </div>
          ) : filteredTours.length > 0 ? (
            <>
              <div className="animate-fadeIn">
                <ActivityList activities={toursAsActivities} viewMode={viewMode} linkBasePath="/tour" />
              </div>
              
              {/* Botón "Cargar más" */}
              {hasMore && (
                <div className="flex justify-center mt-16 pb-8">
                  <Button
                    onClick={loadMoreTours}
                    disabled={loadingMore}
                    size="lg"
                    className="px-10 py-6 text-base font-semibold bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loadingMore ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        <span>Cargando...</span>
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
                        <span>Cargar más tours</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
                {selectedDate ? (
                  <Calendar className="w-12 h-12 text-white" />
                ) : (
                  <Compass className="w-12 h-12 text-white" />
                )}
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                {selectedDate 
                  ? 'No hay disponibilidad para esta fecha'
                  : 'No encontramos tours'
                }
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6 text-center max-w-md">
                {selectedDate
                  ? `No hay tours con disponibilidad para el ${format(selectedDate, "d 'de' MMMM", { locale: es })}. Intentá con otra fecha u otros filtros.`
                  : 'Intentá con otros filtros o términos de búsqueda para descubrir más opciones de tours y excursiones'
                }
              </p>
              <Button
                onClick={clearAllFilters}
                className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white px-6 py-3 rounded-xl shadow-lg transition-all duration-300 hover:scale-105"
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
          establishments={filteredTours as any}
          activities={[]}
          onBoundsChange={handleBoundsChange}
          onClose={() => setShowMap(false)}
        />
      )}
    </main>
  );
}
