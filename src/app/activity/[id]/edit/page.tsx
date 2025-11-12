'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { TriangleAlert, ArrowLeft } from 'lucide-react';
import { RouteGuard } from '@/components/auth/route-guard';
import { useAuth } from '@/contexts/auth-context';
import { useActivityOwnership } from '@/hooks/use-activity-ownership';
// import ActivityForm from '@/components/activities/activity-form'; // TODO: Create this component
import { PageLoading, BackButton } from '@/components/shared';
import { Alert, AlertIcon, AlertTitle, AlertDescription } from '@/components/ui/alert-1';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { authService } from '@/services/authService';
import { getEstablishmentRoute } from '@/lib/establishment-routes';
import { establishmentService } from '@/services/establishmentService';

interface EditActivityPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Edit Activity Page
 * Allows establishments to edit their own activities with ownership verification
 */
export default function EditActivityPage({ params }: EditActivityPageProps) {
  const router = useRouter();
  const { token } = useAuth();
  const [activityId, setActivityId] = useState<number | null>(null);
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);
  const [establishmentType, setEstablishmentType] = useState<'restaurant' | 'tours_agency' | null>(null);

  // Resolve params
  useEffect(() => {
    const resolveParams = async () => {
      const resolvedParams = await params;
      const id = Number.parseInt(resolvedParams.id);
      setActivityId(isNaN(id) ? null : id);
    };
    resolveParams();
  }, [params]);

  // Fetch establishment ID and type
  useEffect(() => {
    const fetchEstablishmentData = async () => {
      if (token) {
        try {
          const profile = await establishmentService.getCurrentUser(token);
          setEstablishmentId(profile?.id || null);
          // Normalize type
          if (profile.type === 'restaurant' || profile.type === 'tours_agency') {
            setEstablishmentType(profile.type);
          }
        } catch (error) {
          console.error('Error fetching establishment data:', error);
        }
      }
    };
    fetchEstablishmentData();
  }, [token]);

  // Use ownership hook for verification and data loading
  const { activity, loading, error, ownershipVerified } = useActivityOwnership({
    activityId: activityId ?? 0,
    requireOwnership: true,
  });

  const handleGoBack = () => {
    router.back();
  };

  // Loading state
  if (loading || activityId === null) {
    return (
      <RouteGuard requiredRole="company">
        <PageLoading message="Cargando actividad..." size="md" />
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
              {establishmentId && establishmentType ? (
                <Link href={getEstablishmentRoute(establishmentId, establishmentType, '/activities')} className="flex-1">
                  <Button className="w-full gap-2">
                    <ArrowLeft className="w-4 h-4" />
                    Ir a Mis Actividades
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

  // Invalid state (no activity or token)
  if (!activity || !token || !activityId || !ownershipVerified) {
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
              Editar Actividad
            </h1>
            <p className="text-lg text-muted-foreground">
              Modifica los detalles de tu actividad en VibeTrip
            </p>
          </div>

          {/* Form Container */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
            {/* TODO: Implement ActivityForm component */}
            <Alert variant="warning">
              <AlertIcon>
                <TriangleAlert className="h-4 w-4" />
              </AlertIcon>
              <AlertTitle>Componente en desarrollo</AlertTitle>
              <AlertDescription>
                El formulario de edición de actividades está en desarrollo.
                Por favor, usa la página de edición del establecimiento.
              </AlertDescription>
            </Alert>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => router.back()}>
                Volver
              </Button>
              {establishmentId && establishmentType && (
                <Button 
                  variant="outline"
                  onClick={() => router.push(getEstablishmentRoute(establishmentId, establishmentType, '/activities'))}
                >
                  Ir a Actividades
                </Button>
              )}
            </div>
            {/* <ActivityForm 
              token={token} 
              initialData={activity}
              activityId={activityId}
              onSuccess={() => {
                if (establishmentId && establishmentType) {
                  router.push(getEstablishmentRoute(establishmentId, establishmentType, '/activities'));
                } else {
                  router.push('/company');
                }
              }}
            /> */}
          </div>
        </div>
      </main>
    </RouteGuard>
  );
}
