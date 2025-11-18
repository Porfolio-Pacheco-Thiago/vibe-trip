'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { TriangleAlert, ArrowLeft } from 'lucide-react';
import { RouteGuard } from '@/components/auth/route-guard';
import { useAuth } from '@/contexts/auth-context';
import TourForm from '@/components/tour/tour-form';
import { PageLoading, BackButton } from '@/components/shared';
import { Alert, AlertIcon, AlertTitle, AlertDescription } from '@/components/ui/alert-1';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { tourService, type AppTour } from '@/services/tourService';
import { establishmentService } from '@/services/establishmentService';

interface EditTourPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Edit Tour Page
 * Allows tours agencies to edit their own tours with ownership verification
 */
export default function EditTourPage({ params }: EditTourPageProps) {
  const router = useRouter();
  const { token } = useAuth();
  const [tourId, setTourId] = useState<number | null>(null);
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);
  const [tour, setTour] = useState<AppTour | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownershipVerified, setOwnershipVerified] = useState(false);

  // Resolve params
  useEffect(() => {
    const resolveParams = async () => {
      const resolvedParams = await params;
      const id = Number.parseInt(resolvedParams.id);
      setTourId(isNaN(id) ? null : id);
    };
    resolveParams();
  }, [params]);

  // Fetch tour and verify ownership
  useEffect(() => {
    const fetchTour = async () => {
      if (!tourId || !token) return;

      try {
        setLoading(true);
        setError(null);

        // Fetch the tour
        const tourData = await tourService.fetchAppTourById(tourId);
        setTour(tourData);

        // Get current user (owner)
        const profile = await establishmentService.getCurrentUser(token);
        if (!profile?.id) {
          setError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          return;
        }

        // Get all tours agencies owned by this user
        const ownedAgencies = await establishmentService.getOwnerToursAgencies(profile.id);
        
        // Verify that the tour's agency belongs to this owner
        const ownsAgency = ownedAgencies.some(agency => agency.id === tourData.agency_id);
        
        if (!ownsAgency) {
          setError('No tienes permiso para editar este tour. Solo el propietario de la agencia puede modificarlo.');
          setOwnershipVerified(false);
        } else {
          // Set the agency ID for navigation purposes
          setEstablishmentId(tourData.agency_id);
          setOwnershipVerified(true);
        }
      } catch (err) {
        console.error('Error fetching tour:', err);
        setError(err instanceof Error ? err.message : 'Error al cargar el tour');
        setOwnershipVerified(false);
      } finally {
        setLoading(false);
      }
    };

    fetchTour();
  }, [tourId, token]);

  const handleGoBack = () => {
    router.back();
  };

  // Loading state
  if (loading || tourId === null) {
    return (
      <RouteGuard requiredRole="company">
        <PageLoading message="Cargando tour..." size="md" />
      </RouteGuard>
    );
  }

  // Error state (access denied or ownership verification failed)
  if (error && !ownershipVerified) {
    return (
      <RouteGuard requiredRole="company">
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <div className="max-w-md w-full">
            <Alert variant="destructive" appearance="light" close={true}>
              <AlertIcon>
                <TriangleAlert />
              </AlertIcon>
              <div className="flex-1">
                <AlertTitle>Acceso Denegado</AlertTitle>
                <AlertDescription className="mt-1">{error}</AlertDescription>
              </div>
            </Alert>
            <div className="flex gap-4 mt-6">
              {establishmentId ? (
                <Link href={`/tours-agency/${establishmentId}/tours`} className="flex-1">
                  <Button className="w-full gap-2">
                    <ArrowLeft className="w-4 h-4" />
                    Ir a Mis Tours
                  </Button>
                </Link>
              ) : (
                <Link href="/company" className="flex-1">
                  <Button className="w-full gap-2">
                    <ArrowLeft className="w-4 h-4" />
                    Volver al Inicio
                  </Button>
                </Link>
              )}
              <BackButton 
                to={handleGoBack} 
                label="Volver"
                variant="ghost"
                className="flex-1"
              />
            </div>
          </div>
        </div>
      </RouteGuard>
    );
  }

  // Invalid state (no tour or token)
  if (!tour || !token || !tourId || !ownershipVerified) {
    notFound();
  }

  // Success state - render the form
  return (
    <RouteGuard requiredRole="company">
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8 max-w-3xl">
          {/* Back Button */}
          <BackButton className="mb-8" />

          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-extrabold text-primary mb-2">
              Editar Tour
            </h1>
            <p className="text-lg text-muted-foreground">
              Modifica los detalles de tu tour en VibeTrip
            </p>
          </div>

          {/* Form Container */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
            <TourForm 
              token={token} 
              initialData={tour}
              tourId={tourId}
              onSuccess={() => {
                // Redirect to tours list
                if (establishmentId) {
                  router.push(`/tours-agency/${establishmentId}/tours`);
                } else {
                  router.push('/company');
                }
              }}
            />
          </div>
        </div>
      </main>
    </RouteGuard>
  );
}
