'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { establishmentService, type ToursAgencyOut, type EstablishmentImageOut } from '@/services/establishmentService';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { MapPin, Phone, Mail, Globe, Star, Building2, Plane } from 'lucide-react';

// Cargar mapa dinámicamente (solo en cliente)
const ReadOnlyMap = dynamic(() => import('@/components/business/read-only-map'), { ssr: false });

export default function ToursAgencyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const agencyId = Number(params.id);
  
  const [agency, setAgency] = useState<ToursAgencyOut | null>(null);
  const [images, setImages] = useState<EstablishmentImageOut[]>([]);
  const [ownerName, setOwnerName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadAgency = async () => {
      try {
        setLoading(true);
        
        // Obtener datos de la agencia
        const agencyData = await establishmentService.getToursAgency(agencyId, '');
        setAgency(agencyData);
        
        // Obtener imágenes
        const imagesData = await establishmentService.getToursAgencyImages(agencyId);
        setImages(imagesData);
        
        // Obtener nombre del owner/compañía
        if (agencyData.owner_id) {
          try {
            const ownerData = await establishmentService.getOwner(agencyData.owner_id, '');
            setOwnerName(ownerData?.name || ownerData?.email || 'la compañía');
          } catch (err) {
            console.warn('No se pudo cargar el nombre del owner');
            setOwnerName('la compañía');
          }
        }
        
        setError(null);
      } catch (err) {
        console.error('Error loading tours agency:', err);
        setError('No se pudo cargar la información de la agencia');
      } finally {
        setLoading(false);
      }
    };

    if (agencyId) {
      loadAgency();
    }
  }, [agencyId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Cargando agencia de tours...</p>
        </div>
      </div>
    );
  }

  if (error || !agency) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center mb-6 mx-auto">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            {error || 'Agencia no encontrada'}
          </h2>
          <BackButton label="Volver" />
        </div>
      </div>
    );
  }

  const firstImage = images.length > 0 
    ? establishmentService.getToursAgencyImageUrl(agencyId, images[0].id)
    : '/placeholder.svg';

  return (
    <main className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      {/* Hero Section con Imagen */}
      <div className="relative h-[400px] w-full">
        <Image
          src={firstImage}
          alt={agency.title}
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
            <div className="flex items-center gap-2 mb-2">
              <Plane className="w-6 h-6" />
              <span className="text-lg font-medium">Agencia de Tours</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mb-2">{agency.title}</h1>
            {agency.review_score && (
              <div className="flex items-center gap-2 text-lg">
                <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                <span className="font-semibold">{agency.review_score.toFixed(1)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Columna Principal */}
          <div className="lg:col-span-2 space-y-8">
            {/* Descripción */}
            {agency.description && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Sobre la agencia</h2>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {agency.description}
                </p>
              </section>
            )}

            {/* Galería de Imágenes */}
            {images.length > 1 && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Galería</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {images.map((image) => (
                    <div key={image.id} className="relative h-48 rounded-lg overflow-hidden">
                      <Image
                        src={establishmentService.getToursAgencyImageUrl(agencyId, image.id)}
                        alt={agency.title}
                        fill
                        className="object-cover hover:scale-110 transition-transform duration-300"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Mapa de Ubicación */}
            {agency.latitude && agency.longitude && (
              <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white flex items-center gap-2">
                  📍 Ubicación
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
                  Ubicación exacta de la agencia en el mapa
                </p>
                <div className="rounded-xl overflow-hidden border-2 border-gray-200 dark:border-gray-700 shadow-md">
                  <ReadOnlyMap
                    coordinates={{ lat: agency.latitude, lng: agency.longitude }}
                    address={agency.formatted_address || ''}
                    neighbourhood={agency.locality || agency.additional_info || ''}
                    country={agency.country}
                    establishmentType="tours-agency"
                  />
                </div>
              </section>
            )}

          </div>

          {/* Sidebar de Información */}
          <div className="space-y-6">
            {/* Información de Contacto */}
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md space-y-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Información</h3>
              
              {agency.formatted_address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-green-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Dirección</p>
                    <p className="text-gray-600 dark:text-gray-400">{agency.formatted_address}</p>
                  </div>
                </div>
              )}

              {agency.contact_phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-green-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Teléfono</p>
                    <a 
                      href={`tel:${agency.contact_phone}`}
                      className="text-green-600 dark:text-green-400 hover:underline"
                    >
                      {agency.contact_phone}
                    </a>
                  </div>
                </div>
              )}

              {agency.contact_email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-green-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Email</p>
                    <a 
                      href={`mailto:${agency.contact_email}`}
                      className="text-green-600 dark:text-green-400 hover:underline break-all"
                    >
                      {agency.contact_email}
                    </a>
                  </div>
                </div>
              )}

              {agency.website && (
                <div className="flex items-start gap-3">
                  <Globe className="w-5 h-5 text-green-500 mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Sitio Web</p>
                    <a 
                      href={agency.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-green-600 dark:text-green-400 hover:underline break-all"
                    >
                      {agency.website}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Link a perfil de compañía */}
            <section className="relative overflow-hidden bg-gradient-to-br from-[#30cfcf]/10 via-[#bfa2ff]/10 to-[#ffd166]/10 dark:from-[#30cfcf]/5 dark:via-[#bfa2ff]/5 dark:to-[#ffd166]/5 rounded-2xl p-6 shadow-xl border-2 border-[#30cfcf]/20 group hover:shadow-2xl hover:border-[#30cfcf]/40 transition-all duration-300">
              {/* Animated background elements */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-[#30cfcf]/20 to-[#bfa2ff]/20 rounded-full -mr-16 -mt-16 blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-[#ffd166]/15 to-transparent rounded-full -ml-12 -mb-12 blur-2xl group-hover:scale-125 transition-transform duration-700"></div>
              
              <div className="relative">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 flex-shrink-0">
                    <Building2 className="w-6 h-6 text-white drop-shadow" />
                  </div>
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

            {/* Botón para ver tours */}
            <Button 
              onClick={() => router.push(`/tour?agencyId=${agencyId}`)}
              size="lg"
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white py-6 text-lg font-semibold shadow-lg"
            >
              <Plane className="w-5 h-5 mr-2" />
              Ver Tours Disponibles
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
