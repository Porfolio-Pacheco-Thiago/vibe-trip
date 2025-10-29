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

import { Badge } from '@/components/ui/badge';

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
        setError(error instanceof Error ? error.message : 'Error al cargar actividades');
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
        ) : error ? (
          <Card className="py-12">
            <CardContent className="text-center">
              <div className="mb-4">
                <div className="mx-auto w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Error al cargar actividades
                </h3>
                <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
              </div>
              <Button 
                variant="outline" 
                onClick={() => window.location.reload()}
                className="gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Reintentar
              </Button>
            </CardContent>
          </Card>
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

