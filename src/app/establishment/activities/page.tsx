'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert } from 'lucide-react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  Calendar,
  Users,
  DollarSign,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { activityService, type AppActivity } from '@/services/activityService';
import { authService } from '@/services/authService';
import { establishmentService } from '@/services/establishmentService';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/error-handler';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

export default function EstablishmentActivitiesPage() {
  const { user, isLoggedIn, token } = useAuth();
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [establishmentImage, setEstablishmentImage] = useState<string | null>(null);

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
        setActivities(activitiesData);
        
        // Fetch establishment images to use as activity images
        try {
          const images = await establishmentService.getImages(establishmentId);
          if (images && images.length > 0) {
            // Use the first image as the establishment image
            const firstImage = images[0];
            const imageUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'}/establishments/${establishmentId}/images/${firstImage.id}/file`;
            setEstablishmentImage(imageUrl);
          }
        } catch (imageError) {
          console.warn('Could not fetch establishment images:', imageError);
          // Continue without images - will use placeholder
        }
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
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="overflow-hidden shadow-sm">
                <div className="md:flex">
                  <Skeleton className="md:w-48 h-48 bg-gray-200 dark:bg-gray-600" />
                  <div className="flex-1 flex flex-col p-6">
                    <div className="flex-1 space-y-3">
                      <Skeleton className="h-6 w-3/4 bg-gray-200 dark:bg-gray-600" />
                      <Skeleton className="h-4 w-full bg-gray-200 dark:bg-gray-600" />
                      <Skeleton className="h-4 w-2/3 bg-gray-200 dark:bg-gray-600" />
                    </div>
                    <div className="flex gap-2 mt-4">
                      <Skeleton className="h-8 w-20 bg-gray-200 dark:bg-gray-600" />
                      <Skeleton className="h-8 w-24 bg-gray-200 dark:bg-gray-600" />
                      <Skeleton className="h-8 w-28 bg-gray-200 dark:bg-gray-600" />
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : activities.length === 0 ? (
          <Card className="py-12">
            <CardContent className="text-center">
              <div className="mb-4">
                <div className="mx-auto w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                  <Plus className="w-6 h-6 text-gray-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Aún no tienes actividades
                </h3>
                <p className="text-muted-foreground mb-4">
                  Crea tu primera actividad para comenzar a recibir reservas
                </p>
              </div>
              <Link href="/activity/create">
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  Crear mi primera actividad
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {activities.map((activity) => (
              <Card key={activity.id} className="overflow-hidden shadow-sm">
                <div className="absolute top-4 right-4 z-10">
                  {renderMockBadge()}
                </div>
                <div className="md:flex">
                  <div className="md:w-48 h-48 relative bg-muted">
                    <Image
                      src={establishmentImage || '/placeholder-400x600.svg'}
                      alt={activity.name}
                      fill
                      className="object-cover"
                    />
                  </div>

                  <div className="flex-1 flex flex-col">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <CardTitle>{activity.name}</CardTitle>
                          <CardDescription className="mt-1 break-words">
                            {activity.description && activity.description.length > 100 
                              ? `${activity.description.substring(0, 100)}...` 
                              : activity.description || 'Sin descripción'
                            }
                          </CardDescription>
                        </div>
                        <Badge variant="default">
                          Activa
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="flex-1 space-y-3">
                      <div className="flex items-center gap-4 flex-wrap text-sm">
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-4 w-4 text-muted-foreground" />
                          <span>{activity.price.toFixed(2)} USD</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span>20 personas max</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <span>{activity.reviews} reseñas</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          <span>{activity.rating}</span>
                        </div>
                      </div>
                    </CardContent>

                    <div className="px-6 pb-4 flex flex-wrap gap-2">
                      <Link href={`/activity/${activity.id}/edit`}>
                        <Button size="sm" variant="outline" className="gap-2">
                          <Edit2 className="h-4 w-4" />
                          Editar
                        </Button>
                      </Link>
                      <Link href={`/activity/${activity.id}`}>
                        <Button size="sm" variant="outline" className="gap-2">
                          <Eye className="h-4 w-4" />
                          Ver pública
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-2 text-destructive opacity-50 cursor-not-allowed"
                        disabled
                      >
                        <Trash2 className="h-4 w-4" />
                        Desactivar
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}

