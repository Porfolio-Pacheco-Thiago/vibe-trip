'use client';

import { useState, useEffect } from 'react';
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
import { AlertCircle, Building2, DollarSign, Calendar, Star } from 'lucide-react';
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
    // Si tiene profile_picture_url, usarla; si no, dejar vacío (el componente mostrará placeholder)
    logo: owner.profile_picture_url || '',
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
        console.log('✅ Owner data loaded:', owner);
        
        setOwnerData(owner);
        setCompany(mapOwnerToCompany(owner));

        // Cargar restaurantes y agencias de tours
        const [restaurants, toursAgencies] = await Promise.all([
          establishmentService.listRestaurants(token).catch(() => []),
          establishmentService.listToursAgencies(token).catch(() => [])
        ]);

        console.log('✅ Restaurants loaded:', restaurants);
        console.log('✅ Tours agencies loaded:', toursAgencies);

        // Filtrar solo los establecimientos del owner actual
        const ownerRestaurants = restaurants.filter(r => r.owner_id === owner.id);
        const ownerToursAgencies = toursAgencies.filter(t => t.owner_id === owner.id);

        // Cargar imágenes para restaurantes
        const restaurantsWithImages = await Promise.all(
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
              console.warn(`No se pudieron cargar imágenes para restaurante ${r.id}`);
              return { ...r, imageUrl: undefined };
            }
          })
        );

        // Cargar imágenes para agencias
        const agenciesWithImages = await Promise.all(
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
              console.warn(`No se pudieron cargar imágenes para agencia ${t.id}`);
              return { ...t, imageUrl: undefined };
            }
          })
        );

        // Convertir a formato CompanyEstablishment
        const allEstablishments: CompanyEstablishment[] = [
          ...restaurantsWithImages.map((r: any) => ({
            id: r.id,
            name: r.title,
            type: 'restaurant' as EstablishmentType,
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
            companyId: owner.id,
          })),
          ...agenciesWithImages.map((t: any) => ({
            id: t.id,
            name: t.title,
            type: 'tour_agency' as EstablishmentType,
            image: t.imageUrl || '/images/placeholder-tour.jpg',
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
          }))
        ];

        setEstablishments(allEstablishments);
        console.log('✅ Total establishments for owner:', allEstablishments.length);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar los datos');
        console.error('Error fetching company data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [authLoading, isLoggedIn, token, user, router]);

  // Filter establishments by type
  const filteredEstablishments = selectedType === 'all' 
    ? establishments 
    : establishments.filter(est => est.type === selectedType);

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
    <div className="min-h-screen bg-background">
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

          {/* Add Establishment Button */}
          <Button
            onClick={() => router.push('/company/establishments/create')}
            className="gap-2 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg hover:shadow-xl transition-all"
          >
            <Building2 className="w-4 h-4" />
            <span className="hidden sm:inline">Agregar Establecimiento</span>
            <span className="sm:hidden">Agregar</span>
          </Button>
        </div>

        {/* Mobile Layout */}
        <div className="lg:hidden space-y-6">
          {/* Metrics */}
          <div className="grid grid-cols-1 gap-4">
            <MetricCard
              title="Ingresos Totales"
              value={`$${company.metrics.totalRevenue.toLocaleString('es-AR')} USD`}
              subtitle="Este mes"
              icon={DollarSign}
              iconGradient="from-cyan-500 to-teal-500"
              showMockBadge={true}
            />
            <MetricCard
              title="Reservaciones"
              value={145}
              subtitle="12 pendientes"
              icon={Calendar}
              iconGradient="from-blue-500 to-cyan-500"
              showMockBadge={true}
            />
            <MetricCard
              title="Calificación Promedio"
              value="4.7"
              subtitle="/ 5.0"
              icon={Star}
              iconGradient="from-yellow-500 to-orange-500"
              showMockBadge={true}
            />
          </div>

          {/* Filter */}
          <EstablishmentTypeFilter 
            selectedType={selectedType}
            onTypeChange={setSelectedType}
          />

          {/* Map */}
          <div className="animate-fadeIn delay-300">
            <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Ubicación de establecimientos
            </h2>
            <CompanyMapView establishments={filteredEstablishments} />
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
          {/* Metrics */}
          <div className="grid grid-cols-3 gap-6">
            <MetricCard
              title="Ingresos Totales"
              value={`$${company.metrics.totalRevenue.toLocaleString()}`}
              subtitle="Período actual"
              icon={DollarSign}
              iconGradient="from-cyan-500 to-teal-500"
              showMockBadge
            />
            <MetricCard
              title="Reservaciones"
              value={company.metrics.totalBookings.toString()}
              subtitle="Total confirmadas"
              icon={Calendar}
              iconGradient="from-blue-500 to-cyan-500"
              showMockBadge
            />
            <MetricCard
              title="Calificación Promedio"
              value={company.metrics.averageRating.toFixed(1)}
              subtitle="De todos los establecimientos"
              icon={Star}
              iconGradient="from-yellow-500 to-orange-500"
              showMockBadge
            />
          </div>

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
              Ubicación de establecimientos
            </h2>
            <CompanyMapView establishments={filteredEstablishments} />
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
