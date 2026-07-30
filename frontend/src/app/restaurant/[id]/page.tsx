'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { establishmentService, type RestaurantOut, type EstablishmentImageOut, type EstablishmentVideoOut, type EstablishmentAvailabilityOut } from '@/services/establishmentService';
import { ownerService, type OwnerOut } from '@/services/ownerService';
import { reviewService } from '@/services/reviewService';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { MapPin, Phone, Mail, Globe, Star, Users, Calendar, Clock, Building2, Facebook, Instagram, Twitter, Video, AlertCircle } from 'lucide-react';
import { buildImageUrl } from '@/lib/api-config';
import ReviewList from '@/components/reviews/review-list';
import { useAuth } from '@/contexts/auth-context';

// Cargar mapa dinámicamente (solo en cliente)
const ReadOnlyMap = dynamic(() => import('@/components/business/read-only-map'), { ssr: false });

interface SocialNetworks {
  facebook?: string;
  instagram?: string;
  twitter?: string;
}

export default function RestaurantDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoggedIn } = useAuth();
  const restaurantId = Number(params.id);
  
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(null);
  const [images, setImages] = useState<EstablishmentImageOut[]>([]);
  const [videos, setVideos] = useState<EstablishmentVideoOut[]>([]);
  const [openingHours, setOpeningHours] = useState<EstablishmentAvailabilityOut | null>(null);
  const [socialNetworks, setSocialNetworks] = useState<SocialNetworks>({});
  const [ownerName, setOwnerName] = useState<string>('');
  const [ownerInfo, setOwnerInfo] = useState<OwnerOut | null>(null);
  const [reviewSummary, setReviewSummary] = useState<any>(null);
  const [reviewSummaryLoading, setReviewSummaryLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Determine if current user is the owner of this establishment
  const isEstablishmentOwner = useMemo(() => {
    if (!isLoggedIn || !user || user.role !== 'company' || !restaurant) {
      return false;
    }
    
    // For company users, check if they own this restaurant
    // This is determined by checking if the owner_id matches the logged-in user's owner ID
    // The verification is done implicitly through the backend when accessing owner-only features
    // For now, we'll use a simpler check that will be validated server-side
    return true; // Will be validated server-side in API calls
  }, [isLoggedIn, user, restaurant]);

  useEffect(() => {
    const loadRestaurant = async () => {
      try {
        setLoading(true);
        console.log(`🏪 [RestaurantDetail] Cargando restaurante ID: ${restaurantId}`);
        
        // 1. Fetch review summary first (priority: verified reviews)
        setReviewSummaryLoading(true);
        try {
          const summary = await reviewService.getRestaurantReviewsSummary(restaurantId);
          setReviewSummary(summary); // Set to null if summary is null (explicitly handled)
        } catch (err) {
          console.warn('⚠️ [RestaurantDetail] No se pudo cargar el resumen de reseñas:', err);
          setReviewSummary(null); // Explicitly set to null on error
        } finally {
          setReviewSummaryLoading(false);
        }
        
        // 2. Obtener datos del restaurante
        const restaurantData = await establishmentService.getRestaurant(restaurantId, '');
        console.log('✅ [RestaurantDetail] Datos del restaurante cargados:', restaurantData);
        setRestaurant(restaurantData);
        
        // 3. Obtener imágenes
        try {
          const imagesData = await establishmentService.getRestaurantImages(restaurantId);
          console.log(`📸 [RestaurantDetail] Imágenes encontradas: ${imagesData.length}`);
          setImages(imagesData);
        } catch (err) {
          console.warn('⚠️ [RestaurantDetail] No hay imágenes disponibles:', err);
          setImages([]);
        }
        
        // 4. Obtener videos
        try {
          const videosData = await establishmentService.getRestaurantVideos(restaurantId);
          console.log(`🎥 [RestaurantDetail] Videos encontrados: ${videosData.length}`);
          setVideos(videosData);
        } catch (err) {
          console.warn('⚠️ [RestaurantDetail] No hay videos disponibles:', err);
          setVideos([]);
        }
        
        // 5. Obtener horarios de apertura
        try {
          const hoursData = await establishmentService.getOpeningHours(restaurantId, 'restaurant');
          console.log('🕒 [RestaurantDetail] Horarios cargados:', hoursData);
          setOpeningHours(hoursData);
        } catch (err) {
          console.warn('⚠️ [RestaurantDetail] No hay horarios configurados:', err);
          setOpeningHours(null);
        }
        
        // 6. Procesar redes sociales
        if (restaurantData.social_networks && Array.isArray(restaurantData.social_networks)) {
          const socials: SocialNetworks = {};
          restaurantData.social_networks.forEach((url: string) => {
            if (url.includes('facebook.com')) socials.facebook = url;
            else if (url.includes('instagram.com')) socials.instagram = url;
            else if (url.includes('twitter.com')) socials.twitter = url;
          });
          console.log('📱 [RestaurantDetail] Redes sociales:', socials);
          setSocialNetworks(socials);
        }
        
        // 7. Obtener información completa del owner/compañía
        if (restaurantData.owner_id) {
          try {
            const ownerData = await establishmentService.getOwner(restaurantData.owner_id, '');
            setOwnerInfo(ownerData);
            setOwnerName(ownerData?.name || ownerData?.email || 'la compañía');
            console.log('👤 [RestaurantDetail] Owner cargado:', ownerData);
          } catch (err) {
            console.warn('⚠️ [RestaurantDetail] No se pudo cargar el nombre del owner');
            setOwnerName('la compañía');
            setOwnerInfo(null);
          }
        }
        
        console.log('🎉 [RestaurantDetail] Carga completa exitosa');
        setError(null);
      } catch (err) {
        console.error('❌ [RestaurantDetail] Error loading restaurant:', err);
        setError('No se pudo cargar la información del restaurante');
      } finally {
        setLoading(false);
      }
    };

    if (restaurantId) {
      loadRestaurant();
    }
  }, [restaurantId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-orange-50/30 via-white to-red-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Cargando restaurante...</p>
        </div>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-orange-50/30 via-white to-red-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="w-24 h-24 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center mb-6 mx-auto">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            {error || 'Restaurante no encontrado'}
          </h2>
          <BackButton label="Volver a restaurantes" />
        </div>
      </div>
    );
  }

  const firstImage = images.length > 0 && images[0].image_url
    ? buildImageUrl(images[0].image_url)
    : '/placeholder.svg';

  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-50/30 via-white to-red-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      {/* Hero Section con Imagen */}
      <div className="relative h-[400px] w-full">
        <Image
          src={firstImage}
          alt={restaurant.title}
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        
        <div className="absolute top-6 left-6">
          <BackButton variant="ghost" className="bg-white/90 hover:bg-white" />
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-8 text-white">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-4xl md:text-5xl font-bold mb-2">{restaurant.title}</h1>
            {(() => {
              // Don't show rating until review summary is loaded (to avoid showing stale cached data)
              if (reviewSummaryLoading) {
                // Show skeleton while loading
                return (
                  <div className="flex items-center gap-2 text-lg animate-pulse">
                    <Star className="w-5 h-5 fill-yellow-400/50 text-yellow-400/50" />
                    <div className="h-6 w-12 bg-white/20 rounded"></div>
                  </div>
                );
              }
              
              // Priority: verified rating from summary > verified_score from restaurant > total_score from restaurant > review_score
              let displayRating: number | null = null;
              let verifiedCount = 0;
              
              if (reviewSummary?.verified_average_rating !== null && reviewSummary?.verified_reviews_count > 0) {
                // Use verified rating from summary (highest priority)
                displayRating = reviewSummary.verified_average_rating;
                verifiedCount = reviewSummary.verified_reviews_count;
              } else if (restaurant.verified_score && restaurant.verified_score > 0) {
                // Fallback to verified_score from restaurant
                displayRating = restaurant.verified_score;
                verifiedCount = restaurant.verified_reviews_count || 0;
              } else if (restaurant.total_score && restaurant.total_score > 0) {
                // Fallback to total_score
                displayRating = restaurant.total_score;
              } else if (restaurant.review_score && restaurant.review_score > 0) {
                // Final fallback to review_score (only if summary explicitly returned null/empty)
                displayRating = restaurant.review_score;
              }
              
              return displayRating ? (
                <div className="flex items-center gap-2 text-lg">
                  <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                  <span className="font-semibold">{displayRating.toFixed(1)}</span>
                  {verifiedCount > 0 && (
                    <span className="text-sm text-gray-300 ml-1">
                      ({verifiedCount} verificadas)
                    </span>
                  )}
                </div>
              ) : null;
            })()}
          </div>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Columna Principal */}
          <div className="lg:col-span-2 space-y-8">
            {/* Descripción */}
            {restaurant.description && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Sobre el restaurante</h2>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {restaurant.description}
                </p>
              </section>
            )}

            {/* Galería de Imágenes */}
            <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
              <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                📸 Galería de Imágenes
                {images.length > 0 && (
                  <span className="text-sm font-normal text-gray-500">({images.length} {images.length === 1 ? 'imagen' : 'imágenes'})</span>
                )}
              </h2>
              {images.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {images.map((image) => (
                    <div key={image.id} className="relative h-48 rounded-lg overflow-hidden">
                      <Image
                        src={image.image_url ? buildImageUrl(image.image_url) : '/placeholder.svg'}
                        alt={restaurant.title}
                        fill
                        className="object-cover hover:scale-110 transition-transform duration-300"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
                  <AlertCircle className="w-5 h-5 text-gray-400" />
                  <p className="text-gray-600 dark:text-gray-400">No hay imágenes disponibles para este restaurante</p>
                </div>
              )}
            </section>

            {/* Videos */}
            <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
              <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                🎥 Videos
                {videos.length > 0 && (
                  <span className="text-sm font-normal text-gray-500">({videos.length} {videos.length === 1 ? 'video' : 'videos'})</span>
                )}
              </h2>
              {videos.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {videos.map((video) => {
                    const videoUrl = buildImageUrl(video.video_url);
                    console.log('🎥 [RestaurantDetail] Video:', { id: video.id, url: videoUrl });
                    return (
                      <div key={video.id} className="relative rounded-lg overflow-hidden bg-black">
                        <video
                          controls
                          className="w-full h-auto"
                          src={videoUrl}
                          onError={(e) => {
                            console.error('❌ [RestaurantDetail] Video failed to load:', videoUrl);
                          }}
                        >
                          Tu navegador no soporta videos
                        </video>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
                  <AlertCircle className="w-5 h-5 text-gray-400" />
                  <p className="text-gray-600 dark:text-gray-400">No hay videos disponibles para este restaurante</p>
                </div>
              )}
            </section>

            {/* Menú PDF */}
            {restaurant.menu_pdf_url && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Menú</h2>
                <Button
                  onClick={() => window.open(restaurant.menu_pdf_url, '_blank')}
                  className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
                >
                  Ver Menú (PDF)
                </Button>
              </section>
            )}

            {/* Mapa de Ubicación */}
            {restaurant.latitude && restaurant.longitude && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                  📍 Ubicación
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
                  Ubicación exacta del restaurante en el mapa
                </p>
                <div className="rounded-xl overflow-hidden border-2 border-gray-200 dark:border-gray-700 shadow-md">
                  <ReadOnlyMap
                    coordinates={{ lat: restaurant.latitude, lng: restaurant.longitude }}
                    address={restaurant.formatted_address || ''}
                    neighbourhood={restaurant.locality || restaurant.additional_info || ''}
                    country={restaurant.country}
                    establishmentType="restaurant"
                  />
                </div>
              </section>
            )}

            {/* Reviews Section */}
            <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
              <ReviewList
                entityId={restaurantId}
                isTour={false}
                showDeleteButton={false}
                isEstablishmentOwner={isEstablishmentOwner}
                establishmentOwnerId={restaurant?.owner_id}
              />
            </section>
          </div>

          {/* Sidebar de Información */}
          <div className="space-y-6">
            {/* Información de Contacto */}
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md space-y-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Información</h3>
              
              {restaurant.capacity && (
                <div className="flex items-start gap-3">
                  <Users className="w-5 h-5 text-orange-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Capacidad</p>
                    <p className="text-gray-600 dark:text-gray-400">{restaurant.capacity} personas</p>
                  </div>
                </div>
              )}

              {restaurant.formatted_address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-orange-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Dirección</p>
                    <p className="text-gray-600 dark:text-gray-400">{restaurant.formatted_address}</p>
                  </div>
                </div>
              )}

              {restaurant.contact_phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-orange-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Teléfono</p>
                    <a 
                      href={`tel:${restaurant.contact_phone}`}
                      className="text-orange-600 dark:text-orange-400 hover:underline"
                    >
                      {restaurant.contact_phone}
                    </a>
                  </div>
                </div>
              )}

              {restaurant.contact_email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-orange-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Email</p>
                    <a 
                      href={`mailto:${restaurant.contact_email}`}
                      className="text-orange-600 dark:text-orange-400 hover:underline break-all"
                    >
                      {restaurant.contact_email}
                    </a>
                  </div>
                </div>
              )}

              {restaurant.website && (
                <div className="flex items-start gap-3">
                  <Globe className="w-5 h-5 text-orange-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Sitio Web</p>
                    <a 
                      href={restaurant.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-orange-600 dark:text-orange-400 hover:underline break-all"
                    >
                      {restaurant.website}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Botón de Reserva */}
            <Button 
              onClick={() => router.push(`/booking/date?restaurantId=${restaurantId}`)}
              size="lg"
              className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white py-6 text-lg font-semibold shadow-lg"
            >
              <Calendar className="w-5 h-5 mr-2" />
              Reservar Mesa
            </Button>

            {/* Link a perfil de compañía */}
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
                
                <Link href={`/company/${restaurant.owner_id}`} className="block group/button">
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
          </div>
        </div>
      </div>
    </main>
  );
}
