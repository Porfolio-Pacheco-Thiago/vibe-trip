'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import type { CompanyProfile } from '@/types/company';
import { ownerService, type OwnerOut } from '@/services/ownerService';
import { establishmentService } from '@/services/establishmentService';
import { BackButton } from '@/components/shared';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  AlertCircle, 
  Building2, 
  Mail, 
  Phone, 
  MapPin, 
  Globe, 
  Pencil,
  DollarSign,
  Calendar,
  Star,
  Settings
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import EditCompanyDialog from '@/components/company/edit-company-dialog';

/**
 * Convierte datos de OwnerOut (backend) a CompanyProfile (frontend)
 */
const mapOwnerToCompany = (owner: OwnerOut): CompanyProfile => {
  return {
    id: owner.id,
    name: owner.name || 'Empresa sin nombre',
    logo: owner.profile_picture_url || '',
    description: owner.description || undefined,
    contact: {
      email: owner.contact_email || owner.email,
      phone: owner.contact_phone || 'No especificado',
      address: owner.formatted_address || 'Dirección no especificada',
      website: owner.website || undefined,
    },
    establishmentIds: [], // No necesitamos establishments en esta página
    metrics: {
      totalRevenue: 0,
      totalBookings: 0,
      averageRating: 0,
    },
  };
};

export default function CompanyProfilePage() {
  const router = useRouter();
  const { user, isLoggedIn, loading: authLoading, token } = useAuth();
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [establishmentsCount, setEstablishmentsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  // Protección de ruta
  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push('/auth/login');
    } else if (!authLoading && user?.role !== 'company') {
      router.push('/');
    }
  }, [isLoggedIn, user, router, authLoading]);

  // Cargar datos de la empresa
  useEffect(() => {
    const fetchCompanyData = async () => {
      if (!token || !isLoggedIn || user?.role !== 'company') return;

      try {
        setLoading(true);
        setError(null);

        // Obtener datos del owner actual
        const ownerData = await ownerService.getCurrentOwner(token);
        const mappedCompany = mapOwnerToCompany(ownerData);
        
        setCompany(mappedCompany);

        // Cargar restaurantes y agencias de tours del owner actual usando endpoints específicos del owner
        const [restaurants, toursAgencies] = await Promise.all([
          establishmentService.listRestaurants(token, ownerData.id).catch(() => []),
          establishmentService.listToursAgencies(token, ownerData.id).catch(() => [])
        ]);

        console.log('✅ Restaurants loaded from /restaurants/owner/{owner_id}:', restaurants.length);
        console.log('✅ Tours agencies loaded from /tours-agencies/owner/{owner_id}:', toursAgencies.length);
        console.log('✅ Total establishments (sum):', restaurants.length + toursAgencies.length);

        // Calcular el total de establecimientos
        const totalCount = restaurants.length + toursAgencies.length;
        setEstablishmentsCount(totalCount);
      } catch (err) {
        console.error('❌ Error fetching company data:', err);
        setError(err instanceof Error ? err.message : 'Error al cargar los datos de la empresa');
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchCompanyData();
    }
  }, [token, isLoggedIn, user, authLoading]);

  /**
   * Maneja el guardado de cambios en la información de la empresa
   */
  const handleSaveCompany = async (updatedCompany: Partial<CompanyProfile> & { logoFile?: File }) => {
    if (!company || !token) return;

    try {
      // Preparar datos para enviar al backend
      const updateData: Parameters<typeof ownerService.updateOwner>[1] = {
        name: updatedCompany.name,
        contact_phone: updatedCompany.contact?.phone,
        contact_email: updatedCompany.contact?.email,
        website: updatedCompany.contact?.website,
        description: updatedCompany.description,
        profile_picture: updatedCompany.logoFile, // Pasar el File object si existe
      };
      
      const updatedOwner = await ownerService.updateOwner(company.id, updateData, token);
      
      // Actualizar estado local con los nuevos datos
      const mappedCompany = mapOwnerToCompany(updatedOwner);
      setCompany(mappedCompany);

      console.log('✅ Company updated successfully');
    } catch (error) {
      console.error('❌ Error saving company:', error);
      throw error; // Re-throw para que el dialog lo maneje
    }
  };

  // Loading state
  if (authLoading || loading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <BackButton />
        <Card className="p-8 border-destructive/50 bg-destructive/5">
          <div className="flex items-center gap-3 text-destructive">
            <AlertCircle className="w-6 h-6" />
            <div>
              <h2 className="text-lg font-semibold">Error al cargar datos</h2>
              <p className="text-sm">{error}</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // No data state
  if (!company) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <div className="container mx-auto px-4 py-8 max-w-6xl space-y-8 animate-fadeIn">
        <BackButton />
        
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Mi Empresa
            </h1>
            <p className="text-muted-foreground mt-2">
              Gestiona la información y configuración de tu empresa
            </p>
          </div>
          <Button
            onClick={() => setEditDialogOpen(true)}
            size="lg"
            className="gap-2 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg hover:shadow-xl transition-all"
          >
            <Pencil className="w-4 h-4" />
            Editar Información
          </Button>
        </div>

        {/* Company Profile Card */}
        <Card className="overflow-hidden border-border/50 shadow-xl">
          <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-8 lg:p-10">
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Logo Section */}
              <div className="flex-shrink-0">
                <div className="relative w-32 h-32 lg:w-40 lg:h-40 rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 to-primary/10 shadow-xl flex items-center justify-center ring-4 ring-background">
                  {company.logo && company.logo.trim() !== '' && (company.logo.startsWith('http://') || company.logo.startsWith('https://')) ? (
                    <Image
                      src={company.logo}
                      alt={`${company.name} logo`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 1024px) 128px, 160px"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                      }}
                    />
                  ) : (
                    <Building2 className="w-16 h-16 lg:w-20 lg:h-20 text-primary/60" />
                  )}
                </div>
              </div>

              {/* Company Info */}
              <div className="flex-1 space-y-6">
                <div>
                  <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
                    {company.name}
                  </h2>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Building2 className="w-4 h-4" />
                    <span className="text-sm">Empresa verificada</span>
                  </div>
                </div>

                {company.description && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Descripción
                    </h3>
                    <p className="text-foreground/90 leading-relaxed text-base">
                      {company.description}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Contact Information Grid */}
          <div className="p-8 lg:p-10 bg-background">
            <h3 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              Información de Contacto
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Email */}
              <div className="group">
                <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors border border-border/50">
                  <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Mail className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Email
                    </p>
                    <a 
                      href={`mailto:${company.contact.email}`}
                      className="text-foreground hover:text-primary transition-colors font-medium truncate block"
                    >
                      {company.contact.email}
                    </a>
                  </div>
                </div>
              </div>

              {/* Phone */}
              <div className="group">
                <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors border border-border/50">
                  <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Phone className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Teléfono
                    </p>
                    <a 
                      href={`tel:${company.contact.phone}`}
                      className="text-foreground hover:text-primary transition-colors font-medium truncate block"
                    >
                      {company.contact.phone}
                    </a>
                  </div>
                </div>
              </div>

              {/* Address */}
              <div className="group">
                <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors border border-border/50">
                  <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <MapPin className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Dirección
                    </p>
                    <p className="text-foreground font-medium">
                      {company.contact.address}
                    </p>
                  </div>
                </div>
              </div>

              {/* Website */}
              {company.contact.website && (
                <div className="group">
                  <div className="flex items-start gap-4 p-4 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors border border-border/50">
                    <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                      <Globe className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        Sitio Web
                      </p>
                      <a 
                        href={company.contact.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-foreground hover:text-primary transition-colors font-medium truncate block"
                      >
                        {company.contact.website.replace(/^https?:\/\//, '')}
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Statistics Section */}
          <div className="p-8 lg:p-10 bg-muted/20 border-t border-border/50">
            <h3 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-primary" />
              Estadísticas
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-6 rounded-xl bg-gradient-to-br from-cyan-500/10 to-teal-500/10 border border-cyan-500/20">
                <DollarSign className="w-8 h-8 text-cyan-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-foreground mb-1">
                  ${company.metrics.totalRevenue.toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground">Ingresos Totales</p>
              </div>
              
              <div className="text-center p-6 rounded-xl bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20">
                <Calendar className="w-8 h-8 text-blue-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-foreground mb-1">
                  {company.metrics.totalBookings}
                </p>
                <p className="text-sm text-muted-foreground">Reservaciones</p>
              </div>
              
              <div className="text-center p-6 rounded-xl bg-gradient-to-br from-yellow-500/10 to-orange-500/10 border border-yellow-500/20">
                <Star className="w-8 h-8 text-yellow-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-foreground mb-1">
                  {company.metrics.averageRating.toFixed(1)}
                </p>
                <p className="text-sm text-muted-foreground">Calificación Promedio</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-border/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground">Establecimientos</h4>
                <p className="text-sm text-muted-foreground">
                  {establishmentsCount} establecimiento{establishmentsCount !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer border-border/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Settings className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground">Configuración</h4>
                <p className="text-sm text-muted-foreground">
                  Gestiona tu cuenta y preferencias
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Edit Company Dialog */}
      <EditCompanyDialog
        company={company}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSave={handleSaveCompany}
      />
    </div>
  );
}
