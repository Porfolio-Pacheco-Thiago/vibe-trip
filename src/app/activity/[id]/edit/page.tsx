'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notFound } from 'next/navigation';
import { TriangleAlert } from 'lucide-react';
import ActivityForm from '@/components/activities/activity-form';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Alert, AlertIcon, AlertTitle, AlertDescription } from '@/components/ui/alert-1';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/error-handler';
import { activityService, type AppActivity } from '@/services/activityService';

interface EditActivityPageProps {
  params: Promise<{ id: string }>;
}

export default function EditActivityPage({ params }: EditActivityPageProps) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<AppActivity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activityId, setActivityId] = useState<number | null>(null);

  useEffect(() => {
    const initializePage = async () => {
      try {
        // Verificar autenticación
        const storedToken = localStorage.getItem('access_token');
        if (!storedToken) {
          router.push('/auth/login?redirect=/activity/[id]/edit');
          return;
        }

        setToken(storedToken);

        // Obtener el ID de la actividad
        const resolvedParams = await params;
        const id = Number.parseInt(resolvedParams.id);
        
        if (isNaN(id)) {
          setError('ID de actividad inválido');
          setLoading(false);
          return;
        }

        setActivityId(id);

        // Cargar datos de la actividad
        const activityData = await activityService.fetchAppActivityById(id);
        setActivity(activityData);
      } catch (err) {
        console.error('Error al cargar actividad:', err);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    initializePage();
  }, [router, params]);

  const handleRetry = () => {
    setError(null);
    setLoading(true);
    // Recargar la página para reintentar
    window.location.reload();
  };

  const handleGoBack = () => {
    router.back();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <LoadingSpinner size="md" color="#30CFCF" showText text="Cargando actividad..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <Alert variant="destructive" appearance="light" close={true}>
            <AlertIcon>
              <TriangleAlert />
            </AlertIcon>
            <div className="flex-1">
              <AlertTitle>Error al cargar la actividad</AlertTitle>
              <AlertDescription className="mt-1">{error}</AlertDescription>
            </div>
          </Alert>
          <div className="flex gap-4 mt-6">
            <Button onClick={handleRetry} className="flex-1">
              Reintentar
            </Button>
            <Button variant="outline" onClick={handleGoBack} className="flex-1">
              Volver
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!activity || !token || !activityId) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-extrabold text-primary mb-2">
            Editar Actividad
          </h1>
          <p className="text-lg text-muted-foreground">
            Modifica los detalles de tu actividad en VibeTrip
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
          <ActivityForm 
            token={token} 
            initialData={activity}
            activityId={activityId}
            onSuccess={(updatedActivity) => {
              router.push(`/activity/${updatedActivity.id}`);
            }}
          />
        </div>
      </div>
    </main>
  );
}
