'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { establishmentService, type RestaurantOut, type ToursAgencyOut } from '@/services/establishmentService';
import { ownerService } from '@/services/ownerService';
import { tourService, type TourOut } from '@/services/tourService';
import { tourMediaService } from '@/services/tourMediaService';
import { BackButton } from '@/components/shared';
import { MapPin, Phone, Mail, Globe, Star, UtensilsCrossed, Plane, Building2, Award, TrendingUp, Users, ExternalLink, CheckCircle2, Clock, Calendar } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import CompanyMapView from '@/components/company/company-map-view';
import type { CompanyEstablishment } from '@/types/company';

interface TourWithImages extends TourOut {
  imageUrl?: string;
}

export default function CompanyPublicProfilePage() {
  const params = useParams();
  const ownerId = Number(params.ownerId);
  
  const [restaurants, setRestaurants] = useState<RestaurantOut[]>([]);
  const [toursAgencies, setToursAgencies] = useState<ToursAgencyOut[]>([]);
  const [tours, setTours] = useState<TourWithImages[]>([]);
  const [ownerInfo, setOwnerInfo] = useState<any>(null);
  const [ownerLocation, setOwnerLocation] = useState<{ latitude: number; longitude: number; name: string } | null>(null);
  const [mapEstablishments, setMapEstablishments] = useState<CompanyEstablishment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadOwnerEstablishments = async () => {
      try {
        setLoading(true);
        
        // Cargar información del owner, restaurantes y agencias en paralelo
        const [ownerData, restaurantsData, agenciesData] = await Promise.all([
          establishmentService.getOwner(ownerId, '').catch(() => null),
          establishmentService.getOwnerRestaurants(ownerId),
          establishmentService.getOwnerToursAgencies(ownerId),
        ]);
        
        setOwnerInfo(ownerData);
        
        // Cargar imágenes para restaurantes y agencias en paralelo
        const [restaurantsWithImages, agenciesWithImages] = await Promise.all([
          Promise.all(
            restaurantsData.map(async (restaurant) => {
              try {
                const images = await establishmentService.getRestaurantImages(restaurant.id);
                return {
                  ...restaurant,
                  images,
                  imageUrl: images.length > 0 
                    ? establishmentService.getRestaurantImageUrl(restaurant.id, images[0].id)
                    : null
                };
              } catch (error) {
                return { ...restaurant, images: [], imageUrl: null };
              }
            })
          ),
          Promise.all(
            agenciesData.map(async (agency) => {
              try {
                const images = await establishmentService.getToursAgencyImages(agency.id);
                return {
                  ...agency,
                  images,
                  imageUrl: images.length > 0 
                    ? establishmentService.getToursAgencyImageUrl(agency.id, images[0].id)
                    : null
                };
              } catch (error) {
                return { ...agency, images: [], imageUrl: null };
              }
            })
          )
        ]);
        
        setRestaurants(restaurantsWithImages as any);
        setToursAgencies(agenciesWithImages as any);
        
        // Cargar tours de todas las agencias
        const allTours: TourWithImages[] = [];
        for (const agency of agenciesWithImages) {
          try {
            const agencyTours = await tourService.getAgencyTours(agency.id);
            
            // Cargar imágenes para cada tour
            const toursWithImages = await Promise.all(
              agencyTours.map(async (tour: TourOut) => {
                try {
                  const images = await tourMediaService.getImages(tour.id);
                  return {
                    ...tour,
                    imageUrl: images.length > 0 
                      ? tourMediaService.getImageFileUrl(tour.id, images[0].id)
                      : undefined
                  };
                } catch (error) {
                  console.error(`Error loading images for tour ${tour.id}:`, error);
                  return tour;
                }
              })
            );
            
            allTours.push(...toursWithImages);
          } catch (error) {
            console.error(`Error loading tours for agency ${agency.id}:`, error);
          }
        }
        
        setTours(allTours);
        
        // Convertir establecimientos y tours al formato del mapa
        const establishments: CompanyEstablishment[] = [
          ...restaurantsWithImages.map((r: any) => ({
            id: r.id,
            uniqueKey: `restaurant-${r.id}`,
            name: r.title,
            type: 'restaurant' as const,
            image: r.imageUrl || '/placeholder.svg',
            description: r.description || 'Sin descripción',
            address: r.formatted_address || 'Dirección no especificada',
            city: r.locality || 'Ciudad no especificada',
            country: r.country || 'País no especificado',
            rating: r.review_score || 0,
            reviews: 0,
            coordinates: {
              lat: r.latitude || 0,
              lng: r.longitude || 0
            },
            companyId: ownerId,
          })),
          ...agenciesWithImages.map((a: any) => ({
            id: a.id,
            uniqueKey: `tours_agency-${a.id}`,
            name: a.title,
            type: 'tours_agency' as const,
            image: a.imageUrl || '/placeholder.svg',
            description: a.description || 'Sin descripción',
            address: a.formatted_address || 'Dirección no especificada',
            city: a.locality || 'Ciudad no especificada',
            country: a.country || 'País no especificado',
            rating: a.review_score || 0,
            reviews: 0,
            coordinates: {
              lat: a.latitude || 0,
              lng: a.longitude || 0
            },
            companyId: ownerId,
          })),
          ...allTours.map((tour) => ({
            id: tour.id,
            uniqueKey: `tour-${tour.id}`,
            name: tour.title,
            type: 'tour' as const,
            image: tour.imageUrl || '/placeholder.svg',
            description: tour.description || 'Sin descripción',
            address: tour.formatted_address || 'Dirección no especificada',
            city: tour.locality || 'Ciudad no especificada',
            country: tour.country || 'País no especificado',
            rating: tour.score || 0,
            reviews: 0,
            coordinates: {
              lat: tour.latitude || 0,
              lng: tour.longitude || 0
            },
            companyId: ownerId,
          }))
        ];
        
        setMapEstablishments(establishments);
        
        // Cargar ubicación del owner
        try {
          const location = await establishmentService.getOwner(ownerId, '');
          if (location && location.latitude && location.longitude) {
            setOwnerLocation({
              latitude: location.latitude,
              longitude: location.longitude,
              name: location.name || 'Sede de la empresa'
            });
          }
        } catch (err) {
          console.warn('No se pudo cargar la ubicación del owner');
        }
        
        setError(null);
      } catch (err) {
        setError('No se pudo cargar la información de la compañía');
      } finally {
        setLoading(false);
      }
    };

    if (ownerId) {
      loadOwnerEstablishments();
    }
  }, [ownerId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50/30 via-white to-purple-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Cargando información de la compañía...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50/30 via-white to-purple-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center mb-6 mx-auto">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{error}</h2>
          <BackButton label="Volver" />
        </div>
      </div>
    );
  }

  const totalEstablishments = restaurants.length + toursAgencies.length + tours.length;
  
  // Obtener el nombre de la compañía del owner
  const companyName = ownerInfo?.name || ownerInfo?.email?.split('@')[0] || 'Compañía';

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#30cfcf]/5 via-white to-[#bfa2ff]/5 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-br from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] dark:from-[#28b5b5] dark:via-[#1a8a8a] dark:to-[#9f82ff] py-24 lg:py-32 overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-white/10 to-transparent rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-[#ffd166]/20 to-transparent rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        </div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <BackButton variant="ghost" className="bg-white/20 hover:bg-white/30 text-white backdrop-blur-sm border border-white/30" />
          </div>

          <div className="flex flex-col lg:flex-row items-start gap-10">
            {/* Logo de la Compañía */}
            {ownerService.getOwnerProfilePictureUrl(ownerInfo?.profile_picture_url) ? (
              <div className="relative w-32 h-32 lg:w-40 lg:h-40 rounded-3xl overflow-hidden shadow-2xl ring-4 ring-white/30 backdrop-blur-sm flex-shrink-0">
                <Image
                  src={ownerService.getOwnerProfilePictureUrl(ownerInfo.profile_picture_url)!}
                  alt={companyName}
                  fill
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-32 h-32 lg:w-40 lg:h-40 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm rounded-3xl flex items-center justify-center shadow-2xl ring-4 ring-white/30 flex-shrink-0">
                <Building2 className="w-16 h-16 lg:w-20 lg:h-20 text-[#30cfcf]" />
              </div>
            )}
            
            <div className="flex-1 text-white">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/20 backdrop-blur-md rounded-full text-sm font-semibold mb-5 border border-white/30">
                <Building2 className="w-4 h-4" />
                Perfil Empresarial
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-black mb-4 drop-shadow-lg leading-tight">
                {companyName}
              </h1>
              <p className="text-xl sm:text-2xl text-white/90 mb-8 font-light leading-relaxed max-w-3xl">
                {ownerInfo?.description || 'Empresa líder en turismo y gastronomía, ofreciendo experiencias únicas y memorables.'}
              </p>
              
              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {restaurants.length > 0 && (
                  <div className="flex items-center gap-3 bg-white/20 backdrop-blur-md px-4 py-4 rounded-2xl border border-white/30 shadow-lg hover:bg-white/25 transition-all">
                    <div className="w-12 h-12 bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                      <UtensilsCrossed className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="text-3xl font-bold">{restaurants.length}</div>
                      <div className="text-sm text-white/80 font-medium">{restaurants.length === 1 ? 'Restaurante' : 'Restaurantes'}</div>
                    </div>
                  </div>
                )}
                {toursAgencies.length > 0 && (
                  <div className="flex items-center gap-3 bg-white/20 backdrop-blur-md px-4 py-4 rounded-2xl border border-white/30 shadow-lg hover:bg-white/25 transition-all">
                    <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                      <Plane className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="text-3xl font-bold">{toursAgencies.length}</div>
                      <div className="text-sm text-white/80 font-medium">{toursAgencies.length === 1 ? 'Agencia' : 'Agencias'}</div>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3 bg-white/20 backdrop-blur-md px-4 py-4 rounded-2xl border border-white/30 shadow-lg hover:bg-white/25 transition-all">
                  <div className="w-12 h-12 bg-gradient-to-br from-white to-white/80 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                    <Award className="w-6 h-6 text-[#30cfcf]" />
                  </div>
                  <div>
                    <div className="text-3xl font-bold">{totalEstablishments}</div>
                    <div className="text-sm text-white/80 font-medium">Total</div>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-3">
                {ownerInfo?.contact_email && (
                  <a
                    href={`mailto:${ownerInfo.contact_email}`}
                    className="inline-flex items-center gap-2 px-5 py-3 bg-white text-[#30cfcf] rounded-xl font-semibold shadow-lg hover:shadow-xl hover:scale-105 transition-all"
                  >
                    <Mail className="w-4 h-4" />
                    Contactar
                  </a>
                )}
                {ownerInfo?.website && (
                  <a
                    href={ownerInfo.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-white/20 backdrop-blur-md text-white rounded-xl font-semibold shadow-lg hover:bg-white/30 hover:shadow-xl hover:scale-105 transition-all border border-white/30"
                  >
                    <Globe className="w-4 h-4" />
                    Sitio Web
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        {/* Sección de Información Destacada */}
        {ownerInfo && (
          <section className="mb-16">
            <Card className="overflow-hidden border-2 border-[#30cfcf]/20 shadow-xl">
              {/* Header con gradiente */}
              <div className="bg-gradient-to-r from-[#30cfcf]/10 via-[#bfa2ff]/10 to-[#ffd166]/10 dark:from-[#30cfcf]/5 dark:via-[#bfa2ff]/5 dark:to-[#ffd166]/5 p-8 lg:p-10 border-b-2 border-[#30cfcf]/20">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 bg-gradient-to-br from-[#30cfcf] to-[#28b5b5] rounded-2xl flex items-center justify-center shadow-lg">
                    <Building2 className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-3xl lg:text-4xl font-black bg-gradient-to-r from-[#30cfcf] to-[#28b5b5] bg-clip-text text-transparent">
                      Sobre Nosotros
                    </h2>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">Conoce más sobre {companyName}</p>
                  </div>
                </div>
                
                {ownerInfo.description && (
                  <p className="text-gray-700 dark:text-gray-300 text-lg leading-relaxed max-w-4xl">
                    {ownerInfo.description}
                  </p>
                )}
              </div>

              {/* Información de Contacto */}
              <div className="p-8 lg:p-10">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                  <Phone className="w-5 h-5 text-[#30cfcf]" />
                  Información de Contacto
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {ownerInfo.contact_email && (
                    <a 
                      href={`mailto:${ownerInfo.contact_email}`}
                      className="group flex items-center gap-4 p-5 rounded-2xl bg-gradient-to-br from-[#30cfcf]/10 to-[#28b5b5]/10 dark:from-[#30cfcf]/5 dark:to-[#28b5b5]/5 border-2 border-[#30cfcf]/20 hover:border-[#30cfcf] hover:shadow-lg transition-all duration-300"
                    >
                      <div className="w-14 h-14 bg-gradient-to-br from-[#30cfcf] to-[#28b5b5] rounded-xl flex items-center justify-center shadow-md flex-shrink-0 group-hover:scale-110 transition-transform">
                        <Mail className="w-7 h-7 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#30cfcf] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Email de Contacto
                        </p>
                        <p className="text-gray-900 dark:text-white font-semibold truncate group-hover:text-[#30cfcf] transition-colors">
                          {ownerInfo.contact_email}
                        </p>
                      </div>
                    </a>
                  )}

                  {ownerInfo.contact_phone && (
                    <a 
                      href={`tel:${ownerInfo.contact_phone}`}
                      className="group flex items-center gap-4 p-5 rounded-2xl bg-gradient-to-br from-[#ffd166]/10 to-[#ffb833]/10 dark:from-[#ffd166]/5 dark:to-[#ffb833]/5 border-2 border-[#ffd166]/20 hover:border-[#ffd166] hover:shadow-lg transition-all duration-300"
                    >
                      <div className="w-14 h-14 bg-gradient-to-br from-[#ffd166] to-[#ffb833] rounded-xl flex items-center justify-center shadow-md flex-shrink-0 group-hover:scale-110 transition-transform">
                        <Phone className="w-7 h-7 text-gray-900" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#ffd166] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Teléfono
                        </p>
                        <p className="text-gray-900 dark:text-white font-semibold truncate group-hover:text-[#ffd166] transition-colors">
                          {ownerInfo.contact_phone}
                        </p>
                      </div>
                    </a>
                  )}

                  {ownerInfo.formatted_address && (
                    <div className="flex items-center gap-4 p-5 rounded-2xl bg-gradient-to-br from-[#bfa2ff]/10 to-[#9f82ff]/10 dark:from-[#bfa2ff]/5 dark:to-[#9f82ff]/5 border-2 border-[#bfa2ff]/20">
                      <div className="w-14 h-14 bg-gradient-to-br from-[#bfa2ff] to-[#9f82ff] rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                        <MapPin className="w-7 h-7 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#bfa2ff] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Dirección
                        </p>
                        <p className="text-gray-900 dark:text-white font-semibold line-clamp-2">
                          {ownerInfo.formatted_address}
                        </p>
                        {(ownerInfo.locality || ownerInfo.country) && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {ownerInfo.locality && ownerInfo.locality}{ownerInfo.locality && ownerInfo.country && ', '}{ownerInfo.country && ownerInfo.country}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {ownerInfo.website && (
                    <a 
                      href={ownerInfo.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-4 p-5 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-700 border-2 border-gray-200 dark:border-gray-600 hover:border-[#30cfcf] hover:shadow-lg transition-all duration-300"
                    >
                      <div className="w-14 h-14 bg-gradient-to-br from-gray-700 to-gray-900 dark:from-gray-600 dark:to-gray-800 rounded-xl flex items-center justify-center shadow-md flex-shrink-0 group-hover:scale-110 transition-transform">
                        <Globe className="w-7 h-7 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" />
                          Sitio Web
                        </p>
                        <p className="text-gray-900 dark:text-white font-semibold truncate group-hover:text-[#30cfcf] transition-colors">
                          {ownerInfo.website.replace(/^https?:\/\//, '')}
                        </p>
                      </div>
                    </a>
                  )}
                </div>
              </div>
            </Card>
          </section>
        )}

        {/* Mapa de Ubicaciones */}
        {(mapEstablishments.length > 0 || ownerLocation) && (
          <section className="mb-16">
            <div className="mb-8">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 bg-gradient-to-br from-[#30cfcf] to-[#bfa2ff] rounded-2xl flex items-center justify-center shadow-lg">
                  <MapPin className="w-7 h-7 text-white" />
                </div>
                <div className="flex-1">
                  <h2 className="text-3xl lg:text-4xl font-black bg-gradient-to-r from-[#30cfcf] to-[#bfa2ff] bg-clip-text text-transparent">
                    Nuestras Ubicaciones
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                    {ownerLocation && 'Sede central'}{ownerLocation && mapEstablishments.length > 0 && ' y '}{mapEstablishments.length > 0 && `${mapEstablishments.length} ${mapEstablishments.length === 1 ? 'establecimiento' : 'establecimientos'}`}
                  </p>
                </div>
              </div>
              
              {/* Legend */}
              <div className="flex flex-wrap gap-3 mb-6">
                {ownerLocation && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#30cfcf]/10 border border-[#30cfcf]/30 rounded-full">
                    <div className="w-3 h-3 bg-[#30cfcf] rounded-full"></div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Sede Principal</span>
                  </div>
                )}
                {restaurants.length > 0 && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/10 border border-orange-500/30 rounded-full">
                    <UtensilsCrossed className="w-4 h-4 text-orange-600 dark:text-orange-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Restaurantes</span>
                  </div>
                )}
                {toursAgencies.length > 0 && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-full">
                    <Plane className="w-4 h-4 text-green-600 dark:text-green-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Agencias</span>
                  </div>
                )}
                {tours.length > 0 && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-400/10 border border-green-400/30 rounded-full">
                    <Plane className="w-4 h-4 text-green-500 dark:text-green-400" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Tours</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="rounded-2xl overflow-hidden shadow-2xl border-2 border-[#30cfcf]/20">
              <CompanyMapView 
                establishments={mapEstablishments} 
                ownerLocation={ownerLocation}
              />
            </div>
          </section>
        )}

        {/* Restaurantes */}
        {restaurants.length > 0 && (
          <section className="mb-16">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg">
                <UtensilsCrossed className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl lg:text-4xl font-black bg-gradient-to-r from-orange-500 via-red-500 to-orange-600 bg-clip-text text-transparent">
                  Nuestros Restaurantes
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                  Descubre {restaurants.length} {restaurants.length === 1 ? 'experiencia gastronómica única' : 'experiencias gastronómicas únicas'}
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {restaurants.map((restaurant: any) => (
                <Link
                  key={restaurant.id}
                  href={`/restaurant/${restaurant.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden border-2 border-transparent hover:border-orange-500/50 transition-all duration-300 hover:shadow-2xl hover:-translate-y-2">
                    <div className="relative h-64 bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20 overflow-hidden">
                      {restaurant.imageUrl ? (
                        <Image
                          src={restaurant.imageUrl}
                          alt={restaurant.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <UtensilsCrossed className="w-20 h-20 text-orange-300 dark:text-orange-700" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent group-hover:from-black/80 transition-all duration-300" />
                      
                      {restaurant.review_score && (
                        <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 group-hover:scale-110 transition-transform">
                          <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                          <span className="font-black text-gray-900 dark:text-white text-lg">{restaurant.review_score.toFixed(1)}</span>
                        </div>
                      )}
                      
                      <Badge className="absolute top-4 left-4 bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 text-white border-0 shadow-lg px-3 py-1.5 text-xs font-bold hover:scale-105 transition-transform">
                        <UtensilsCrossed className="w-3.5 h-3.5 mr-1.5" />
                        Restaurante
                      </Badge>
                      
                      <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                        <h3 className="text-2xl font-black text-white mb-2 drop-shadow-lg line-clamp-1">
                          {restaurant.title}
                        </h3>
                        {restaurant.description && (
                          <p className="text-white/90 text-sm line-clamp-2 leading-relaxed opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            {restaurant.description}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="p-5 bg-white dark:bg-gray-800">
                      <div className="space-y-3 text-sm">
                        {restaurant.locality && (
                          <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
                            <div className="w-9 h-9 bg-orange-50 dark:bg-orange-950/30 rounded-xl flex items-center justify-center flex-shrink-0">
                              <MapPin className="w-4.5 h-4.5 text-orange-600 dark:text-orange-500" />
                            </div>
                            <span className="truncate font-semibold">{restaurant.locality}, {restaurant.country}</span>
                          </div>
                        )}
                        {restaurant.contact_phone && (
                          <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
                            <div className="w-9 h-9 bg-orange-50 dark:bg-orange-950/30 rounded-xl flex items-center justify-center flex-shrink-0">
                              <Phone className="w-4.5 h-4.5 text-orange-600 dark:text-orange-500" />
                            </div>
                            <span className="font-semibold">{restaurant.contact_phone}</span>
                          </div>
                        )}
                      </div>
                      
                      <div className="mt-4 pt-4 border-t-2 border-orange-100 dark:border-orange-950/30">
                        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            Ver disponibilidad
                          </span>
                          <ExternalLink className="w-4 h-4 text-orange-600 dark:text-orange-500 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Agencias de Tours */}
        {toursAgencies.length > 0 && (
          <section className="mb-16">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                <Plane className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl lg:text-4xl font-black bg-gradient-to-r from-green-500 via-emerald-500 to-green-600 bg-clip-text text-transparent">
                  Nuestras Agencias de Tours
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                  Explora {toursAgencies.length} {toursAgencies.length === 1 ? 'aventura inolvidable' : 'aventuras inolvidables'}
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {toursAgencies.map((agency: any) => (
                <Link
                  key={agency.id}
                  href={`/tours-agency/${agency.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden border-2 border-transparent hover:border-green-500/50 transition-all duration-300 hover:shadow-2xl hover:-translate-y-2">
                    <div className="relative h-64 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 overflow-hidden">
                      {agency.imageUrl ? (
                        <Image
                          src={agency.imageUrl}
                          alt={agency.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Plane className="w-20 h-20 text-green-300 dark:text-green-700" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent group-hover:from-black/80 transition-all duration-300" />
                      
                      {agency.review_score && (
                        <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 group-hover:scale-110 transition-transform">
                          <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                          <span className="font-black text-gray-900 dark:text-white text-lg">{agency.review_score.toFixed(1)}</span>
                        </div>
                      )}
                      
                      <Badge className="absolute top-4 left-4 bg-gradient-to-r from-green-500 to-emerald-500 text-white border-0 shadow-lg px-3 py-1.5 text-xs font-bold hover:scale-105 transition-transform">
                        <Plane className="w-3.5 h-3.5 mr-1.5" />
                        Agencia de Tours
                      </Badge>
                      
                      <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                        <h3 className="text-2xl font-black text-white mb-2 drop-shadow-lg line-clamp-1">
                          {agency.title}
                        </h3>
                        {agency.description && (
                          <p className="text-white/90 text-sm line-clamp-2 leading-relaxed opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            {agency.description}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="p-5 bg-white dark:bg-gray-800">
                      <div className="space-y-3 text-sm">
                        {agency.locality && (
                          <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
                            <div className="w-9 h-9 bg-green-50 dark:bg-green-950/30 rounded-xl flex items-center justify-center flex-shrink-0">
                              <MapPin className="w-4.5 h-4.5 text-green-600 dark:text-green-500" />
                            </div>
                            <span className="truncate font-semibold">{agency.locality}, {agency.country}</span>
                          </div>
                        )}
                        {agency.contact_phone && (
                          <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
                            <div className="w-9 h-9 bg-green-50 dark:bg-green-950/30 rounded-xl flex items-center justify-center flex-shrink-0">
                              <Phone className="w-4.5 h-4.5 text-green-600 dark:text-green-500" />
                            </div>
                            <span className="font-semibold">{agency.contact_phone}</span>
                          </div>
                        )}
                      </div>
                      
                      <div className="mt-4 pt-4 border-t-2 border-green-100 dark:border-green-950/30">
                        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Calendar className="w-3.5 h-3.5" />
                            Ver tours disponibles
                          </span>
                          <ExternalLink className="w-4 h-4 text-green-600 dark:text-green-500 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Tours */}
        {tours.length > 0 && (
          <section className="mb-16">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 bg-gradient-to-br from-green-400 to-emerald-400 rounded-2xl flex items-center justify-center shadow-lg">
                <Plane className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl lg:text-4xl font-black bg-gradient-to-r from-green-400 via-emerald-400 to-green-500 bg-clip-text text-transparent">
                  Nuestros Tours
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                  Descubre {tours.length} {tours.length === 1 ? 'experiencia única' : 'experiencias únicas'}
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {tours.map((tour) => (
                <Link
                  key={tour.id}
                  href={`/tour/${tour.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden border-2 border-transparent hover:border-green-400/50 transition-all duration-300 hover:shadow-2xl hover:-translate-y-2">
                    <div className="relative h-64 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 overflow-hidden">
                      {tour.imageUrl ? (
                        <Image
                          src={tour.imageUrl}
                          alt={tour.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Plane className="w-20 h-20 text-green-300 dark:text-green-700" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent group-hover:from-black/80 transition-all duration-300" />
                      
                      {tour.score && (
                        <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 group-hover:scale-110 transition-transform">
                          <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                          <span className="font-black text-gray-900 dark:text-white text-lg">{tour.score.toFixed(1)}</span>
                        </div>
                      )}
                      
                      <Badge className="absolute top-4 left-4 bg-gradient-to-r from-green-400 to-emerald-400 text-white border-0 shadow-lg px-3 py-1.5 text-xs font-bold hover:scale-105 transition-transform">
                        <Plane className="w-3.5 h-3.5 mr-1.5" />
                        Tour
                      </Badge>
                      
                      <div className="absolute bottom-0 left-0 right-0 p-5 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                        <h3 className="text-2xl font-black text-white mb-2 drop-shadow-lg line-clamp-1">
                          {tour.title}
                        </h3>
                        {tour.description && (
                          <p className="text-white/90 text-sm line-clamp-2 leading-relaxed opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            {tour.description}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="p-5 bg-white dark:bg-gray-800">
                      <div className="space-y-3 text-sm">
                        {tour.locality && (
                          <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
                            <div className="w-9 h-9 bg-green-50 dark:bg-green-950/30 rounded-xl flex items-center justify-center flex-shrink-0">
                              <MapPin className="w-4.5 h-4.5 text-green-500 dark:text-green-400" />
                            </div>
                            <span className="truncate font-semibold">{tour.locality}, {tour.country}</span>
                          </div>
                        )}
                        {tour.price && (
                          <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
                            <div className="w-9 h-9 bg-green-50 dark:bg-green-950/30 rounded-xl flex items-center justify-center flex-shrink-0">
                              <span className="text-lg font-bold text-green-500 dark:text-green-400">$</span>
                            </div>
                            <span className="font-semibold">${tour.price.toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                      
                      <div className="mt-4 pt-4 border-t-2 border-green-100 dark:border-green-950/30">
                        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Calendar className="w-3.5 h-3.5" />
                            Ver detalles
                          </span>
                          <ExternalLink className="w-4 h-4 text-green-500 dark:text-green-400 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Footer de la página */}
        <footer className="mt-20 pt-12 border-t-2 border-[#30cfcf]/10">
          <div className="text-center">
            <div className="inline-flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-[#30cfcf] to-[#bfa2ff] rounded-xl flex items-center justify-center">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-2xl font-black bg-gradient-to-r from-[#30cfcf] to-[#bfa2ff] bg-clip-text text-transparent">
                {companyName}
              </h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
              Gracias por visitar nuestro perfil. Estamos comprometidos en ofrecerte las mejores experiencias en turismo y gastronomía.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              {ownerInfo?.contact_email && (
                <a
                  href={`mailto:${ownerInfo.contact_email}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#30cfcf]/10 hover:bg-[#30cfcf]/20 text-[#30cfcf] rounded-xl font-semibold transition-all"
                >
                  <Mail className="w-4 h-4" />
                  Enviar email
                </a>
              )}
              {ownerInfo?.contact_phone && (
                <a
                  href={`tel:${ownerInfo.contact_phone}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ffd166]/10 hover:bg-[#ffd166]/20 text-[#ffd166] rounded-xl font-semibold transition-all"
                >
                  <Phone className="w-4 h-4" />
                  Llamar ahora
                </a>
              )}
              {ownerInfo?.website && (
                <a
                  href={ownerInfo.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#bfa2ff]/10 hover:bg-[#bfa2ff]/20 text-[#bfa2ff] rounded-xl font-semibold transition-all"
                >
                  <Globe className="w-4 h-4" />
                  Visitar web
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-500 mt-8">
              © {new Date().getFullYear()} {companyName}. Todos los derechos reservados.
            </p>
          </div>
        </footer>

        {/* Sin establecimientos */}
        {totalEstablishments === 0 && (
          <div className="text-center py-20 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700 mt-16">
            <div className="w-32 h-32 bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-800 rounded-full flex items-center justify-center mb-6 mx-auto shadow-lg">
              <Building2 className="w-16 h-16 text-gray-500 dark:text-gray-400" />
            </div>
            <h3 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">
              Sin establecimientos
            </h3>
            <p className="text-gray-600 dark:text-gray-400 text-lg max-w-md mx-auto">
              Esta compañía aún no tiene establecimientos registrados.
              <br />
              Volvé pronto para descubrir nuevas opciones.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
