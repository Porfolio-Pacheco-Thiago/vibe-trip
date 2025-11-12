'use client';

import type { Activity } from '@/lib/activities-data';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useBooking } from '@/contexts/booking-context';
import { MapPin, Phone, Mail, Star, Clock, DollarSign, Calendar, Play, ChevronLeft, ChevronRight, Store, ArrowRight, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useState, useEffect, useRef } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { establishmentService, type EstablishmentOut, type RestaurantOut, type ToursAgencyOut } from '@/services/establishmentService';
import { BackButton } from '@/components/shared';
import dynamic from 'next/dynamic';
import { getEstablishmentRoute, getEstablishmentPublicRoute } from '@/lib/establishment-routes';

const ReadOnlyMap = dynamic(() => import('@/components/business/read-only-map'), { ssr: false });

interface TourDetailsProps {
  tour: Activity;
}

type MediaItem = {
  type: 'image' | 'video';
  url: string;
  id?: number;
};

// Helper to format schedule string into array of day schedules
// Input: "Lunes, Miércoles: 09:00 - 18:00 | Sábado, Domingo: 10:00 - 14:00"
// Output: [{ days: "Lunes, Miércoles", hours: "09:00 - 18:00" }, ...]
const formatSchedule = (scheduleString?: string) => {
  if (!scheduleString) return null;
  
  return scheduleString.split('|').map(block => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    // Split only on the FIRST colon to separate days from hours
    const colonIndex = trimmed.indexOf(':');
    if (colonIndex === -1) return null;
    const days = trimmed.substring(0, colonIndex).trim();
    const hours = trimmed.substring(colonIndex + 1).trim();
    return { days, hours };
  }).filter(Boolean);
};

export default function HorariosTourDetails({ tour }: TourDetailsProps) {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const { setSelectedActivity } = useBooking();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [isReserving, setIsReserving] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [establishment, setEstablishment] = useState<RestaurantOut | ToursAgencyOut | null>(null);
  const [establishmentType, setEstablishmentType] = useState<'restaurant' | 'tours_agency' | null>(null);
  const [loadingEstablishment, setLoadingEstablishment] = useState(false);
  const carouselRefMobile = useRef<HTMLDivElement>(null);
  const carouselRefDesktop = useRef<HTMLDivElement>(null);

  // Helper function to navigate to establishment
  const navigateToEstablishment = (subpath: string = '') => {
    if (!tour.establishmentId || !establishmentType) return;
    
    // For public-facing links (no subpath or '/public'), use type-specific public route
    if (!subpath || subpath === '/public') {
      const route = getEstablishmentPublicRoute(tour.establishmentId, establishmentType);
      router.push(route);
    } else {
      // For admin paths, use the shared establishment route
      const route = getEstablishmentRoute(tour.establishmentId, establishmentType, subpath);
      router.push(route);
    }
  };

  // Computed location from establishment or fallback to tour location
  const locationData = establishment ? {
    country: establishment.country || tour.location.country,
    city: establishment.locality || tour.location.city,
    neighborhood: establishment.additional_info || tour.location.neighborhood,
    address: establishment.formatted_address || tour.location.address,
    coordinates: {
      lat: establishment.latitude || tour.location.coordinates.lat,
      lng: establishment.longitude || tour.location.coordinates.lng,
    },
    phone: establishment.contact_phone || tour.location.phone,
    email: establishment.contact_email || tour.location.email,
  } : tour.location;

  // Las imágenes ya vienen cargadas en tour.image y tour.media.photos
  // gracias a fetchAppTourById que las precarga
  useEffect(() => {
    console.log('📸 Tour media loaded from API:');
    console.log('  - Main image:', tour.image);
    console.log('  - Photos:', tour.media?.photos?.length || 0);
    console.log('  - All photos:', tour.media?.photos);
    setLoadingMedia(false);
  }, [tour.id]);

  // Fetch establishment info and determine type
  useEffect(() => {
    const fetchEstablishment = async () => {
      if (!tour.establishmentId) {
        return;
      }
      
      setLoadingEstablishment(true);
      try {
        // Try restaurant first
        try {
          const restaurant = await establishmentService.getRestaurant(tour.establishmentId, '');
          setEstablishment(restaurant);
          setEstablishmentType('restaurant');
          return;
        } catch {
          // If not a restaurant, try tours agency
          const toursAgency = await establishmentService.getToursAgency(tour.establishmentId, '');
          setEstablishment(toursAgency);
          setEstablishmentType('tours_agency');
        }
      } catch (error) {
        console.error('Error fetching establishment:', error);
      } finally {
        setLoadingEstablishment(false);
      }
    };

    fetchEstablishment();
  }, [tour.establishmentId]);

  // Debug log for locationData
  useEffect(() => {
    console.log('🗺️ LocationData computed:', {
      coordinates: locationData.coordinates,
      address: locationData.address,
      city: locationData.city,
      hasEstablishment: !!establishment
    });
    console.log('🔍 Map will show?', locationData.coordinates.lat !== 0 && locationData.coordinates.lng !== 0);
  }, [locationData, establishment]);

  const handleReserve = () => {
    setIsReserving(true);
    setSelectedActivity(tour);

    // Simulate loading state for smooth transition
    setTimeout(() => {
      if (isLoggedIn) {
        router.push(`/booking/date/${tour.id}`);
      } else {
        router.push('/register');
      }
    }, 300);
  };

  // Use images and videos that come already loaded from tour object (from fetchAppTourById)
  const allMedia: MediaItem[] = [
    // Use photos from tour.media.photos (already loaded by fetchAppTourById)
    ...(tour.media?.photos || []).map((url: string) => ({ 
      type: 'image' as const, 
      url 
    })),
    // Add videos from tour.media.videos
    ...(tour.media?.videos || []).map((url: string) => ({
      type: 'video' as const,
      url
    })),
    // Fallback to tour.image if no media.photos and no videos
    ...((!tour.media?.photos || tour.media.photos.length === 0) && 
        (!tour.media?.videos || tour.media.videos.length === 0) && 
        tour.image 
      ? [{ type: 'image' as const, url: tour.image }]
      : []
    ),
  ];

  // Determine if the tour actually has meaningful media to show.
  // Treat single placeholder images as no-media so the media box hides.
  const hasMedia = (() => {
    if (!allMedia || allMedia.length === 0) return false;
    if (allMedia.length === 1) {
      const u = allMedia[0].url || '';
      if (u === '/placeholder.svg' || u.includes('placeholder.svg')) return false;
      if (u.trim() === '') return false;
    }
    return true;
  })();

  // Navigation functions for carousel
  const scrollToCurrentImage = (index: number) => {
    // Scroll mobile carousel
    if (carouselRefMobile.current) {
      const thumbnails = carouselRefMobile.current.querySelectorAll('button');
      if (thumbnails[index]) {
        thumbnails[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
    // Scroll desktop carousel
    if (carouselRefDesktop.current) {
      const thumbnails = carouselRefDesktop.current.querySelectorAll('button');
      if (thumbnails[index]) {
        thumbnails[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  };

  const handlePrevious = () => {
    setImageLoaded(false);
    const newIndex = currentImageIndex === 0 ? allMedia.length - 1 : currentImageIndex - 1;
    setCurrentImageIndex(newIndex);
    scrollToCurrentImage(newIndex);
  };

  const handleNext = () => {
    setImageLoaded(false);
    const newIndex = currentImageIndex === allMedia.length - 1 ? 0 : currentImageIndex + 1;
    setCurrentImageIndex(newIndex);
    scrollToCurrentImage(newIndex);
  };

  return (
    <main className="min-h-screen bg-background">
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0% { background-position: -1000px 0; }
          100% { background-position: 1000px 0; }
        }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes pulseIcon {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.6s ease-out forwards;
        }
        .animate-scaleIn {
          animation: scaleIn 0.4s ease-out forwards;
        }
        .skeleton {
          background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
          background-size: 1000px 100%;
          animation: shimmer 2s infinite;
        }
        .delay-100 { animation-delay: 0.1s; }
        .delay-200 { animation-delay: 0.2s; }
        .delay-300 { animation-delay: 0.3s; }
      `}</style>

      {/* Mobile Layout */}
      <div className="lg:hidden">
        <BackButton className="p-4" />

        {hasMedia && (
          <div className="relative animate-fadeIn">
          <div className="relative h-[300px] w-full overflow-hidden rounded-b-2xl">
            {loadingMedia && !imageLoaded && (
              <div className="absolute inset-0 skeleton" />
            )}
            {allMedia[currentImageIndex]?.type === 'video' ? (
              <div className="relative h-full w-full group">
                <video
                  src={allMedia[currentImageIndex]?.url || ''}
                  controls
                  className="h-full w-full object-cover transition-opacity duration-500"
                  onLoadedData={() => setImageLoaded(true)}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity duration-300">
                  <div className="bg-black/50 backdrop-blur-sm rounded-full p-4">
                    <Play className="h-8 w-8 text-white" />
                  </div>
                </div>
              </div>
            ) : (
              <Image
                src={allMedia[currentImageIndex]?.url || '/placeholder.svg'}
                alt={tour.name}
                fill
                className={`object-cover transition-opacity duration-500 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
                onLoad={() => setImageLoaded(true)}
                priority={currentImageIndex === 0}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
            {tour.trending && (
              <div className="absolute right-4 top-4 rounded-lg bg-[#FFD166] px-4 py-2 text-sm font-bold text-[#333333] shadow-lg animate-scaleIn backdrop-blur-sm">
                ✨ TRENDING
              </div>
            )}
          </div>

            {allMedia.length > 1 && (
            <div className="relative px-4 pb-4 pt-2">
              {/* Left Arrow */}
              <button
                onClick={handlePrevious}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-20 bg-gray-800/70 hover:bg-gray-800 rounded-full p-1.5 transition-all duration-200"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-4 w-4 text-white" />
              </button>

              {/* Right Arrow */}
              <button
                onClick={handleNext}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-20 bg-gray-800/70 hover:bg-gray-800 rounded-full p-1.5 transition-all duration-200"
                aria-label="Next image"
              >
                <ChevronRight className="h-4 w-4 text-white" />
              </button>

              <div ref={carouselRefMobile} className="flex gap-3 overflow-x-auto scrollbar-hide p-1">
                {allMedia.map((media, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setImageLoaded(false);
                    setCurrentImageIndex(index);
                  }}
                  className={`relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg transition-all duration-200 ${
                    currentImageIndex === index
                      ? 'ring-2 ring-cyan-500 opacity-100'
                      : 'ring-1 ring-gray-300 dark:ring-gray-600 opacity-70 hover:opacity-100'
                  }`}
                >
                  {media.type === 'video' ? (
                    <>
                      <video
                        src={media.url}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute bottom-1 right-1 bg-black/70 rounded p-0.5">
                        <Play className="h-2.5 w-2.5 text-white fill-white" />
                      </div>
                    </>
                  ) : (
                    <Image
                      src={media.url || '/placeholder.svg'}
                      alt={`Media ${index + 1}`}
                      fill
                      className="object-cover"
                    />
                  )}
                </button>
              ))}
              </div>
              </div>
            )}
          </div>
        )}

        <div className="p-6 space-y-6">
              <div className="animate-fadeIn">
            <h1 className="mb-4 text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white leading-tight">
              {tour.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl px-3 py-2 shadow-sm hover:shadow-md transition-all duration-200">
                <div className="p-1 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg">
                  <Star className="h-3.5 w-3.5 text-white fill-white" />
                </div>
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {tour.rating}
                </span>
                <span className="text-xs text-gray-600 dark:text-gray-400">
                  ({tour.reviews} reseñas)
                </span>
              </div>
            </div>
          </div>

          <div className="animate-fadeIn delay-100 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm hover:shadow-lg transition-all duration-300">
            <h2 className="mb-3 text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500"></div>
              Descripción
            </h2>
            <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
              {tour.description}
            </p>
          </div>

          {/* Establishment Info Card */}
          {tour.establishmentId && establishment && (
            <div className="bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl transition-all duration-300 hover:border-cyan-300 dark:hover:border-cyan-700 animate-fadeIn">
              <button
                onClick={() => navigateToEstablishment('/public')}
                className="w-full p-5 text-left hover:bg-gray-50 dark:hover:bg-gray-750 rounded-xl transition-all duration-300 group cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  {/* Icon or Image placeholder */}
                  <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br from-cyan-100 to-teal-100 dark:from-cyan-900 dark:to-teal-900 flex items-center justify-center flex-shrink-0">
                    <Store className="h-8 w-8 text-cyan-600 dark:text-cyan-400" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-bold text-gray-900 dark:text-white truncate mb-2">
                      {establishment.title}
                    </h3>
                    
                    <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400 mb-2">
                      <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-medium">
                        {establishmentType === 'restaurant' ? 'Restaurant' : 'Tours Agency'}
                      </span>
                    </div>

                    {establishment.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                        {establishment.description}
                      </p>
                    )}
                  </div>

                  <div className="flex-shrink-0 ml-2">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 group-hover:from-cyan-100 group-hover:to-teal-100 dark:group-hover:from-cyan-900/30 dark:group-hover:to-teal-900/30 transition-all duration-300">
                      <ArrowRight className="h-5 w-5 text-cyan-600 dark:text-cyan-400 group-hover:translate-x-1 transition-transform duration-300" />
                    </div>
                  </div>
                </div>
                
                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                  <p className="text-xs text-center text-gray-500 dark:text-gray-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 font-medium transition-colors duration-200">
                    Ver perfil del establecimiento
                  </p>
                </div>
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 animate-fadeIn delay-200">
            <div className="relative overflow-hidden bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 rounded-xl border border-cyan-200 dark:border-cyan-800 p-4 shadow-sm hover:shadow-lg transition-all duration-300 hover:scale-[1.02]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-medium text-gray-600 dark:text-gray-400">Precio</h2>
                <div className="p-1.5 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-lg">
                  <DollarSign className="h-4 w-4 text-white" />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                ${tour.price.toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">por persona</p>
            </div>

            {tour.duration && (
              <div className="relative overflow-hidden bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 rounded-xl border border-purple-200 dark:border-purple-800 p-4 shadow-sm hover:shadow-lg transition-all duration-300 hover:scale-[1.02]">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-medium text-gray-600 dark:text-gray-400">Duración</h2>
                  <div className="p-1.5 bg-gradient-to-br from-purple-400 to-pink-500 rounded-lg">
                    <Clock className="h-4 w-4 text-white" />
                  </div>
                </div>
                <p className="text-xl font-bold text-gray-900 dark:text-white">
                  {tour.duration >= 60 
                    ? `${Math.floor(tour.duration / 60)}h ${tour.duration % 60 > 0 ? `${tour.duration % 60}min` : ''}`.trim()
                    : `${tour.duration} min`
                  }
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">duración estimada</p>
              </div>
            )}
          </div>

          {tour.schedule && (
            <div className="animate-fadeIn delay-200">
              <div className="relative overflow-hidden bg-gradient-to-br from-orange-50 to-yellow-50 dark:from-orange-950/20 dark:to-yellow-950/20 rounded-xl border border-orange-200 dark:border-orange-800 p-4 shadow-sm hover:shadow-lg transition-all duration-300">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1.5 bg-gradient-to-br from-orange-400 to-yellow-500 rounded-lg">
                    <Clock className="h-4 w-4 text-white" />
                  </div>
                  <h2 className="text-sm font-medium text-gray-600 dark:text-gray-400">Horarios</h2>
                </div>
                <div className="grid grid-cols-1 gap-2 w-full">
                  {formatSchedule(tour.schedule)?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-gradient-to-r from-card to-card/50 hover:from-green-50/50 hover:to-emerald-50/50 dark:hover:from-green-950/10 dark:hover:to-emerald-950/10 transition-all w-full"
                    >
                      <div className="flex items-center gap-2 flex-1">
                        <Calendar className="h-4 w-4 text-primary flex-shrink-0" />
                        <span className="font-semibold text-foreground text-sm">
                          {item?.days}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant="outline" className="bg-green-100 dark:bg-green-950/30 border-green-300 dark:border-green-800 font-mono text-green-700 dark:text-green-300 text-xs">
                          {item?.hours}
                        </Badge>
                        <Check className="h-3 w-3 text-green-500 flex-shrink-0" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="animate-fadeIn delay-300 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm hover:shadow-lg transition-all duration-300">
            <h2 className="mb-4 text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500"></div>
              Ubicación del{' '}
              {tour.establishmentId ? (
                <button
                  onClick={() => navigateToEstablishment('/public')}
                  className="text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:underline transition-colors duration-200"
                >
                  Establecimiento
                </button>
              ) : (
                <span>Establecimiento</span>
              )}
            </h2>
            <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
              Esta tour se realiza en la ubicación del establecimiento
            </p>
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 hover:from-cyan-50 hover:to-teal-50 dark:hover:from-cyan-950/20 dark:hover:to-teal-950/20 transition-all duration-200 border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800">
                <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-cyan-600 dark:text-cyan-400 transition-transform duration-300 hover:scale-110" />
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{locationData.address}</p>
                  {(locationData.neighborhood || locationData.city) && (
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {[locationData.neighborhood, locationData.city].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {tour.location.reference && (
                    <p className="mt-1 text-xs italic text-gray-500 dark:text-gray-500">
                      {tour.location.reference}
                    </p>
                  )}
                </div>
              </div>

              {locationData.phone && (
                <a
                  href={`tel:${locationData.phone}`}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 hover:from-cyan-50 hover:to-teal-50 dark:hover:from-cyan-950/20 dark:hover:to-teal-950/20 transition-all duration-200 border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800 group active:scale-98"
                >
                  <Phone className="h-4 w-4 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 group-hover:rotate-12 transition-transform duration-300" />
                  <span className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 font-medium transition-colors duration-200">
                    {locationData.phone}
                  </span>
                </a>
              )}

              {locationData.email && (
                <a
                  href={`mailto:${locationData.email}`}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 hover:from-cyan-50 hover:to-teal-50 dark:hover:from-cyan-950/20 dark:hover:to-teal-950/20 transition-all duration-200 border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800 group active:scale-98"
                >
                  <Mail className="h-4 w-4 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform duration-300" />
                  <span className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 font-medium transition-colors duration-200">
                    {locationData.email}
                  </span>
                </a>
              )}
            </div>

            {/* Mapa de ubicación */}
            {(locationData.coordinates.lat !== 0 || locationData.coordinates.lng !== 0) && locationData.address && (
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                    Ubicación en el Mapa
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Vista del mapa con la ubicación exacta del establecimiento
                  </p>
                </div>
                <div className="rounded-lg overflow-hidden border-2 border-gray-200 dark:border-gray-700 shadow-md">
                  <ReadOnlyMap 
                    coordinates={locationData.coordinates}
                    address={locationData.address}
                    neighbourhood={locationData.city || locationData.neighborhood}
                    country={locationData.country}
                    establishmentType={establishmentType === 'restaurant' ? 'restaurant' : establishmentType === 'tours_agency' ? 'tours-agency' : null}
                  />
                </div>
              </div>
            )}

            {/* Botón Ver en Google Maps - Siempre visible */}
            {locationData.address && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationData.address || `${locationData.coordinates.lat},${locationData.coordinates.lng}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white text-sm font-semibold rounded-lg shadow-md hover:shadow-lg transition-all duration-200 active:scale-95"
                style={{
                  background: 'linear-gradient(to right, #06b6d4, #14b8a6)',
                  color: 'white'
                }}
              >
                <MapPin className="h-4 w-4" />
                Ver en Google Maps
              </a>
            )}
          </div>

          {tour.reviewsList && tour.reviewsList.length > 0 && (
            <div className="animate-fadeIn delay-300">
              <h2 className="mb-4 text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500"></div>
                Reseñas
              </h2>

              <div className="mb-4 flex items-center gap-3 p-4 rounded-xl bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border border-yellow-200 dark:border-yellow-800 shadow-sm">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-gray-900 dark:text-white">
                    {tour.rating}
                  </span>
                  <div className="p-1.5 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg">
                    <Star className="h-4 w-4 text-white fill-white" />
                  </div>
                </div>
                <div className="text-gray-600 dark:text-gray-400">
                  <div className="text-sm font-bold text-gray-900 dark:text-white">Excelente</div>
                  <div className="text-xs">{tour.reviews} reseñas</div>
                </div>
              </div>

              <div className="space-y-3">
                {tour.reviewsList.slice(0, 3).map((review, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800 shadow-sm hover:shadow-lg transition-all duration-300 hover:scale-[1.01] animate-fadeIn"
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        {review.userName}
                      </span>
                      <div className="flex items-center gap-1 bg-gradient-to-r from-yellow-100 to-orange-100 dark:from-yellow-900/30 dark:to-orange-900/30 px-2 py-1 rounded-lg border border-yellow-200 dark:border-yellow-800">
                        <Star className="h-3 w-3 text-yellow-600 dark:text-yellow-400 fill-yellow-600 dark:fill-yellow-400" />
                        <span className="text-xs font-bold text-gray-900 dark:text-white">
                          {review.rating}
                        </span>
                      </div>
                    </div>

                    {review.title && (
                      <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">
                        {review.title}
                      </h3>
                    )}

                    <p className="mb-2.5 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                      {review.text}
                    </p>

                    <p className="text-[10px] text-gray-500 dark:text-gray-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(new Date(review.date), {
                        addSuffix: true,
                        locale: es,
                      })}
                    </p>
                  </div>
                ))}
              </div>

              {tour.reviewsList.length > 3 && (
                <Button
                  variant="outline"
                  className="mt-4 w-full bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 hover:border-cyan-500 dark:hover:border-cyan-500 hover:bg-cyan-50 dark:hover:bg-cyan-950/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 font-semibold text-sm"
                >
                  Ver todas las reseñas ({tour.reviewsList.length})
                </Button>
              )}
            </div>
          )}

          <Button
            onClick={handleReserve}
            disabled={isReserving}
            className="h-14 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-base font-bold text-white shadow-xl hover:shadow-2xl hover:scale-[1.03] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-700" />
            {isReserving ? (
              <div className="flex items-center gap-2.5 relative z-10">
                <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                <span>Procesando...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 relative z-10">
                <Calendar className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
                <span>Reservar Ahora</span>
              </div>
            )}
          </Button>
        </div>
      </div>

  {/* Desktop Layout */}
  <div className="hidden lg:block">
        <div className="mx-auto max-w-7xl px-8 py-8">
          <BackButton className="mb-8" />

          <div className="grid grid-cols-[60%_40%] gap-8">
            {/* Left Column */}
            <div className="space-y-8">
              {hasMedia && (
                <div className="animate-fadeIn">
                  <div className="relative mb-5 h-[500px] overflow-hidden rounded-2xl shadow-xl">
                    {loadingMedia && !imageLoaded && (
                      <div className="absolute inset-0 skeleton" />
                    )}
                    {allMedia[currentImageIndex]?.type === 'video' ? (
                      <div className="relative h-full w-full group">
                        <video
                          src={allMedia[currentImageIndex]?.url || ''}
                          controls
                          className="h-full w-full object-cover transition-opacity duration-500"
                          onLoadedData={() => setImageLoaded(true)}
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity duration-300">
                          <div className="bg-black/50 backdrop-blur-sm rounded-full p-6">
                            <Play className="h-12 w-12 text-white" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <Image
                        src={allMedia[currentImageIndex]?.url || '/placeholder.svg'}
                        alt={tour.name}
                        fill
                        className={`object-cover transition-all duration-500 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
                        onLoad={() => setImageLoaded(true)}
                        priority={currentImageIndex === 0}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
                    {tour.trending && (
                      <div className="absolute right-6 top-6 rounded-xl bg-[#FFD166] px-6 py-3 font-bold text-[#333333] shadow-2xl animate-scaleIn backdrop-blur-sm border border-[#FFD166]/50">
                        ✨ TRENDING
                      </div>
                    )}
                  </div>

                  {allMedia.length > 1 && (
                    <div className="relative pl-6 pr-6 pb-3 pt-2">
                      {/* Left Arrow */}
                      <button
                        onClick={handlePrevious}
                        className="absolute left-2 top-1/2 -translate-y-1/2 z-20 bg-gray-800/70 hover:bg-gray-800 rounded-full p-2 transition-all duration-200"
                        aria-label="Previous image"
                      >
                        <ChevronLeft className="h-5 w-5 text-white" />
                      </button>

                      {/* Right Arrow */}
                      <button
                        onClick={handleNext}
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-20 bg-gray-800/70 hover:bg-gray-800 rounded-full p-2 transition-all duration-200"
                        aria-label="Next image"
                      >
                        <ChevronRight className="h-5 w-5 text-white" />
                      </button>

                      <div ref={carouselRefDesktop} className="flex gap-4 overflow-x-auto scrollbar-hide p-1">
                        {allMedia.map((media, index) => (
                        <button
                          key={index}
                          onClick={() => {
                            setImageLoaded(false);
                            setCurrentImageIndex(index);
                          }}
                          className={`relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg transition-all duration-200 ${
                            currentImageIndex === index
                              ? 'ring-2 ring-cyan-500 opacity-100'
                              : 'ring-1 ring-gray-300 dark:ring-gray-600 opacity-70 hover:opacity-100'
                          }`}
                        >
                          {media.type === 'video' ? (
                            <>
                              <video
                                src={media.url}
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute bottom-1.5 right-1.5 bg-black/70 rounded p-0.5">
                                <Play className="h-3 w-3 text-white fill-white" />
                              </div>
                            </>
                          ) : (
                            <Image
                              src={media.url || '/placeholder.svg'}
                              alt={`Media ${index + 1}`}
                              fill
                              className="object-cover"
                            />
                          )}
                        </button>
                      ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="animate-fadeIn delay-100 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-md hover:shadow-xl transition-all duration-300">
                <h2 className="mb-4 text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500"></div>
                  Descripción
                </h2>
                <p className="text-base leading-relaxed text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                  {tour.description}
                </p>
              </div>

              {/* Establishment Info Card - DESKTOP */}
              {tour.establishmentId && establishment && (
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-md hover:shadow-xl transition-all duration-300 animate-fadeIn delay-150">
                  <button
                    onClick={() => navigateToEstablishment()}
                    className="w-full p-6 text-left hover:bg-gray-50 dark:hover:bg-gray-750 rounded-2xl transition-all duration-300 group"
                  >
                    <div className="flex items-center gap-5">
                      {/* Icon or Image placeholder */}
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-gradient-to-br from-cyan-100 to-teal-100 dark:from-cyan-900 dark:to-teal-900 flex items-center justify-center flex-shrink-0">
                        <Store className="h-10 w-10 text-cyan-600 dark:text-cyan-400" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">
                            {establishment.title}
                          </h3>
                          {establishment.review_score && (
                            <div className="flex items-center gap-1 bg-gradient-to-r from-yellow-100 to-orange-100 dark:from-yellow-900/30 dark:to-orange-900/30 px-2 py-1 rounded-lg flex-shrink-0">
                              <Star className="h-4 w-4 text-yellow-600 dark:text-yellow-400 fill-current" />
                              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {establishment.review_score}
                              </span>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
                          <span className="px-2 py-1 rounded-md bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-medium">
                            {establishmentType === 'restaurant' ? 'Restaurant' : 'Tours Agency'}
                          </span>
                        </div>

                        {establishment.description && (
                          <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                            {establishment.description}
                          </p>
                        )}
                      </div>

                      <div className="flex-shrink-0 ml-2">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 group-hover:from-cyan-100 group-hover:to-teal-100 dark:group-hover:from-cyan-900/30 dark:group-hover:to-teal-900/30 transition-all duration-300">
                          <ArrowRight className="h-6 w-6 text-cyan-600 dark:text-cyan-400 group-hover:translate-x-1 transition-transform duration-300" />
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                      <p className="text-sm text-center text-gray-500 dark:text-gray-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 font-medium transition-colors duration-200">
                        Ver perfil del establecimiento
                      </p>
                    </div>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-5 animate-fadeIn delay-200">
                <div className="relative overflow-hidden bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 rounded-2xl border border-cyan-200 dark:border-cyan-800 p-6 shadow-md hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-medium text-gray-600 dark:text-gray-400">Precio</h2>
                    <div className="p-2 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-lg">
                      <DollarSign className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white mb-1">
                    ${tour.price.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">por persona</p>
                </div>

                {tour.duration && (
                  <div className="relative overflow-hidden bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 rounded-2xl border border-purple-200 dark:border-purple-800 p-6 shadow-md hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-medium text-gray-600 dark:text-gray-400">Duración</h2>
                      <div className="p-2 bg-gradient-to-br from-purple-400 to-pink-500 rounded-lg">
                        <Clock className="h-5 w-5 text-white" />
                      </div>
                    </div>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white mb-1">
                      {tour.duration >= 60 
                        ? `${Math.floor(tour.duration / 60)}h ${tour.duration % 60 > 0 ? `${tour.duration % 60}min` : ''}`.trim()
                        : `${tour.duration} min`
                      }
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">duración estimada</p>
                  </div>
                )}
              </div>

              {tour.schedule && (
                <div className="animate-fadeIn delay-200">
                  <div className="relative overflow-hidden bg-gradient-to-br from-orange-50 to-yellow-50 dark:from-orange-950/20 dark:to-yellow-950/20 rounded-2xl border border-orange-200 dark:border-orange-800 p-6 shadow-md hover:shadow-xl transition-all duration-300">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-gradient-to-br from-orange-400 to-yellow-500 rounded-lg">
                        <Clock className="h-5 w-5 text-white" />
                      </div>
                      <h2 className="text-base font-semibold text-gray-900 dark:text-white">Horarios</h2>
                    </div>
                    <div className="grid grid-cols-1 gap-3 w-full">
                      {formatSchedule(tour.schedule)?.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-gradient-to-r from-card to-card/50 hover:from-green-50/50 hover:to-emerald-50/50 dark:hover:from-green-950/10 dark:hover:to-emerald-950/10 transition-all w-full"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <Calendar className="h-5 w-5 text-primary flex-shrink-0" />
                            <span className="font-semibold text-foreground truncate">
                              {item?.days}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Badge variant="outline" className="bg-green-100 dark:bg-green-950/30 border-green-300 dark:border-green-800 font-mono text-green-700 dark:text-green-300">
                              {item?.hours}
                            </Badge>
                            <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="animate-fadeIn delay-300 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-md hover:shadow-xl transition-all duration-300">
                <h2 className="mb-5 text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500"></div>
                  Ubicación del{' '}
                  {tour.establishmentId ? (
                    <button
                      onClick={() => navigateToEstablishment('/public')}
                      className="text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:underline transition-colors duration-200"
                    >
                      Establecimiento
                    </button>
                  ) : (
                    <span>Establecimiento</span>
                  )}
                </h2>
                <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
                  Esta tour se realiza en la ubicación del establecimiento
                </p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 hover:from-cyan-50 hover:to-teal-50 dark:hover:from-cyan-950/20 dark:hover:to-teal-950/20 transition-all duration-200 border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800">
                    <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-cyan-600 dark:text-cyan-400 hover:scale-110 transition-transform duration-300" />
                    <div>
                      <p className="text-base font-semibold text-gray-900 dark:text-white">
                        {locationData.address}
                      </p>
                      {(locationData.neighborhood || locationData.city) && (
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {[locationData.neighborhood, locationData.city].filter(Boolean).join(', ')}
                        </p>
                      )}
                      {tour.location.reference && (
                        <p className="mt-1 text-xs italic text-gray-500 dark:text-gray-500">
                          {tour.location.reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {locationData.phone && (
                    <a
                      href={`tel:${locationData.phone}`}
                      className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 hover:from-cyan-50 hover:to-teal-50 dark:hover:from-cyan-950/20 dark:hover:to-teal-950/20 transition-all duration-200 border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800 group active:scale-98"
                    >
                      <Phone className="h-5 w-5 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 group-hover:rotate-12 transition-transform duration-300" />
                      <span className="text-base text-gray-700 dark:text-gray-300 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 font-medium transition-colors duration-200">
                        {locationData.phone}
                      </span>
                    </a>
                  )}

                  {locationData.email && (
                    <a
                      href={`mailto:${locationData.email}`}
                      className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 hover:from-cyan-50 hover:to-teal-50 dark:hover:from-cyan-950/20 dark:hover:to-teal-950/20 transition-all duration-200 border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800 group active:scale-98"
                    >
                      <Mail className="h-5 w-5 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform duration-300" />
                      <span className="text-base text-gray-700 dark:text-gray-300 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 font-medium transition-colors duration-200">
                        {locationData.email}
                      </span>
                    </a>
                  )}
                </div>

                {/* Mapa de ubicación */}
                {(locationData.coordinates.lat !== 0 || locationData.coordinates.lng !== 0) && locationData.address && (
                  <div className="mt-5 pt-5 border-t border-gray-200 dark:border-gray-700">
                    <div className="mb-4">
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <MapPin className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                        Ubicación en el Mapa
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Vista del mapa con la ubicación exacta del establecimiento
                      </p>
                    </div>
                    <div className="rounded-xl overflow-hidden border-2 border-gray-200 dark:border-gray-700 shadow-lg">
                      <ReadOnlyMap 
                        coordinates={locationData.coordinates}
                        address={locationData.address}
                        neighbourhood={locationData.city || locationData.neighborhood}
                        country={locationData.country}
                        establishmentType={establishmentType === 'restaurant' ? 'restaurant' : establishmentType === 'tours_agency' ? 'tours-agency' : null}
                      />
                    </div>
                  </div>
                )}

                {/* Botón Ver en Google Maps - Siempre visible */}
                {locationData.address && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationData.address || `${locationData.coordinates.lat},${locationData.coordinates.lng}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 flex items-center justify-center gap-2 w-full py-3 px-4 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white text-base font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 active:scale-95"
                    style={{
                      background: 'linear-gradient(to right, #06b6d4, #14b8a6)',
                      color: 'white'
                    }}
                  >
                    <MapPin className="h-5 w-5" />
                    Ver en Google Maps
                  </a>
                )}
              </div>

              {tour.reviewsList && tour.reviewsList.length > 0 && (
                <div className="animate-fadeIn delay-300">
                  <h2 className="mb-5 text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500"></div>
                    Reseñas
                  </h2>

                  <div className="mb-6 flex items-center gap-4 p-6 rounded-2xl bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border border-yellow-200 dark:border-yellow-800 shadow-md">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-bold text-gray-900 dark:text-white">
                        {tour.rating}
                      </span>
                      <div className="p-2 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg">
                        <Star className="h-5 w-5 text-white fill-white" />
                      </div>
                    </div>
                    <div className="text-gray-600 dark:text-gray-400">
                      <div className="text-base font-bold text-gray-900 dark:text-white">Excelente</div>
                      <div className="text-xs">{tour.reviews} reseñas</div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {tour.reviewsList.slice(0, 5).map((review, index) => (
                      <div
                        key={index}
                        className="rounded-2xl border border-gray-200 dark:border-gray-700 p-5 bg-white dark:bg-gray-800 shadow-md hover:shadow-xl transition-all duration-300 hover:scale-[1.01] animate-fadeIn"
                        style={{ animationDelay: `${index * 0.1}s` }}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-base font-bold text-gray-900 dark:text-white">
                            {review.userName}
                          </span>
                          <div className="flex items-center gap-1.5 bg-gradient-to-r from-yellow-100 to-orange-100 dark:from-yellow-900/30 dark:to-orange-900/30 px-3 py-1.5 rounded-lg border border-yellow-200 dark:border-yellow-800">
                            <Star className="h-4 w-4 text-yellow-600 dark:text-yellow-400 fill-yellow-600 dark:fill-yellow-400" />
                            <span className="text-sm font-bold text-gray-900 dark:text-white">
                              {review.rating}
                            </span>
                          </div>
                        </div>

                        {review.title && (
                          <h3 className="mb-2 text-base font-semibold text-gray-900 dark:text-white">
                            {review.title}
                          </h3>
                        )}

                        <p className="mb-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                          {review.text}
                        </p>

                        <p className="text-xs text-gray-500 dark:text-gray-500 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDistanceToNow(new Date(review.date), {
                            addSuffix: true,
                            locale: es,
                          })}
                        </p>
                      </div>
                    ))}
                  </div>

                  {tour.reviewsList.length > 5 && (
                    <Button
                      variant="outline"
                      className="mt-6 w-full bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 hover:border-cyan-500 dark:hover:border-cyan-500 hover:bg-cyan-50 dark:hover:bg-cyan-950/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 text-sm font-semibold"
                    >
                      Ver todas las reseñas ({tour.reviewsList.length})
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Right Column - Sticky Sidebar */}
            <div className="sticky top-8 h-fit rounded-2xl border border-gray-200 dark:border-gray-700 p-6 shadow-2xl bg-white dark:bg-gray-800 animate-fadeIn delay-100 transition-all duration-300 hover:shadow-3xl">
              <div className="mb-6">
                <h1 className="mb-4 text-2xl font-extrabold text-gray-900 dark:text-white leading-tight">
                  {tour.name}
                </h1>

                <div className="flex flex-wrap items-center gap-2.5 mb-5">
                  <div className="flex items-center gap-2 bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl px-3 py-2 shadow-sm">
                    <div className="p-1 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg">
                      <Star className="h-4 w-4 text-white fill-white" />
                    </div>
                    <span className="text-base font-bold text-gray-900 dark:text-white">
                      {tour.rating}
                    </span>
                    <span className="text-xs text-gray-600 dark:text-gray-400">
                      ({tour.reviews})
                    </span>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleReserve}
                disabled={isReserving}
                className="h-14 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-lg font-bold text-white shadow-xl hover:shadow-2xl hover:scale-[1.03] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 group relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-700" />
                {isReserving ? (
                  <div className="flex items-center gap-2.5 relative z-10">
                    <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                    <span>Procesando...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 relative z-10">
                    <Calendar className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
                    <span>Reservar Ahora</span>
                  </div>
                )}
              </Button>

              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700 space-y-3">
                <div className="flex items-center gap-2.5 text-xs text-gray-600 dark:text-gray-400">
                  <div className="p-1.5 bg-cyan-100 dark:bg-cyan-900/30 rounded-lg">
                    <Clock className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  </div>
                  <span className="font-medium">Confirmación instantánea</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-gray-600 dark:text-gray-400">
                  <div className="p-1.5 bg-cyan-100 dark:bg-cyan-900/30 rounded-lg">
                    <Star className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  </div>
                  <span className="font-medium">Cancelación flexible</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
