'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import type { CompanyProfile, CompanyEstablishment, EstablishmentType } from '@/types/company';
import { ownerService, type OwnerOut } from '@/services/ownerService';
import { establishmentService } from '@/services/establishmentService';
import EstablishmentTypeFilter from '@/components/company/establishment-type-filter';
import CompanyEstablishmentsList from '@/components/company/company-establishments-list';
import MetricCard from '@/components/shared/metric-card';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Building2, DollarSign, Calendar, Star, Eye } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import dynamic from 'next/dynamic';

// Dynamically import map component (client-side only)
const CompanyMapView = dynamic(
  () => import('@/components/company/company-map-view'),
  { 
    ssr: false,
    loading: () => (
      <div className="h-96 lg:h-[500px] w-full rounded-lg border border-border bg-muted/20 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full bg-muted animate-pulse mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando mapa...</p>
        </div>
      </div>
    )
  }
);

/**
 * Convierte datos de OwnerOut (backend) a CompanyProfile (frontend)
 */
const mapOwnerToCompany = (owner: OwnerOut): CompanyProfile => {
  return {
    id: owner.id,
    name: owner.name || 'Empresa sin nombre',
    // Construir URL completa para el logo
    logo: ownerService.getOwnerProfilePictureUrl(owner.profile_picture_url) || '',
    description: owner.description || undefined,
    contact: {
      email: owner.contact_email || owner.email,
      phone: owner.contact_phone || 'No especificado',
      address: owner.formatted_address || 'Dirección no especificada',
      website: owner.website || undefined,
    },
    metrics: {
      totalRevenue: 0, // TODO: Obtener desde API de métricas cuando esté disponible
      totalBookings: 0,
      averageRating: 0,
    },
    establishmentIds: [], // TODO: Obtener desde API cuando esté disponible
  };
};

export default function CompanyProfilePage() {
  const router = useRouter();
  const { user, isLoggedIn, token, loading: authLoading } = useAuth();

  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [ownerData, setOwnerData] = useState<OwnerOut | null>(null);
  const [ownerLocation, setOwnerLocation] = useState<{ latitude: number; longitude: number; name: string } | null>(null);
  const [establishments, setEstablishments] = useState<CompanyEstablishment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<EstablishmentType | 'all'>('all');

  // Fetch company data and establishments
  useEffect(() => {
    const fetchData = async () => {
      // Esperar a que termine de cargar el auth
      if (authLoading) {
        return;
      }

      // Si no está logueado o no es company, redirigir
      if (!isLoggedIn || !token || user?.role !== 'company') {
        router.push('/auth/login');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        // Obtener datos del owner actual
        const owner = await ownerService.getCurrentOwner(token);
        
        setOwnerData(owner);
        setCompany(mapOwnerToCompany(owner));

        // Cargar ubicación del owner
        try {
          const location = await ownerService.getOwnerLocation(owner.id, token);
          if (location.latitude && location.longitude) {
            setOwnerLocation({
              latitude: location.latitude,
              longitude: location.longitude,
              name: owner.name || 'Sede de la empresa'
            });
          }
        } catch (err) {
          // Si no hay ubicación, no es un error crítico
          console.warn('No se pudo cargar la ubicación del owner');
        }

        // Cargar restaurantes y agencias de tours del owner directamente
        const [ownerRestaurants, ownerToursAgencies] = await Promise.all([
          establishmentService.getOwnerRestaurants(owner.id).catch(() => []),
          establishmentService.getOwnerToursAgencies(owner.id).catch(() => [])
        ]);

        // Cargar tours de cada agencia
        const toursPromises = ownerToursAgencies.map(agency => 
          establishmentService.getAgencyTours(agency.id).catch(() => [])
        );
        const toursArrays = await Promise.all(toursPromises);
        const allTours = toursArrays.flat();

        // Cargar imágenes para restaurantes, agencias y tours en paralelo
        const [restaurantsWithImages, agenciesWithImages, toursWithImages] = await Promise.all([
          Promise.all(
            ownerRestaurants.map(async (r) => {
              try {
                const images = await establishmentService.getRestaurantImages(r.id);
                return {
                  ...r,
                  imageUrl: images.length > 0 
                    ? establishmentService.getRestaurantImageUrl(r.id, images[0].id)
                    : undefined
                };
              } catch (error) {
                return { ...r, imageUrl: undefined };
              }
            })
          ),
          Promise.all(
            ownerToursAgencies.map(async (t) => {
              try {
                const images = await establishmentService.getToursAgencyImages(t.id);
                return {
                  ...t,
                  imageUrl: images.length > 0 
                    ? establishmentService.getToursAgencyImageUrl(t.id, images[0].id)
                    : undefined
                };
              } catch (error) {
                return { ...t, imageUrl: undefined };
              }
            })
          ),
          Promise.all(
            allTours.map(async (tour) => {
              try {
                const images = await establishmentService.getTourImages(tour.id);
                return {
                  ...tour,
                  imageUrl: images.length > 0 
                    ? establishmentService.getTourImageUrl(tour.id, images[0].id)
                    : undefined
                };
              } catch (error) {
                return { ...tour, imageUrl: undefined };
              }
            })
          )
        ]);

        // Convertir a formato CompanyEstablishment
        const allEstablishments: CompanyEstablishment[] = [
          ...restaurantsWithImages.map((r: any) => ({
            id: r.id,
            uniqueKey: `restaurant-${r.id}`,
            name: r.title,
            type: 'restaurant' as EstablishmentType,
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
            companyId: owner.id,
          })),
          ...agenciesWithImages.map((t: any) => ({
            id: t.id,
            uniqueKey: `tours_agency-${t.id}`,
            name: t.title,
            type: 'tours_agency' as EstablishmentType,
            image: t.imageUrl || '/placeholder.svg',
            description: t.description || 'Sin descripción',
            address: t.formatted_address || 'Dirección no especificada',
            city: t.locality || 'Ciudad no especificada',
            country: t.country || 'País no especificado',
            rating: t.review_score || 0,
            reviews: 0,
            coordinates: {
              lat: t.latitude || 0,
              lng: t.longitude || 0
            },
            companyId: owner.id,
          })),
          ...toursWithImages.map((tour: any) => ({
            id: tour.id,
            uniqueKey: `tour-${tour.id}`,
            name: tour.title,
            type: 'tour' as EstablishmentType,
            image: tour.imageUrl || '/placeholder.svg',
            description: tour.description || 'Sin descripción',
            address: tour.formatted_address || 'Ubicación no especificada',
            city: tour.locality || 'Ciudad no especificada',
            country: tour.country || 'País no especificado',
            rating: tour.score || 0,
            reviews: 0,
            coordinates: {
              lat: tour.latitude || 0,
              lng: tour.longitude || 0
            },
            companyId: owner.id,
          }))
        ];

        setEstablishments(allEstablishments);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar los datos');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isLoggedIn, token, user?.role]);

  // Filter establishments by type with memoization
  // Los tours NO se muestran en la lista de establecimientos, solo en el mapa
  const filteredEstablishments = useMemo(() => {
    const establishmentsWithoutTours = establishments.filter(est => est.type !== 'tour');
    return selectedType === 'all' 
      ? establishmentsWithoutTours 
      : establishmentsWithoutTours.filter(est => est.type === selectedType);
  }, [selectedType, establishments]);

  // Establishments for the map (includes tours)
  const mapEstablishments = useMemo(() => {
    return selectedType === 'all' 
      ? establishments 
      : establishments.filter(est => est.type === selectedType);
  }, [selectedType, establishments]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-6 lg:py-8 max-w-7xl">
          {/* Mobile Layout Skeleton */}
          <div className="lg:hidden space-y-6">
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <div className="grid grid-cols-1 gap-4">
              <Skeleton className="h-96 w-full rounded-2xl" />
              <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
          </div>

          {/* Desktop Layout Skeleton */}
          <div className="hidden lg:block space-y-6">
            <Skeleton className="h-64 w-full rounded-2xl" />
            <div className="grid grid-cols-3 gap-6">
              <Skeleton className="h-48 w-full rounded-2xl" />
              <Skeleton className="col-span-2 h-48 w-full rounded-2xl" />
            </div>
            <Skeleton className="h-12 w-full rounded-xl" />
            <div className="grid grid-cols-3 gap-6">
              <Skeleton className="h-96 w-full rounded-2xl" />
              <Skeleton className="h-96 w-full rounded-2xl" />
              <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !company) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-6 lg:py-8 max-w-7xl">
          <Card className="p-8 lg:p-12 text-center bg-destructive/5 border-destructive/20">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  Error al cargar la empresa
                </h3>
                <p className="text-sm text-muted-foreground">
                  {error || 'No se pudo encontrar la empresa solicitada'}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-gray-50/50 to-white dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="container mx-auto px-4 py-6 lg:py-8 max-w-7xl">
        {/* Company Header with Logo */}
        <div className="mb-8 flex items-center justify-between">
          <button
            onClick={() => router.push('/company/profile')}
            className="flex items-center gap-4 group hover:opacity-80 transition-opacity"
          >
            {/* Company Logo */}
            <div className="relative w-16 h-16 lg:w-20 lg:h-20 rounded-xl overflow-hidden bg-gradient-to-br from-primary/20 to-primary/10 shadow-md flex items-center justify-center flex-shrink-0 group-hover:shadow-lg transition-shadow">
              {company.logo && company.logo.trim() !== '' && (company.logo.startsWith('http://') || company.logo.startsWith('https://')) ? (
                <Image
                  src={company.logo}
                  alt={`${company.name} logo`}
                  fill
                  className="object-cover"
                  sizes="80px"
                  onError={(e) => {
                    // Si falla la carga, ocultar la imagen
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
              ) : (
                <Building2 className="w-8 h-8 lg:w-10 lg:h-10 text-primary/60" />
              )}
            </div>
            
            {/* Company Name and Description */}
            <div className="text-left">
              <h1 className="text-2xl lg:text-3xl font-bold text-foreground mb-1 group-hover:text-primary transition-colors">
                {company.name}
              </h1>
              <p className="text-sm lg:text-base text-muted-foreground">
                Panel de Control • Click para ver perfil
              </p>
            </div>
          </button>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={() => ownerData && router.push(`/company/${ownerData.id}`)}
              variant="outline"
              disabled={!ownerData}
              className="gap-2 border-primary/20 hover:bg-primary/5 hover:border-primary/40 shadow-sm hover:shadow-md transition-all"
            >
              <Eye className="w-4 h-4" />
              <span className="hidden sm:inline">Ver Perfil Público</span>
              <span className="sm:hidden">Ver Perfil</span>
            </Button>
            <Button
              onClick={() => router.push('/company/establishments/create')}
              className="gap-2 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg hover:shadow-xl transition-all"
            >
              <Building2 className="w-4 h-4" />
              <span className="hidden sm:inline">Agregar Establecimiento</span>
              <span className="sm:hidden">Agregar</span>
            </Button>
          </div>
        </div>

        {/* Mobile Layout */}
        <div className="lg:hidden space-y-6">

          {/* Filter */}
          <EstablishmentTypeFilter 
            selectedType={selectedType}
            onTypeChange={setSelectedType}
          />

          {/* Map */}
          <div className="animate-fadeIn delay-300">
            <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              {ownerLocation ? 'Ubicaciones' : 'Ubicación de establecimientos'}
            </h2>
            <CompanyMapView establishments={mapEstablishments} ownerLocation={ownerLocation} />
          </div>

          {/* Establishments List */}
          <div className="animate-fadeIn delay-400">
            <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Establecimientos ({filteredEstablishments.length})
            </h2>
            <CompanyEstablishmentsList establishments={filteredEstablishments} />
          </div>
        </div>

        {/* Desktop Layout */}
        <div className="hidden lg:block space-y-6">

          {/* Filter Row */}
          <div className="flex items-center">
            <EstablishmentTypeFilter 
              selectedType={selectedType}
              onTypeChange={setSelectedType}
            />
          </div>

          {/* Map Section */}
          <div className="animate-fadeIn delay-300">
            <h2 className="text-2xl font-semibold text-foreground mb-4 flex items-center gap-2">
              <Building2 className="w-6 h-6" />
              {ownerLocation ? 'Ubicaciones' : 'Ubicación de establecimientos'}
            </h2>
            <CompanyMapView establishments={mapEstablishments} ownerLocation={ownerLocation} />
          </div>

          {/* Establishments List */}
          <div className="animate-fadeIn delay-400">
            <h2 className="text-2xl font-semibold text-foreground mb-6 flex items-center gap-2">
              <Building2 className="w-6 h-6" />
              Nuestros establecimientos ({filteredEstablishments.length})
            </h2>
            <CompanyEstablishmentsList establishments={filteredEstablishments} />
          </div>
        </div>
      </div>
    </div>
  );
}
