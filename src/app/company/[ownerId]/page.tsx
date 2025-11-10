'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { establishmentService, type RestaurantOut, type ToursAgencyOut } from '@/services/establishmentService';
import { BackButton } from '@/components/shared';
import { MapPin, Phone, Mail, Globe, Star, UtensilsCrossed, Plane, Building2 } from 'lucide-react';
import { Card } from '@/components/ui/card';

export default function CompanyPublicProfilePage() {
  const params = useParams();
  const ownerId = Number(params.ownerId);
  
  const [restaurants, setRestaurants] = useState<RestaurantOut[]>([]);
  const [toursAgencies, setToursAgencies] = useState<ToursAgencyOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadOwnerEstablishments = async () => {
      try {
        setLoading(true);
        
        // Cargar restaurantes y agencias en paralelo
        const [restaurantsData, agenciesData] = await Promise.all([
          establishmentService.getOwnerRestaurants(ownerId),
          establishmentService.getOwnerToursAgencies(ownerId),
        ]);
        
        setRestaurants(restaurantsData);
        setToursAgencies(agenciesData);
        setError(null);
      } catch (err) {
        console.error('Error loading owner establishments:', err);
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
  
  // Obtener el primer establecimiento para info general
  const firstEstablishment = restaurants[0] || toursAgencies[0];
  const companyName = firstEstablishment?.title.split(' - ')[0] || 'Compañía';

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50/30 via-white to-purple-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-r from-blue-600 via-purple-600 to-blue-600 dark:from-blue-900 dark:via-purple-900 dark:to-blue-900 py-16">
        <div className="absolute inset-0 bg-black/10"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <BackButton variant="ghost" className="bg-white/20 hover:bg-white/30 text-white" />
          </div>

          <div className="flex items-start gap-6">
            <div className="w-24 h-24 bg-white dark:bg-gray-800 rounded-2xl flex items-center justify-center shadow-xl">
              <Building2 className="w-12 h-12 text-blue-600" />
            </div>
            
            <div className="flex-1 text-white">
              <h1 className="text-4xl md:text-5xl font-bold mb-3">{companyName}</h1>
              <p className="text-xl text-blue-100 mb-4">
                {totalEstablishments} {totalEstablishments === 1 ? 'establecimiento' : 'establecimientos'}
              </p>
              
              <div className="flex flex-wrap gap-4 text-sm">
                {restaurants.length > 0 && (
                  <div className="flex items-center gap-2 bg-white/20 px-4 py-2 rounded-full">
                    <UtensilsCrossed className="w-4 h-4" />
                    <span>{restaurants.length} {restaurants.length === 1 ? 'Restaurante' : 'Restaurantes'}</span>
                  </div>
                )}
                {toursAgencies.length > 0 && (
                  <div className="flex items-center gap-2 bg-white/20 px-4 py-2 rounded-full">
                    <Plane className="w-4 h-4" />
                    <span>{toursAgencies.length} {toursAgencies.length === 1 ? 'Agencia' : 'Agencias'} de Tours</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Restaurantes */}
        {restaurants.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center">
                <UtensilsCrossed className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Restaurantes</h2>
                <p className="text-gray-600 dark:text-gray-400">{restaurants.length} {restaurants.length === 1 ? 'restaurante disponible' : 'restaurantes disponibles'}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants.map((restaurant) => (
                <Link
                  key={restaurant.id}
                  href={`/restaurant/${restaurant.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden transition-all duration-300 hover:shadow-xl hover:scale-105">
                    <div className="relative h-48 bg-gradient-to-br from-orange-100 to-red-100 dark:from-orange-900/20 dark:to-red-900/20">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <UtensilsCrossed className="w-16 h-16 text-orange-300 dark:text-orange-700" />
                      </div>
                      {restaurant.review_score && (
                        <div className="absolute top-4 right-4 bg-white dark:bg-gray-800 px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                          <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                          <span className="font-semibold text-gray-900 dark:text-white">{restaurant.review_score.toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="p-6">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                        {restaurant.title}
                      </h3>
                      
                      {restaurant.description && (
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2">
                          {restaurant.description}
                        </p>
                      )}
                      
                      <div className="space-y-2 text-sm">
                        {restaurant.locality && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <MapPin className="w-4 h-4 text-orange-500 flex-shrink-0" />
                            <span className="truncate">{restaurant.locality}, {restaurant.country}</span>
                          </div>
                        )}
                        {restaurant.contact_phone && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <Phone className="w-4 h-4 text-orange-500 flex-shrink-0" />
                            <span>{restaurant.contact_phone}</span>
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
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center">
                <Plane className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Agencias de Tours</h2>
                <p className="text-gray-600 dark:text-gray-400">{toursAgencies.length} {toursAgencies.length === 1 ? 'agencia disponible' : 'agencias disponibles'}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {toursAgencies.map((agency) => (
                <Link
                  key={agency.id}
                  href={`/tours-agency/${agency.id}`}
                  className="group"
                >
                  <Card className="overflow-hidden transition-all duration-300 hover:shadow-xl hover:scale-105">
                    <div className="relative h-48 bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900/20 dark:to-emerald-900/20">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Plane className="w-16 h-16 text-green-300 dark:text-green-700" />
                      </div>
                      {agency.review_score && (
                        <div className="absolute top-4 right-4 bg-white dark:bg-gray-800 px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                          <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                          <span className="font-semibold text-gray-900 dark:text-white">{agency.review_score.toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="p-6">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 group-hover:text-green-600 dark:group-hover:text-green-400 transition-colors">
                        {agency.title}
                      </h3>
                      
                      {agency.description && (
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2">
                          {agency.description}
                        </p>
                      )}
                      
                      <div className="space-y-2 text-sm">
                        {agency.locality && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <MapPin className="w-4 h-4 text-green-500 flex-shrink-0" />
                            <span className="truncate">{agency.locality}, {agency.country}</span>
                          </div>
                        )}
                        {agency.contact_phone && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <Phone className="w-4 h-4 text-green-500 flex-shrink-0" />
                            <span>{agency.contact_phone}</span>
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
          <div className="text-center py-20">
            <div className="w-24 h-24 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6 mx-auto">
              <Building2 className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Sin establecimientos
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Esta compañía aún no tiene establecimientos registrados.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
