'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { CompanyProfile, CompanyEstablishment, EstablishmentType } from '@/types/company';
import { fetchCompanyById, fetchEstablishmentsByCompanyId } from '@/mocks/company-data';
import CompanyProfileHeader from '@/components/company/company-profile-header';
import EstablishmentTypeFilter from '@/components/company/establishment-type-filter';
import CompanyEstablishmentsList from '@/components/company/company-establishments-list';
import MetricCard from '@/components/shared/metric-card';
import { BackButton } from '@/components/shared';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';
import { AlertCircle, Building2, DollarSign, Calendar, Star } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import dynamic from 'next/dynamic';
import EditCompanyDialog from '@/components/company/edit-company-dialog';
import AddEstablishmentDialog, { type NewEstablishment } from '@/components/company/add-establishment-dialog';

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

// Mock company ID for single company
const MOCK_COMPANY_ID = 1;

export default function CompanyProfilePage() {
  const router = useRouter();
  const { user } = useAuth();

  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [establishments, setEstablishments] = useState<CompanyEstablishment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<EstablishmentType | 'all'>('all');
  const [isEditCompanyOpen, setIsEditCompanyOpen] = useState(false);
  const [isAddEstablishmentOpen, setIsAddEstablishmentOpen] = useState(false);

  const handleSaveCompany = (updatedCompany: Partial<CompanyProfile>) => {
    if (!company) return;
    
    // Update local state with merged data
    setCompany({
      ...company,
      ...updatedCompany,
      contact: {
        ...company.contact,
        ...(updatedCompany.contact || {}),
      },
    });
  };

  const handleAddEstablishment = (newEstablishment: NewEstablishment) => {
    // In a real implementation, this would call an API endpoint
    console.log('New establishment:', newEstablishment);
  };

  // Fetch company data and establishments
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        const [companyData, establishmentsData] = await Promise.all([
          fetchCompanyById(MOCK_COMPANY_ID),
          fetchEstablishmentsByCompanyId(MOCK_COMPANY_ID),
        ]);

        setCompany(companyData);
        setEstablishments(establishmentsData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar los datos');
        console.error('Error fetching company data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Filter establishments by type
  const filteredEstablishments = selectedType === 'all' 
    ? establishments 
    : establishments.filter(est => est.type === selectedType);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-6 lg:py-8 max-w-7xl">
          <BackButton className="mb-6" />
          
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
          <BackButton className="mb-6" />
          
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
        <BackButton className="mb-6" />

        {/* Mobile Layout */}
        <div className="lg:hidden space-y-6">
          {/* Header */}
          <CompanyProfileHeader 
            company={company} 
            onEditCompany={() => setIsEditCompanyOpen(true)}
            onAddEstablishment={() => setIsAddEstablishmentOpen(true)}
          />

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
          {/* Header */}
          <CompanyProfileHeader 
            company={company}
            onEditCompany={() => setIsEditCompanyOpen(true)}
            onAddEstablishment={() => setIsAddEstablishmentOpen(true)}
          />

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

      {/* Dialogs */}
      {company && (
        <>
          <EditCompanyDialog
            company={company}
            open={isEditCompanyOpen}
            onOpenChange={setIsEditCompanyOpen}
            onSave={handleSaveCompany}
          />
          <AddEstablishmentDialog
            open={isAddEstablishmentOpen}
            onOpenChange={setIsAddEstablishmentOpen}
            onAdd={handleAddEstablishment}
          />
        </>
      )}
    </div>
  );
}
