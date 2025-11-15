'use client';

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { establishmentService, type TourOut } from '@/services/establishmentService';
import { getErrorMessage } from '@/lib/error-handler';
import { useAlert } from '@/hooks/use-alert';
import { useAuth } from '@/contexts/auth-context';
import ActivityList from '@/components/activities/activity-list';
import SearchBar from '@/components/search/search-bar';
import LocationFilter from '@/components/filters/location-filter';
import RatingFilter from '@/components/filters/rating-filter';
import PriceFilter from '@/components/filters/price-filter';
import { ActivityListLoading } from '@/components/activities/shared/activity-loading-states';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { SlidersHorizontal, X, MapPin, Star, Navigation, Compass, DollarSign } from 'lucide-react';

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
  
  // Estados para paginación
  const [displayedCount, setDisplayedCount] = useState(PAGE_SIZE);

  // Estados para agencias resultantes y listas combinadas
  const [filteredToursAgencies, setFilteredToursAgencies] = useState<any[]>([]);
  const [toursAgencies, setToursAgencies] = useState<any[]>([]);
  const [filteredToursByLocation, setFilteredToursByLocation] = useState<TourOut[] | null>(null);

  // Cargar tours
  useEffect(() => {
    let mounted = true;

    // Si no hay token, no podemos cargar los tours
    // ya que el endpoint requiere autenticación
    if (!token) {
      console.warn('⚠️ No hay token disponible. No se pueden cargar los tours.');
      if (mounted) {
        setError('Se requiere autenticación para cargar los tours.');
        setLoading(false);
      }
      return;
    }
    
    setLoading(true);

    establishmentService.listTours(token)
      .then((toursData) => {
        if (mounted) {
          setTours(toursData);
          setError(null);
        }
      })
      .catch((err: unknown) => {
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
  }, [token, searchQuery, filters, mapBounds, userLocation]);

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

  // Filtrar tours (solo búsqueda, rating y precio); el filtrado por ubicación y el fetch de agencias
  // se realiza en un efecto asíncrono porque requiere await.
  const filteredTours = useMemo(() => {
    let result = [...tours];

    // Búsqueda por nombre
    if (searchQuery) {
      result = result.filter((tour) =>
        tour.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Rating filter
    result = result.filter((tour) => {
      if (!tour.score) return true;
      const rating = tour.score || 0;
      return rating >= filters.rating.min && rating <= filters.rating.max;
    });

    // Price filter
    result = result.filter((tour) => {
      const price = Number(tour.price) || 0;
      return price >= filters.price.min && price <= filters.price.max;
    });

    return result;
  }, [tours, searchQuery, filters]);

  // Obtener agencias para los tours filtrados y aplicar filtros de ubicación/mapa de forma asíncrona
  // Función para calcular distancia (fórmula de Haversine) - la declaramos aquí (hoisted) para
  // evitar errores por usarla antes de su inicialización en efectos.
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

  useEffect(() => {
    let mounted = true;
    if (!token) {
      // Sin token no intentamos obtener agencias
      setFilteredToursAgencies([]);
      setToursAgencies([]);
      setFilteredToursByLocation(null);
      return;
    }

    // Indicar carga mientras buscamos agencias
    setLoading(true);

    (async () => {
      try {
        // Sólo necesitamos buscar agencias si hay filtros de ubicación activos
        const needsLocationFilter = Boolean(
          filters.location.country ||
            filters.location.city ||
            filters.location.neighborhood ||
            mapBounds ||
            userLocation
        );

        if (!needsLocationFilter) {
          // No aplicamos filtros de ubicación -> limpiar y no hacer peticiones adicionales
          if (mounted) {
            setFilteredToursByLocation(null);
            setFilteredToursAgencies([]);
            setToursAgencies([]);
            setError(null);
            setLoading(false);
          }
          return;
        }
        // 1. Obtener todas las agencias para los tours ya filtrados por nombre/rating
        const toursWithAgencies = await Promise.all(
          filteredTours.map(async (tour) => {
            const agency = await establishmentService.getToursAgency(tour.agency_id, token!);
            return { tour, agency };
          })
        );

        // 2. Aplicar los filtros de ubicación/mapa sobre el conjunto combinado
        let filtered = toursWithAgencies;

        // Ciudad
        if (filters.location.city) {
          filtered = filtered.filter(({ agency }) =>
            agency.locality?.toLowerCase().includes(filters.location.city.toLowerCase())
          );
        }

        // País
        if (filters.location.country) {
          filtered = filtered.filter(({ agency }) =>
            agency.country?.toLowerCase().includes(filters.location.country.toLowerCase())
          );
        }

        // Barrio
        // Nota: hay un filtro por barrio pero las agencias de tours no tienen barrio.
        // if (filters.location.neighborhood) {
        //   filtered = filtered.filter(({ agency }) =>
        //     agency.neighborhood?.toLowerCase().includes(filters.location.neighborhood.toLowerCase())
        //   );
        // }

        // Bounding box del mapa
        if (mapBounds) {
          filtered = filtered.filter(({ agency }) => {
            const { latitude, longitude } = agency;
            if (!latitude || !longitude) return false;
            return (
              latitude >= mapBounds.south &&
              latitude <= mapBounds.north &&
              longitude >= mapBounds.west &&
              longitude <= mapBounds.east
            );
          });
        }

        // Distancia al usuario (si no hay bounding box)
        if (userLocation && !mapBounds) {
          filtered = filtered.filter(({ agency }) => {
            if (!agency.latitude || !agency.longitude) return false;
            const distance = getDistance(
              userLocation.lat,
              userLocation.lng,
              agency.latitude,
              agency.longitude
            );
            return distance <= 10; // 10 km
          });
        }

        // 3. Convertir al array final de agencias y tours que pasaron los filtros
        const finalAgencies = filtered.map(({ agency }) => agency);
        const finalTours = filtered.map(({ tour }) => tour);

        if (mounted) {
          // guardamos las agencias y las tours filtradas por ubicación
          setFilteredToursAgencies(finalAgencies);
          setToursAgencies(finalAgencies);
          setFilteredToursByLocation(finalTours);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(getErrorMessage(err));
          setFilteredToursAgencies([]);
          setToursAgencies([]);
          setFilteredToursByLocation([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [filteredTours, searchQuery, filters, mapBounds, userLocation, token]);

  // Tours paginados
  const effectiveFilteredTours = useMemo(() => {
    return filteredToursByLocation ?? filteredTours;
  }, [filteredToursByLocation, filteredTours]);

  // Tours paginados
  const paginatedTours = useMemo(() => {
    return effectiveFilteredTours.slice(0, displayedCount);
  }, [effectiveFilteredTours, displayedCount]);

  const hasMore = displayedCount < effectiveFilteredTours.length;

  // Resetear paginación cuando cambien los filtros
  useEffect(() => {
    setDisplayedCount(PAGE_SIZE);
  }, [searchQuery, filters, mapBounds]);

  // Cargar más tours
  const loadMoreTours = useCallback(() => {
    setDisplayedCount((prev) => prev + PAGE_SIZE);
  }, []);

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
    return count;
  }, [filters, mapBounds, userLocation]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilters({
      location: { country: '', city: '', neighborhood: '' },
      rating: { min: 1, max: 5 },
      price: { min: 0, max: 10000 },
    });
    setMapBounds(null);
    setUserLocation(null);
    setDisplayedCount(PAGE_SIZE);
  };

  const [agencies, setAgencies] = useState<Record<number, any>>({}); // agency_id -> agency

  useEffect(() => {
    if (!paginatedTours?.length) return;

    const fetchAgencies = async () => {
      const entries = await Promise.all(
        paginatedTours.map(async (tour) => {
          const agency = await establishmentService.getToursAgency(tour.agency_id, token!);
          return [tour.agency_id, agency];
        })
      );
      setAgencies(Object.fromEntries(entries));
    };

    fetchAgencies();
  }, [paginatedTours, token]);

  const toursAsActivities = useMemo(() => {
    return paginatedTours.map((tour) => {
      const agency = agencies[tour.agency_id];
      return {
        id: tour.id,
        name: tour.title,
        type: 'Tour',
        description: tour.description || 'Agencia de tours y excursiones',
        price: Number(tour.price) || 0,
        rating: tour.score || 0,
        reviews: 0,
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
  }, [paginatedTours, agencies]);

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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
                ) : effectiveFilteredTours.length === 0 ? (
                  'No se encontraron tours'
                ) : (
                  `${effectiveFilteredTours.length} Tours`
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
          ) : effectiveFilteredTours.length > 0 ? (
            <>
              <div className="animate-fadeIn">
                <ActivityList activities={toursAsActivities} viewMode={viewMode} linkBasePath="/tour" />
              </div>
              
              {/* Botón "Cargar más" */}
              {hasMore && (
                <div className="flex justify-center mt-16 pb-8">
                  <Button
                    onClick={loadMoreTours}
                    size="lg"
                    className="px-10 py-6 text-base font-semibold bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95"
                  >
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
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
              <div className="w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
                <Compass className="w-12 h-12 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                No encontramos tours
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6 text-center max-w-md">
                Intentá con otros filtros o términos de búsqueda para descubrir
                más opciones de tours y excursiones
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
          establishments={tours as any}
          activities={[]}
          onBoundsChange={(bounds) => {
            setMapBounds(bounds);
            setShowMap(false);
          }}
          onClose={() => setShowMap(false)}
        />
      )}
    </main>
  );
}
