'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { TriangleAlert, ArrowLeft } from 'lucide-react';
import { RouteGuard } from '@/components/auth/route-guard';
import { useAuth } from '@/contexts/auth-context';
import { useActivityOwnership } from '@/hooks/use-activity-ownership';
import ActivityForm from '@/components/activities/activity-form';
import ActivityFormPageLayout from '@/components/activities/activity-form-page-layout';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Alert, AlertIcon, AlertTitle, AlertDescription } from '@/components/ui/alert-1';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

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

  // Resolve params
  useEffect(() => {
    const resolveParams = async () => {
      const resolvedParams = await params;
      const id = Number.parseInt(resolvedParams.id);
      setActivityId(isNaN(id) ? null : id);
    };
    resolveParams();
  }, [params]);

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
      <RouteGuard requiredRole="establishment">
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <LoadingSpinner size="md" color="#30CFCF" showText text="Cargando actividad..." />
          </div>
        </div>
      </RouteGuard>
    );
  }

  // Error state (access denied or ownership verification failed)
  if (error && !ownershipVerified) {
    return (
      <RouteGuard requiredRole="establishment">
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
              <Link href="/establishment/activities" className="flex-1">
                <Button className="w-full gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  Ir a Mis Actividades
                </Button>
              </Link>
              <Button variant="outline" onClick={handleGoBack} className="flex-1">
                Volver
              </Button>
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
    <RouteGuard requiredRole="establishment">
      <ActivityFormPageLayout
        title="Editar Actividad"
        subtitle="Modifica los detalles de tu actividad en VibeTrip"
        showBackButton={true}
        backButtonHref="/establishment/activities"
        backButtonLabel="Volver a Mis Actividades"
      >
        <ActivityForm 
          token={token} 
          initialData={activity}
          activityId={activityId}
          onSuccess={() => {
            router.push('/establishment/activities');
          }}
        />
      </ActivityFormPageLayout>
    </RouteGuard>
  );
}
