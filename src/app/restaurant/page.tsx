'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { establishmentService, type RestaurantOut, type RestaurantFilters } from '@/services/establishmentService';
import { reviewService } from '@/services/reviewService';
import { getErrorMessage } from '@/lib/error-handler';
import { useAlert } from '@/hooks/use-alert';
import { buildImageUrl } from '@/lib/api-config';
import ActivityList from '@/components/activities/activity-list';
import SearchBar from '@/components/search/search-bar';
import LocationFilter from '@/components/filters/location-filter';
import RatingFilter from '@/components/filters/rating-filter';
import AvailabilityFilter from '@/components/filters/availability-filter';
import { ActivityListLoading } from '@/components/activities/shared/activity-loading-states';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { SlidersHorizontal, X, MapPin, Star, TrendingUp, Navigation, UtensilsCrossed, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

// Importar el mapa de forma dinámica para evitar problemas con SSR
const InteractiveSearchMap = dynamic(
  () => import('@/components/map/interactive-search-map'),
  { ssr: false }
);

// Constante de paginación
const PAGE_SIZE = 18;

export default function RestaurantsPage() {
  const { showAlert } = useAlert();
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [restaurants, setRestaurants] = useState<RestaurantOut[]>([]);
  const [reviewSummaries, setReviewSummaries] = useState<Record<number, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filters, setFilters] = useState({
    location: { country: '', city: '', neighborhood: '' },
    rating: { min: 1, max: 5 },
  });
  
  // Estados para filtro de disponibilidad
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [availableRestaurantIds, setAvailableRestaurantIds] = useState<Set<number>>(new Set());
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  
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
  const buildApiFilters = useCallback((): RestaurantFilters => {
    const apiFilters: RestaurantFilters = {
      skip: 0, // Se actualizará según la paginación
      limit: PAGE_SIZE,
    };

    // Búsqueda
    if (searchQuery) {
      apiFilters.search = searchQuery;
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

  // Cargar restaurantes con paginación
  const loadRestaurants = useCallback(async (reset: boolean = false, currentSkip?: number) => {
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

      console.log('🔄 Cargando restaurantes con filtros:', apiFilters);
      const restaurantsData = await establishmentService.listRestaurants('', apiFilters);
      
      console.log('✅ Restaurantes cargados:', restaurantsData.length);

      // Cargar imágenes y review summaries para cada restaurante
      const restaurantsWithImages = await Promise.all(
        restaurantsData.map(async (restaurant) => {
          try {
            const images = await establishmentService.getRestaurantImages(restaurant.id).catch(() => []);
            return {
              ...restaurant,
              images,
              imageUrl: images.length > 0 && images[0].image_url
                ? buildImageUrl(images[0].image_url)
                : null
            };
          } catch (error) {
            return { ...restaurant, images: [], imageUrl: null };
          }
        })
      );
      
      // Fetch review summaries for all restaurants in parallel
      const summaries: Record<number, any> = {};
      await Promise.allSettled(
        restaurantsData.map(async (restaurant) => {
          try {
            const summary = await reviewService.getRestaurantReviewsSummary(restaurant.id);
            if (summary) {
              summaries[restaurant.id] = summary;
            }
          } catch (error) {
            // Ignore errors, will use cached values as fallback
            console.warn(`Failed to fetch review summary for restaurant ${restaurant.id}:`, error);
          }
        })
      );
      
      // Update review summaries state
      setReviewSummaries(prev => ({ ...prev, ...summaries }));

      if (reset) {
        setRestaurants(restaurantsWithImages as any);
        setSkip(PAGE_SIZE);
      } else {
        setRestaurants(prev => [...prev, ...restaurantsWithImages as any]);
        setSkip(prev => prev + PAGE_SIZE);
      }

      // Si recibimos menos restaurantes que el límite, no hay más
      setHasMore(restaurantsData.length === PAGE_SIZE);
      setError(null);
    } catch (err: unknown) {
      console.error('❌ Error cargando restaurantes:', err);
      setError(getErrorMessage(err));
      if (reset) {
        setRestaurants([]);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [skip, buildApiFilters]);

  // Cargar restaurantes iniciales cuando cambien los filtros
  useEffect(() => {
    setSkip(0);
    setHasMore(true);
    loadRestaurants(true, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, filters.rating, mapBounds]); // Recargar cuando cambien filtros que se envían al servidor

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

  // Función para calcular distancia (fórmula de Haversine) - declarada antes del useMemo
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
      setAvailableRestaurantIds(new Set());
      return;
    }

    setCheckingAvailability(true);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');

    Promise.allSettled(
      restaurants.map(async (restaurant) => {
        const slots = await establishmentService.getRestaurantAvailability(restaurant.id, dateStr);
        return { 
          id: restaurant.id, 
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
      setAvailableRestaurantIds(available);
      setCheckingAvailability(false);
    });
  }, [selectedDate, restaurants]);

  // Filtrar restaurantes
  const filteredRestaurants = useMemo(() => {
    let result = [...restaurants];

    // Búsqueda por nombre
    if (searchQuery) {
      result = result.filter((restaurant) =>
        restaurant.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Rating filter
    result = result.filter((restaurant) => {
      if (!restaurant.review_score) return true;
      const rating = restaurant.review_score || 0;
      return rating >= filters.rating.min && rating <= filters.rating.max;
    });

    // Location filters (país/ciudad/barrio) - búsqueda flexible en múltiples campos
    if (filters.location.country) {
      const countrySearch = filters.location.country.toLowerCase();
      result = result.filter((restaurant) =>
        restaurant.country?.toLowerCase().includes(countrySearch) ||
        restaurant.formatted_address?.toLowerCase().includes(countrySearch)
      );
    }
    if (filters.location.city) {
      const citySearch = filters.location.city.toLowerCase();
      result = result.filter((restaurant) =>
        restaurant.locality?.toLowerCase().includes(citySearch) ||
        restaurant.formatted_address?.toLowerCase().includes(citySearch)
      );
    }
    if (filters.location.neighborhood) {
      const neighborhoodSearch = filters.location.neighborhood.toLowerCase();
      result = result.filter((restaurant) =>
        restaurant.postal_code?.toLowerCase().includes(neighborhoodSearch) ||
        restaurant.formatted_address?.toLowerCase().includes(neighborhoodSearch) ||
        restaurant.locality?.toLowerCase().includes(neighborhoodSearch)
      );
    }

    // Filtro por bounding box del mapa
    if (mapBounds) {
      result = result.filter((restaurant) => {
        if (!restaurant.latitude || !restaurant.longitude) return false;
        return (
          restaurant.latitude >= mapBounds.south &&
          restaurant.latitude <= mapBounds.north &&
          restaurant.longitude >= mapBounds.west &&
          restaurant.longitude <= mapBounds.east
        );
      });
    }

    // Filtro por distancia del usuario
    if (userLocation && !mapBounds) {
      result = result.filter((restaurant) => {
        if (!restaurant.latitude || !restaurant.longitude) return false;
        const distance = getDistance(
          userLocation.lat,
          userLocation.lng,
          restaurant.latitude,
          restaurant.longitude
        );
        return distance <= 10; // 10 km
      });
    }

    // Filtro por disponibilidad en fecha seleccionada
    if (selectedDate && availableRestaurantIds.size > 0) {
      result = result.filter((restaurant) => 
        availableRestaurantIds.has(restaurant.id)
      );
    }

    return result;
  }, [restaurants, searchQuery, filters, mapBounds, userLocation, selectedDate, availableRestaurantIds]);

  // Cargar más restaurantes desde la API
  const loadMoreRestaurants = useCallback(() => {
    if (!loadingMore && hasMore) {
      loadRestaurants(false);
    }
  }, [loadRestaurants, loadingMore, hasMore]);

  // Top 10 más populares
  const topPopular = useMemo(() => {
    return [...restaurants]
      .filter((r) => r.review_score)
      .sort((a, b) => (b.review_score || 0) - (a.review_score || 0))
      .slice(0, 10);
  }, [restaurants]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.location.country || filters.location.city) count++;
    if (filters.location.neighborhood) count++;
    if (filters.rating.min !== 1 || filters.rating.max !== 5) count++;
    if (mapBounds) count++;
    if (userLocation && !mapBounds) count++; // Solo contar si no hay mapa activo
    if (selectedDate) count++;
    return count;
  }, [filters, mapBounds, userLocation]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilters({
      location: { country: '', city: '', neighborhood: '' },
      rating: { min: 1, max: 5 },
    });
    setMapBounds(null);
    setUserLocation(null);
    setSkip(0);
    setHasMore(true);
  };

  // Convertir restaurantes al formato de actividades para usar los componentes existentes
  const restaurantsAsActivities = useMemo(() => {
    return filteredRestaurants.map((restaurant: any) => {
      // Use review summary from /summary endpoint if available, otherwise fallback to cached values
      const summary = reviewSummaries[restaurant.id];
      
      const verifiedCount = summary?.verified_reviews_count ?? restaurant.verified_reviews_count ?? 0;
      const unverifiedCount = summary?.unverified_reviews_count ?? restaurant.unverified_reviews_count ?? 0;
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
        totalRating = restaurant.total_score || 0;
        rawVerifiedScore = restaurant.verified_score || 0;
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
        id: restaurant.id,
        name: restaurant.title,
        type: 'Restaurante',
        description: restaurant.description || 'Restaurante',
        price: 0,
        // Priority: verified rating > total rating
        rating: verifiedRating > 0 ? parseFloat(verifiedRating.toFixed(1)) : parseFloat(totalRating.toFixed(1)),
        reviews: 0,
        verifiedRating,
        unverifiedRating,
        verifiedReviewsCount: verifiedCount,
        unverifiedReviewsCount: unverifiedCount,
        location: {
          city: restaurant.locality || '',
          country: restaurant.country || '',
          neighborhood: '',
          address: restaurant.formatted_address || '',
          coordinates: {
            lat: restaurant.latitude || 0,
            lng: restaurant.longitude || 0,
          },
        },
        image: restaurant.imageUrl || '/placeholder.svg',
      };
    });
  }, [filteredRestaurants, reviewSummaries]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-50/30 via-white to-red-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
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
            <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-orange-500 via-red-500 to-orange-600 dark:from-orange-400 dark:via-red-400 dark:to-orange-500 mb-2 animate-fadeIn">
              Explorá restaurantes
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-lg flex items-center justify-center gap-2">
              <UtensilsCrossed className="w-5 h-5 dark:text-gray-400" />
              Descubrí los mejores sabores para tu viaje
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
              className="shrink-0 h-12 px-4 sm:px-6 font-semibold border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-orange-50 dark:hover:bg-gray-600 hover:text-orange-600 dark:hover:text-orange-400 hover:border-orange-400 dark:hover:border-orange-500 transition-all duration-200 group"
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
                  ? 'bg-orange-600 dark:bg-orange-600 text-white'
                  : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              Filtros
              {activeFiltersCount > 0 && (
                <span className="ml-auto px-2.5 py-0.5 bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs rounded-full font-bold shadow-md">
                  {activeFiltersCount}
                </span>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* PANEL DE FILTROS */}
      {showFilters && (
        <section className="sticky top-16 z-40 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-xl shadow-orange-500/10 animate-slideDown">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {/* Header del panel */}
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 rounded-xl shadow-lg">
                  <SlidersHorizontal className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
                    Refina tu búsqueda
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-300 mt-1">
                    Personaliza los filtros para encontrar el restaurante perfecto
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
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200 rounded-full text-sm font-medium">
                  <MapPin className="w-3 h-3" />
                  {filters.location.city}
                  <button
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        location: { ...f.location, city: '', neighborhood: '' },
                      }))
                    }
                    className="ml-1 hover:text-orange-600"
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
              {filters.location.neighborhood && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-full text-sm font-medium">
                  <MapPin className="w-3 h-3" />
                  Barrio: {filters.location.neighborhood}
                  <button
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        location: { ...f.location, neighborhood: '' },
                      }))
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
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full text-sm font-medium">
                  <Navigation className="w-3 h-3" />
                  A 10 km de tu ubicación
                  <button
                    onClick={() => setUserLocation(null)}
                    className="ml-1 hover:text-green-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {selectedDate && (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 rounded-full text-sm font-medium">
                  <Calendar className="w-3 h-3" />
                  {format(selectedDate, "d 'de' MMMM", { locale: es })}
                  <button
                    onClick={() => setSelectedDate(null)}
                    className="ml-1 hover:text-teal-600"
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
                ) : filteredRestaurants.length === 0 ? (
                  'No se encontraron restaurantes'
                ) : (
                  `${filteredRestaurants.length} Restaurantes`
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
                <p className="text-teal-600 dark:text-teal-400 flex items-center gap-2">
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
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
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
                  className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
                >
                  Reintentar
                </Button>
                <BackButton 
                  label="Volver"
                  variant="ghost"
                />
              </div>
            </div>
          ) : filteredRestaurants.length > 0 ? (
            <>
              <div className="animate-fadeIn">
                <ActivityList 
                  activities={restaurantsAsActivities} 
                  viewMode={viewMode}
                  linkBasePath="/restaurant"
                />
              </div>
              
              {/* Botón "Cargar más" */}
              {hasMore && (
                <div className="flex justify-center mt-16 pb-8">
                  <Button
                    onClick={loadMoreRestaurants}
                    disabled={loadingMore}
                    size="lg"
                    className="px-10 py-6 text-base font-semibold bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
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
                        <span>Cargar más restaurantes</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
                {selectedDate ? (
                  <Calendar className="w-12 h-12 text-white" />
                ) : (
                  <UtensilsCrossed className="w-12 h-12 text-white" />
                )}
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                {selectedDate 
                  ? 'No hay disponibilidad para esta fecha'
                  : 'No encontramos restaurantes'
                }
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6 text-center max-w-md">
                {selectedDate
                  ? `No hay restaurantes con disponibilidad para el ${format(selectedDate, "d 'de' MMMM", { locale: es })}. Intentá con otra fecha u otros filtros.`
                  : 'Intentá con otros filtros o términos de búsqueda para descubrir más opciones gastronómicas'
                }
              </p>
              <Button
                onClick={clearAllFilters}
                className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white px-6 py-3 rounded-xl shadow-lg transition-all duration-300 hover:scale-105"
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
          establishments={filteredRestaurants as any}
          activities={[]}
          onBoundsChange={handleBoundsChange}
          onClose={() => setShowMap(false)}
        />
      )}
    </main>
  );
}
