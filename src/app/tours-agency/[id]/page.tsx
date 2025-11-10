'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { establishmentService, type ToursAgencyOut, type EstablishmentImageOut } from '@/services/establishmentService';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { MapPin, Phone, Mail, Globe, Star, Building2, Plane } from 'lucide-react';

export default function ToursAgencyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const agencyId = Number(params.id);
  
  const [agency, setAgency] = useState<ToursAgencyOut | null>(null);
  const [images, setImages] = useState<EstablishmentImageOut[]>([]);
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
      <div className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Cargando agencia de tours...</p>
        </div>
      </div>
    );
  }

  if (error || !agency) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 flex items-center justify-center">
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
    : '/images/placeholder-tour.jpg';

  return (
    <main className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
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

            {/* Link a perfil de compañía */}
            <section className="relative overflow-hidden bg-gradient-to-br from-green-50 via-emerald-50 to-green-100 dark:from-green-900/20 dark:via-emerald-900/20 dark:to-green-900/30 rounded-2xl p-6 shadow-lg border border-green-200/50 dark:border-green-800/50 group hover:shadow-xl transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-green-400/20 to-emerald-400/20 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-500"></div>
              
              <div className="relative">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                    <Building2 className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1.5 leading-tight">
                      Explorá nuestra compañía
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">
                      Descubrí todos nuestros restaurantes y agencias de tours
                    </p>
                  </div>
                </div>
                
                <Link href={`/company/${agency.owner_id}`} className="block">
                  <Button 
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white shadow-md group-hover:shadow-lg transition-all duration-300"
                  >
                    <Building2 className="w-4 h-4 mr-2" />
                    Ver todos nuestros establecimientos
                    <svg className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Button>
                </Link>
              </div>
            </section>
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
