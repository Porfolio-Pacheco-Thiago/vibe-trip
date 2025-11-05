'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Button } from '@/components/ui/button';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { activityService, type AppActivity } from '@/services/activityService';
import { authService } from '@/services/authService';
import { activityMediaService } from '@/services/activityMediaService';
import { getErrorMessage } from '@/lib/error-handler';
import ActivityCardList from '@/components/activities/activity-card-list';
import { ActivityListLoading, EmptyState } from '@/components/activities/shared/activity-loading-states';

// Extended type to include image URLs
interface ActivityWithImages extends AppActivity {
  imageUrls: string[];
}

export default function EstablishmentActivitiesPage() {
  const { user, isLoggedIn, token } = useAuth();
  const [activities, setActivities] = useState<ActivityWithImages[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch activities when component mounts
  useEffect(() => {
    const fetchActivities = async () => {
      if (!isLoggedIn || user?.role !== 'establishment') {
        return;
      }

      try {
        setLoading(true);
        setError(null);
        
        // Use token from auth context
        if (!token) {
          throw new Error('No se encontró el token de autenticación');
        }
        
        // Get establishment ID from user profile
        const profile = await authService.getCurrentProfile(token);
        const establishmentId = (profile as any)?.id;
        
        if (!establishmentId) {
          throw new Error('No se pudo obtener el ID del establecimiento');
        }
        
        const activitiesData = await activityService.fetchEstablishmentAppActivities(establishmentId, token);
        
        // Fetch images for each activity
        const activitiesWithImages = await Promise.all(
          activitiesData.map(async (activity) => {
            try {
              const images = await activityMediaService.getImages(activity.id);
              const imageUrls = images.map((img) =>
                activityMediaService.getImageFileUrl(activity.id, img.id)
              );
              return {
                ...activity,
                imageUrls: imageUrls.length > 0 ? imageUrls : [],
              } as ActivityWithImages;
            } catch (imageError) {
              console.warn(`Could not fetch images for activity ${activity.id}:`, imageError);
              return {
                ...activity,
                imageUrls: [],
              } as ActivityWithImages;
            }
          })
        );
        
        setActivities(activitiesWithImages);
      } catch (error) {
        console.error('Error fetching activities:', error);
        setError(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    };

    if (isLoggedIn && user?.role === 'establishment' && token) {
      fetchActivities();
    }
  }, [isLoggedIn, user?.role, token]);

  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        {/* Alerta de error arriba */}
        {error && (
          <div className="mb-6">
            <Alert variant="destructive" appearance="light" close={true} onClose={() => setError(null)}>
              <AlertIcon>
                <CircleAlert />
              </AlertIcon>
              <AlertContent>
                <AlertTitle>Error al cargar actividades</AlertTitle>
                <p className="text-sm mt-1">{error}</p>
              </AlertContent>
            </Alert>
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Mis Actividades
            </h1>
            <p className="text-muted-foreground">
              Gestiona todas las actividades de tu establecimiento.
            </p>
          </div>
          <Link href="/activity/create">
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Crear actividad
            </Button>
          </Link>
        </div>

        {loading ? (
          <ActivityListLoading viewMode="list" count={3} />
        ) : activities.length === 0 ? (
          <EmptyState
            title="Aún no tienes actividades"
            description="Crea tu primera actividad para comenzar a recibir reservas"
            actionLabel="Crear mi primera actividad"
            actionHref="/activity/create"
            icon={<Plus className="w-6 h-6 text-gray-400" />}
          />
        ) : (
          <div className="space-y-4">
            {activities.map((activity) => (
              <ActivityCardList
                key={activity.id}
                activity={activity}
                images={activity.imageUrls}
                showEditButton={true}
                showDeleteButton={true}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}

