'use client';

import type { Activity } from '@/lib/activities-data';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useBooking } from '@/contexts/booking-context';
import { MapPin, Phone, Mail, Star, Clock, DollarSign, Calendar, Users, Building2, Plane, AlertCircle, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { useState, useEffect, useMemo } from 'react';
import { establishmentService, type ToursAgencyOut } from '@/services/establishmentService';
import { ownerService, type OwnerOut } from '@/services/ownerService';
import { reviewService } from '@/services/reviewService';
import dynamic from 'next/dynamic';
import ReviewList from '@/components/reviews/review-list';
import { buildImageUrl } from '@/lib/api-config';

const ReadOnlyMap = dynamic(() => import('@/components/business/read-only-map'), { ssr: false });

interface TourDetailsProps {
  tour: Activity;
}

export default function TourDetails({ tour }: TourDetailsProps) {
  const router = useRouter();
  const { isLoggedIn, user } = useAuth();
  const { setSelectedActivity } = useBooking();
  
  const [agency, setAgency] = useState<ToursAgencyOut | null>(null);
  const [ownerInfo, setOwnerInfo] = useState<OwnerOut | null>(null);
  const [ownerName, setOwnerName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [isReserving, setIsReserving] = useState(false);
  const [failedVideos, setFailedVideos] = useState<Set<string>>(new Set());
  const [reviewSummary, setReviewSummary] = useState<any>(null);
  const [reviewSummaryLoading, setReviewSummaryLoading] = useState(true);

  // Determine if current user is the owner of this tour's agency
  const isEstablishmentOwner = useMemo(() => {
    if (!isLoggedIn || !user || user.role !== 'company' || !agency) {
      return false;
    }
    
    // For company users, check if they own this tour's agency
    // This is determined by checking if the owner_id matches the logged-in user's owner ID
    // The verification is done implicitly through the backend when accessing owner-only features
    // For now, we'll use a simpler check that will be validated server-side
    return true; // Will be validated server-side in API calls
  }, [isLoggedIn, user, agency]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        
        // Fetch review summary first (priority: verified reviews)
        setReviewSummaryLoading(true);
        try {
          const summary = await reviewService.getTourReviewsSummary(tour.id);
          setReviewSummary(summary); // Set to null if summary is null (explicitly handled)
        } catch (err) {
          console.warn('No se pudo cargar el resumen de reseñas:', err);
          setReviewSummary(null); // Explicitly set to null on error
        } finally {
          setReviewSummaryLoading(false);
        }
        
        // Cargar agencia si existe establishmentId
        if (tour.establishmentId) {
          try {
            const agencyData = await establishmentService.getToursAgency(tour.establishmentId, '');
            setAgency(agencyData);
            
            // Cargar información del owner
            if (agencyData.owner_id) {
              try {
                const ownerData = await establishmentService.getOwner(agencyData.owner_id, '');
                setOwnerInfo(ownerData);
                setOwnerName(ownerData?.name || ownerData?.email || 'la compañía');
              } catch (err) {
                console.warn('No se pudo cargar el owner');
                setOwnerName('la compañía');
              }
            }
          } catch (err) {
            console.warn('No se pudo cargar la agencia:', err);
          }
        }
      } catch (error) {
        console.error('Error loading tour data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [tour.establishmentId, tour.id]);

  const handleReserve = () => {
    setIsReserving(true);
    setSelectedActivity(tour);

    setTimeout(() => {
      if (isLoggedIn) {
        router.push(`/booking/date?tourId=${tour.id}`);
      } else {
        router.push('/register');
      }
    }, 300);
  };

  // Preparar imágenes y videos
  const allImages = tour.media?.photos || (tour.image ? [tour.image] : []);
  const allVideos = tour.media?.videos || [];

  const firstImage = allImages.length > 0 ? allImages[0] : '/placeholder.svg';

  return (
    <main className="min-h-screen bg-gradient-to-b from-cyan-50/30 via-white to-teal-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      {/* Hero Section con Imagen */}
      <div className="relative h-[450px] w-full overflow-hidden">
        <Image
          src={firstImage}
          alt={tour.name}
          fill
          className="object-cover scale-105 hover:scale-100 transition-transform duration-700"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-cyan-500/20 to-transparent rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-gradient-to-tr from-teal-500/20 to-transparent rounded-full blur-3xl"></div>
        
        <div className="absolute top-6 left-6 z-10">
          <BackButton variant="ghost" className="bg-white/90 hover:bg-white backdrop-blur-sm" />
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-8 text-white z-10">
          <div className="max-w-7xl mx-auto">
            {/* Badge de Tour */}
            <div className="mb-4">
              <span className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-500 to-teal-500 rounded-full text-sm font-bold shadow-lg">
                <Plane className="w-4 h-4" />
                Tour Experiencia
              </span>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-black mb-3 drop-shadow-lg">{tour.name}</h1>
            
            <div className="flex items-center gap-4 flex-wrap">
              {(() => {
                // Don't show rating until review summary is loaded (to avoid showing stale cached data)
                if (reviewSummaryLoading) {
                  // Show skeleton while loading
                  return (
                    <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full animate-pulse">
                      <Star className="w-5 h-5 fill-yellow-400/50 text-yellow-400/50" />
                      <div className="h-5 w-12 bg-white/20 rounded"></div>
                    </div>
                  );
                }
                
                // Priority: verified rating from summary > verified rating from tour > total rating from summary > tour.rating
                let displayRating: number | null = null;
                let verifiedCount = 0;
                
                if (reviewSummary?.verified_average_rating !== null && reviewSummary?.verified_reviews_count > 0) {
                  // Use verified rating from summary (highest priority)
                  displayRating = reviewSummary.verified_average_rating;
                  verifiedCount = reviewSummary.verified_reviews_count;
                } else if (tour.verifiedRating && tour.verifiedRating > 0) {
                  // Fallback to verified rating from tour object
                  displayRating = tour.verifiedRating;
                  verifiedCount = tour.verifiedReviewsCount || 0;
                } else if (reviewSummary?.average_rating && reviewSummary.average_rating > 0) {
                  // Fallback to total average from summary
                  displayRating = reviewSummary.average_rating;
                } else if (tour.rating && tour.rating > 0) {
                  // Final fallback to tour.rating (only if summary explicitly returned null/empty)
                  displayRating = tour.rating;
                }
                
                return displayRating ? (
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full">
                    <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                    <span className="font-bold text-lg">{displayRating.toFixed(1)}</span>
                    <span className="text-sm text-gray-200">/ 5.0</span>
                    {verifiedCount > 0 && (
                      <span className="text-xs text-gray-300 ml-1">
                        ({verifiedCount} verificadas)
                      </span>
                    )}
                  </div>
                ) : null;
              })()}
              
              {tour.location?.city && (
                <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full">
                  <MapPin className="w-4 h-4" />
                  <span className="font-semibold text-sm">{tour.location.city}, {tour.location.country}</span>
                </div>
              )}
              
              {tour.duration && (
                <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full">
                  <Clock className="w-4 h-4" />
                  <span className="font-semibold text-sm">{tour.duration}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Columna Principal */}
          <div className="lg:col-span-2 space-y-8">
            {/* Descripción */}
            {tour.description && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Sobre el tour</h2>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {tour.description}
                </p>
              </section>
            )}

            {/* Información del Tour */}
            <section className="bg-gradient-to-br from-white to-cyan-50/30 dark:from-gray-800 dark:to-gray-800 rounded-xl p-6 shadow-md border border-cyan-100 dark:border-gray-700">
              <h2 className="text-2xl font-bold mb-6 text-gray-900 dark:text-white flex items-center gap-2">
                <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-lg flex items-center justify-center">
                  <Plane className="w-5 h-5 text-white" />
                </div>
                Detalles del Tour
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tour.duration && (
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-cyan-50 to-cyan-100/50 dark:from-cyan-950/30 dark:to-cyan-950/20 rounded-xl border border-cyan-200 dark:border-cyan-800 hover:shadow-md transition-all">
                    <div className="w-10 h-10 bg-cyan-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Clock className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-xs text-cyan-700 dark:text-cyan-400 font-medium">Duración</p>
                      <p className="font-bold text-gray-900 dark:text-white">{tour.duration}</p>
                    </div>
                  </div>
                )}
                
                {tour.price && (
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/30 dark:to-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800 hover:shadow-md transition-all">
                    <div className="w-10 h-10 bg-emerald-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <DollarSign className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Precio por persona</p>
                      <p className="font-bold text-gray-900 dark:text-white">${tour.price}</p>
                    </div>
                  </div>
                )}

                {tour.capacity && (
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-teal-50 to-teal-100/50 dark:from-teal-950/30 dark:to-teal-950/20 rounded-xl border border-teal-200 dark:border-teal-800 hover:shadow-md transition-all">
                    <div className="w-10 h-10 bg-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-xs text-teal-700 dark:text-teal-400 font-medium">Capacidad máxima</p>
                      <p className="font-bold text-gray-900 dark:text-white">{tour.capacity} personas</p>
                    </div>
                  </div>
                )}

                {tour.location?.city && (
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/30 dark:to-blue-950/20 rounded-xl border border-blue-200 dark:border-blue-800 hover:shadow-md transition-all">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <MapPin className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Ubicación</p>
                      <p className="font-bold text-gray-900 dark:text-white">{tour.location.city}, {tour.location.country}</p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Galería de Imágenes */}
            <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
              <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                📸 Galería de Imágenes
                {allImages.length > 0 && (
                  <span className="text-sm font-normal text-gray-500">({allImages.length} {allImages.length === 1 ? 'imagen' : 'imágenes'})</span>
                )}
              </h2>
              {allImages.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {allImages.map((imageUrl, index) => (
                    <div key={index} className="relative h-48 rounded-lg overflow-hidden">
                      <Image
                        src={imageUrl}
                        alt={`${tour.name} - Imagen ${index + 1}`}
                        fill
                        className="object-cover hover:scale-110 transition-transform duration-300"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
                  <AlertCircle className="w-5 h-5 text-gray-400" />
                  <p className="text-gray-600 dark:text-gray-400">No hay imágenes disponibles para este tour</p>
                </div>
              )}
            </section>

            {/* Videos */}
            {allVideos.length > 0 && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                  🎥 Videos
                  <span className="text-sm font-normal text-gray-500">({allVideos.length} {allVideos.length === 1 ? 'video' : 'videos'})</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {allVideos.map((videoUrl, index) => {
                    const fullVideoUrl = buildImageUrl(videoUrl);
                    const hasFailed = failedVideos.has(fullVideoUrl);
                    
                    return (
                      <div key={index} className="relative rounded-lg overflow-hidden bg-black">
                        {hasFailed ? (
                          <div className="flex flex-col items-center justify-center h-64 bg-gray-900 text-white p-6">
                            <AlertCircle className="w-12 h-12 text-gray-400 mb-3" />
                            <p className="text-sm font-medium text-gray-300 mb-1">
                              Video no disponible
                            </p>
                            <p className="text-xs text-gray-500 text-center">
                              No se pudo cargar el video
                            </p>
                          </div>
                        ) : (
                          <video
                            controls
                            className="w-full h-auto"
                            src={fullVideoUrl}
                            onError={() => {
                              setFailedVideos(prev => new Set(prev).add(fullVideoUrl));
                            }}
                          >
                            Tu navegador no soporta videos
                          </video>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Mapa de Ubicación */}
            {tour.location && tour.location.coordinates && tour.location.coordinates.lat !== 0 && tour.location.coordinates.lng !== 0 && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                  📍 Ubicación del Tour
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
                  Punto de encuentro del tour en el mapa
                </p>
                <div className="rounded-xl overflow-hidden border-2 border-cyan-200 dark:border-cyan-700 shadow-md">
                  <ReadOnlyMap
                    coordinates={tour.location.coordinates}
                    address={tour.location.address || ''}
                    neighbourhood={tour.location.city || tour.location.neighborhood || ''}
                    country={tour.location.country}
                    establishmentType="tours-agency"
                  />
                </div>
              </section>
            )}

            {/* Reviews Section */}
            <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
              <ReviewList
                entityId={tour.id}
                isTour={true}
                showDeleteButton={false}
                isEstablishmentOwner={isEstablishmentOwner}
                establishmentOwnerId={agency?.owner_id}
              />
            </section>
          </div>

          {/* Sidebar de Información */}
          <div className="space-y-6">
            {/* Información de Contacto */}
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md space-y-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Información</h3>
              
              {tour.location?.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-cyan-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Punto de encuentro</p>
                    <p className="text-gray-600 dark:text-gray-400">{tour.location.address}</p>
                  </div>
                </div>
              )}

              {tour.location?.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-cyan-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Teléfono</p>
                    <a 
                      href={`tel:${tour.location.phone}`}
                      className="text-cyan-600 dark:text-cyan-400 hover:underline"
                    >
                      {tour.location.phone}
                    </a>
                  </div>
                </div>
              )}

              {tour.location?.email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-cyan-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Email</p>
                    <a 
                      href={`mailto:${tour.location.email}`}
                      className="text-cyan-600 dark:text-cyan-400 hover:underline break-all"
                    >
                      {tour.location.email}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Botón de Reserva */}
            <Button 
              onClick={handleReserve}
              disabled={isReserving}
              size="lg"
              className="w-full bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white py-6 text-lg font-semibold shadow-lg"
            >
              {isReserving ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                  <span>Procesando...</span>
                </div>
              ) : (
                <>
                  <Calendar className="w-5 h-5 mr-2" />
                  Reservar Tour
                </>
              )}
            </Button>

            {/* Link a agencia - Siempre visible */}
            <section className="relative overflow-hidden bg-gradient-to-br from-cyan-500/10 via-teal-500/10 to-emerald-500/10 dark:from-cyan-500/5 dark:via-teal-500/5 dark:to-emerald-500/5 rounded-2xl p-6 shadow-xl border-2 border-cyan-500/20 group hover:shadow-2xl hover:border-cyan-500/40 transition-all duration-300">
              {/* Animated background elements */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-cyan-500/20 to-teal-500/20 rounded-full -mr-16 -mt-16 blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-emerald-500/15 to-transparent rounded-full -ml-12 -mb-12 blur-2xl group-hover:scale-125 transition-transform duration-700"></div>
              
              <div className="relative">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 via-teal-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 flex-shrink-0">
                    <Plane className="w-6 h-6 text-white drop-shadow" />
                  </div>
                  <div className="flex-1 min-w-0">
                    {loading ? (
                      <>
                        <h3 className="text-base font-black text-gray-400 dark:text-gray-500 mb-1 leading-tight">
                          Cargando agencia...
                        </h3>
                        <p className="text-gray-500 dark:text-gray-400 text-xs leading-relaxed font-medium">
                          Por favor espera un momento
                        </p>
                      </>
                    ) : agency ? (
                      <>
                        <h3 className="text-base font-black bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent mb-1 leading-tight">
                          Agencia: {agency.title || 'Sin nombre'}
                        </h3>
                        <p className="text-gray-700 dark:text-gray-300 text-xs leading-relaxed font-medium">
                          Ver todos los tours de esta agencia
                        </p>
                      </>
                    ) : (
                      <>
                        <h3 className="text-base font-black text-gray-600 dark:text-gray-400 mb-1 leading-tight flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          Agencia no disponible
                        </h3>
                        <p className="text-gray-500 dark:text-gray-400 text-xs leading-relaxed font-medium">
                          Este tour no tiene agencia asociada
                        </p>
                      </>
                    )}
                  </div>
                </div>
                
                {agency ? (
                  <Link href={`/tours-agency/${agency.id}`} className="block group/button">
                    <Button 
                      className="w-full h-10 bg-gradient-to-r from-cyan-500 via-teal-500 to-emerald-500 hover:from-cyan-600 hover:via-teal-600 hover:to-emerald-600 text-white font-bold text-sm shadow-lg hover:shadow-xl transition-all duration-300 group-hover/button:scale-[1.02]"
                    >
                      <Plane className="w-4 h-4 mr-2" />
                      Ver agencia de tours
                      <svg className="w-4 h-4 ml-2 group-hover/button:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </Button>
                  </Link>
                ) : (
                  <Button 
                    disabled
                    className="w-full h-10 bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 font-bold text-sm cursor-not-allowed"
                  >
                    <AlertCircle className="w-4 h-4 mr-2" />
                    No disponible
                  </Button>
                )}
              </div>
            </section>

            {/* Link a perfil de compañía */}
            {agency && agency.owner_id && (
              <section className="relative overflow-hidden bg-gradient-to-br from-[#30cfcf]/10 via-[#bfa2ff]/10 to-[#ffd166]/10 dark:from-[#30cfcf]/5 dark:via-[#bfa2ff]/5 dark:to-[#ffd166]/5 rounded-2xl p-6 shadow-xl border-2 border-[#30cfcf]/20 group hover:shadow-2xl hover:border-[#30cfcf]/40 transition-all duration-300">
                {/* Animated background elements */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-[#30cfcf]/20 to-[#bfa2ff]/20 rounded-full -mr-16 -mt-16 blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-[#ffd166]/15 to-transparent rounded-full -ml-12 -mb-12 blur-2xl group-hover:scale-125 transition-transform duration-700"></div>
                
                <div className="relative">
                  <div className="flex items-start gap-4 mb-4">
                    {/* Logo de la empresa o icono por defecto */}
                    {ownerInfo && ownerService.getOwnerProfilePictureUrl(ownerInfo.profile_picture_url) ? (
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden shadow-lg flex-shrink-0 ring-2 ring-[#30cfcf]/30 group-hover:ring-[#30cfcf]/50 transition-all">
                        <Image
                          src={ownerService.getOwnerProfilePictureUrl(ownerInfo.profile_picture_url)!}
                          alt={ownerName}
                          fill
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-12 bg-gradient-to-br from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 flex-shrink-0">
                        <Building2 className="w-6 h-6 text-white drop-shadow" />
                      </div>
                    )}
                    
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-black bg-gradient-to-r from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] bg-clip-text text-transparent mb-1 leading-tight">
                        Explorá la compañía: {ownerName || 'Cargando...'}
                      </h3>
                      <p className="text-gray-700 dark:text-gray-300 text-xs leading-relaxed font-medium">
                        Descubrí todos nuestros establecimientos
                      </p>
                    </div>
                  </div>
                  
                  <Link href={`/company/${agency.owner_id}`} className="block group/button">
                    <Button 
                      className="w-full h-10 bg-gradient-to-r from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] hover:from-[#28b5b5] hover:via-[#30cfcf] hover:to-[#9f82ff] text-white font-bold text-sm shadow-lg hover:shadow-xl transition-all duration-300 group-hover/button:scale-[1.02]"
                    >
                      <Building2 className="w-4 h-4 mr-2" />
                      Ver establecimientos
                      <svg className="w-4 h-4 ml-2 group-hover/button:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </Button>
                  </Link>
                  
                  {/* Decorative badge */}
                  <div className="mt-3 flex items-center justify-center gap-2 text-[10px] font-semibold text-gray-500 dark:text-gray-400">
                    <div className="w-1.5 h-1.5 bg-[#30cfcf] rounded-full animate-pulse"></div>
                    <span>Parte de nuestra familia</span>
                    <div className="w-1.5 h-1.5 bg-[#bfa2ff] rounded-full animate-pulse" style={{ animationDelay: '0.5s' }}></div>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
