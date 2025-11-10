'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { establishmentService, type RestaurantOut, type ToursAgencyOut } from '@/services/establishmentService';
import { ownerService } from '@/services/ownerService';
import { BackButton } from '@/components/shared';
import { MapPin, Phone, Mail, Globe, Star, UtensilsCrossed, Plane, Building2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import CompanyMapView from '@/components/company/company-map-view';
import type { CompanyEstablishment } from '@/types/company';

export default function CompanyPublicProfilePage() {
  const params = useParams();
  const ownerId = Number(params.ownerId);
  
  const [restaurants, setRestaurants] = useState<RestaurantOut[]>([]);
  const [toursAgencies, setToursAgencies] = useState<ToursAgencyOut[]>([]);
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
        
        // Convertir establecimientos al formato del mapa
        const establishments: CompanyEstablishment[] = [
          ...restaurantsWithImages.map((r: any) => ({
            id: r.id,
            name: r.title,
            type: 'restaurant' as const,
            image: r.imageUrl || '/images/placeholder-restaurant.jpg',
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
            name: a.title,
            type: 'tour_agency' as const,
            image: a.imageUrl || '/images/placeholder-tour.jpg',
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

  const totalEstablishments = restaurants.length + toursAgencies.length;
  
  // Obtener el nombre de la compañía del owner
  const companyName = ownerInfo?.name || ownerInfo?.email?.split('@')[0] || 'Compañía';

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50/30 via-white to-purple-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-700 dark:from-blue-900 dark:via-purple-900 dark:to-indigo-900 py-20 overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10"></div>
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-500/30 rounded-full blur-3xl"></div>
        </div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <BackButton variant="ghost" className="bg-white/20 hover:bg-white/30 text-white backdrop-blur-sm" />
          </div>

          <div className="flex flex-col md:flex-row items-start gap-8">
            <div className="w-28 h-28 bg-white dark:bg-gray-800 rounded-3xl flex items-center justify-center shadow-2xl ring-4 ring-white/20">
              <Building2 className="w-14 h-14 text-blue-600" />
            </div>
            
            <div className="flex-1 text-white">
              <div className="inline-block px-4 py-1.5 bg-white/20 backdrop-blur-sm rounded-full text-sm font-semibold mb-4">
                Perfil de Compañía
              </div>
              <h1 className="text-5xl md:text-6xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-white to-blue-100">
                {companyName}
              </h1>
              <p className="text-2xl text-blue-50 mb-6 font-light">
                {totalEstablishments} {totalEstablishments === 1 ? 'establecimiento' : 'establecimientos'} • Turismo y Gastronomía
              </p>
              
              <div className="flex flex-wrap gap-3">
                {restaurants.length > 0 && (
                  <div className="flex items-center gap-2.5 bg-white/25 backdrop-blur-md px-5 py-3 rounded-xl border border-white/20 shadow-lg">
                    <div className="w-8 h-8 bg-gradient-to-br from-orange-400 to-red-500 rounded-lg flex items-center justify-center">
                      <UtensilsCrossed className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">{restaurants.length}</div>
                      <div className="text-xs text-blue-100">{restaurants.length === 1 ? 'Restaurante' : 'Restaurantes'}</div>
                    </div>
                  </div>
                )}
                {toursAgencies.length > 0 && (
                  <div className="flex items-center gap-2.5 bg-white/25 backdrop-blur-md px-5 py-3 rounded-xl border border-white/20 shadow-lg">
                    <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg flex items-center justify-center">
                      <Plane className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">{toursAgencies.length}</div>
                      <div className="text-xs text-blue-100">{toursAgencies.length === 1 ? 'Agencia' : 'Agencias'}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Información de la Compañía */}
        {ownerInfo && (
          <section className="mb-16">
            <Card className="overflow-hidden border-2">
              <div className="p-8 lg:p-10">
                <div className="flex items-start gap-6 mb-8">
                  {ownerService.getOwnerProfilePictureUrl(ownerInfo.profile_picture_url) ? (
                    <div className="relative w-24 h-24 rounded-2xl overflow-hidden shadow-lg flex-shrink-0">
                      <Image
                        src={ownerService.getOwnerProfilePictureUrl(ownerInfo.profile_picture_url)!}
                        alt={companyName}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-500 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0">
                      <Building2 className="w-12 h-12 text-white" />
                    </div>
                  )}
                  
                  <div className="flex-1">
                    <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">
                      Sobre {companyName}
                    </h2>
                    {ownerInfo.description && (
                      <p className="text-gray-600 dark:text-gray-400 text-lg leading-relaxed">
                        {ownerInfo.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Información de Contacto */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-gray-200 dark:border-gray-700">
                  {ownerInfo.contact_email && (
                    <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border border-blue-200/50 dark:border-blue-800/50">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                        <Mail className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                          Email
                        </p>
                        <a 
                          href={`mailto:${ownerInfo.contact_email}`}
                          className="text-gray-900 dark:text-white font-semibold hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate block"
                        >
                          {ownerInfo.contact_email}
                        </a>
                      </div>
                    </div>
                  )}

                  {ownerInfo.contact_phone && (
                    <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border border-green-200/50 dark:border-green-800/50">
                      <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                        <Phone className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                          Teléfono
                        </p>
                        <a 
                          href={`tel:${ownerInfo.contact_phone}`}
                          className="text-gray-900 dark:text-white font-semibold hover:text-green-600 dark:hover:text-green-400 transition-colors truncate block"
                        >
                          {ownerInfo.contact_phone}
                        </a>
                      </div>
                    </div>
                  )}

                  {ownerInfo.formatted_address && (
                    <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 border border-purple-200/50 dark:border-purple-800/50">
                      <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                        <MapPin className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                          Ubicación
                        </p>
                        <p className="text-gray-900 dark:text-white font-semibold line-clamp-2">
                          {ownerInfo.formatted_address}
                        </p>
                      </div>
                    </div>
                  )}

                  {ownerInfo.website && (
                    <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950/20 dark:to-amber-950/20 border border-orange-200/50 dark:border-orange-800/50">
                      <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                        <Globe className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                          Sitio Web
                        </p>
                        <a 
                          href={ownerInfo.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-900 dark:text-white font-semibold hover:text-orange-600 dark:hover:text-orange-400 transition-colors truncate block"
                        >
                          {ownerInfo.website.replace(/^https?:\/\//, '')}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </section>
        )}

        {/* Mapa de Ubicaciones */}
        {(mapEstablishments.length > 0 || ownerLocation) && (
          <section className="mb-16">
            <div className="flex items-center gap-4 mb-8 pb-4 border-b-2 border-gradient-to-r from-blue-500 to-purple-500">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-purple-500 rounded-2xl flex items-center justify-center shadow-lg">
                <MapPin className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Ubicaciones
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                  {ownerLocation && 'Sede de la empresa'}{ownerLocation && mapEstablishments.length > 0 && ' y '}{mapEstablishments.length > 0 && `${mapEstablishments.length} ${mapEstablishments.length === 1 ? 'establecimiento' : 'establecimientos'}`}
                </p>
              </div>
            </div>
            <CompanyMapView 
              establishments={mapEstablishments} 
              ownerLocation={ownerLocation}
            />
          </section>
        )}

        {/* Restaurantes */}
        {restaurants.length > 0 && (
          <section className="mb-16">
            <div className="flex items-center gap-4 mb-8 pb-4 border-b-2 border-gradient-to-r from-orange-500 to-red-500">
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl flex items-center justify-center shadow-lg">
                <UtensilsCrossed className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                  Nuestros Restaurantes
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                  {restaurants.length} {restaurants.length === 1 ? 'restaurante disponible' : 'restaurantes disponibles'}
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants.map((restaurant: any) => (
                <Link
                  key={restaurant.id}
                  href={`/restaurant/${restaurant.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-2">
                    <div className="relative h-56 bg-gradient-to-br from-orange-100 to-red-100 dark:from-orange-900/20 dark:to-red-900/20 overflow-hidden">
                      {restaurant.imageUrl ? (
                        <Image
                          src={restaurant.imageUrl}
                          alt={restaurant.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <UtensilsCrossed className="w-16 h-16 text-orange-300 dark:text-orange-700" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      {restaurant.review_score && (
                        <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
                          <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                          <span className="font-bold text-gray-900 dark:text-white">{restaurant.review_score.toFixed(1)}</span>
                        </div>
                      )}
                      <div className="absolute top-4 left-4 bg-gradient-to-r from-orange-500 to-red-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                        Restaurante
                      </div>
                    </div>
                    
                    <div className="p-6 bg-white dark:bg-gray-800">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors line-clamp-1">
                        {restaurant.title}
                      </h3>
                      
                      {restaurant.description && (
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2 leading-relaxed">
                          {restaurant.description}
                        </p>
                      )}
                      
                      <div className="space-y-2.5 text-sm pt-2 border-t border-gray-100 dark:border-gray-700">
                        {restaurant.locality && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <div className="w-8 h-8 bg-orange-50 dark:bg-orange-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <MapPin className="w-4 h-4 text-orange-500" />
                            </div>
                            <span className="truncate font-medium">{restaurant.locality}, {restaurant.country}</span>
                          </div>
                        )}
                        {restaurant.contact_phone && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <div className="w-8 h-8 bg-orange-50 dark:bg-orange-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Phone className="w-4 h-4 text-orange-500" />
                            </div>
                            <span className="font-medium">{restaurant.contact_phone}</span>
                          </div>
                        )}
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
          <section>
            <div className="flex items-center gap-4 mb-8 pb-4 border-b-2 border-gradient-to-r from-green-500 to-emerald-500">
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                <Plane className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                  Nuestras Agencias de Tours
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-lg mt-1">
                  {toursAgencies.length} {toursAgencies.length === 1 ? 'agencia disponible' : 'agencias disponibles'}
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {toursAgencies.map((agency: any) => (
                <Link
                  key={agency.id}
                  href={`/tours-agency/${agency.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-2">
                    <div className="relative h-56 bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900/20 dark:to-emerald-900/20 overflow-hidden">
                      {agency.imageUrl ? (
                        <Image
                          src={agency.imageUrl}
                          alt={agency.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Plane className="w-16 h-16 text-green-300 dark:text-green-700" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      {agency.review_score && (
                        <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
                          <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                          <span className="font-bold text-gray-900 dark:text-white">{agency.review_score.toFixed(1)}</span>
                        </div>
                      )}
                      <div className="absolute top-4 left-4 bg-gradient-to-r from-green-500 to-emerald-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                        Agencia de Tours
                      </div>
                    </div>
                    
                    <div className="p-6 bg-white dark:bg-gray-800">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 group-hover:text-green-600 dark:group-hover:text-green-400 transition-colors line-clamp-1">
                        {agency.title}
                      </h3>
                      
                      {agency.description && (
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2 leading-relaxed">
                          {agency.description}
                        </p>
                      )}
                      
                      <div className="space-y-2.5 text-sm pt-2 border-t border-gray-100 dark:border-gray-700">
                        {agency.locality && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <div className="w-8 h-8 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <MapPin className="w-4 h-4 text-green-500" />
                            </div>
                            <span className="truncate font-medium">{agency.locality}, {agency.country}</span>
                          </div>
                        )}
                        {agency.contact_phone && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <div className="w-8 h-8 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Phone className="w-4 h-4 text-green-500" />
                            </div>
                            <span className="font-medium">{agency.contact_phone}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Sin establecimientos */}
        {totalEstablishments === 0 && (
          <div className="text-center py-20 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700">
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
