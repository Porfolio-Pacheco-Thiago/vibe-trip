'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Button } from '@/components/ui/button';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert, MessageSquare, Eye, Star } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { tourService, type AppTour } from '@/services/tourService';
import { tourMediaService } from '@/services/tourMediaService';
import { establishmentService } from '@/services/establishmentService';
import { getErrorMessage } from '@/lib/error-handler';
import TourImageCarousel from '@/components/tour/shared/tour-image-carousel';
import { ActivityListLoading, EmptyState } from '@/components/activities/shared/activity-loading-states';

interface TourWithImages extends AppTour {
  imageUrls: string[];
}

export default function ToursAgencyReviewsPage() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, isLoggedIn, token } = useAuth();
  const [tours, setTours] = useState<TourWithImages[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownershipVerified, setOwnershipVerified] = useState(false);

  useEffect(() => {
    const verifyOwnership = async () => {
      if (!isLoggedIn || user?.role !== 'company' || !token || !establishmentId) {
        return;
      }

      try {
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          return;
        }

        const ownedAgencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
        const ownsAgency = ownedAgencies.some(agency => agency.id === establishmentId);
        
        if (!ownsAgency) {
          setError('No tienes permiso para acceder a esta agencia. Solo el propietario puede ver las reseñas.');
          setOwnershipVerified(false);
        } else {
          setOwnershipVerified(true);
        }
      } catch (err) {
        console.error('Error verifying ownership:', err);
        setError('Error al verificar permisos.');
        setOwnershipVerified(false);
      }
    };

    verifyOwnership();
  }, [isLoggedIn, user?.role, token, establishmentId]);

  useEffect(() => {
    const fetchTours = async () => {
      if (!isLoggedIn || user?.role !== 'company' || !token || !establishmentId || !ownershipVerified) {
        return;
      }

      try {
        setLoading(true);
        setError(null);
        
        const toursData = await tourService.fetchAgencyAppTours(establishmentId);
        
        const toursWithImages = await Promise.all(
          toursData.map(async (tour) => {
            try {
              const images = await tourMediaService.getImages(tour.id);
              const imageUrls = images.map((img) =>
                tourMediaService.getImageFileUrl(tour.id, img.id)
              );
              return {
                ...tour,
                imageUrls: imageUrls.length > 0 ? imageUrls : [],
              } as TourWithImages;
            } catch (imageError) {
              console.warn(`Could not fetch images for tour ${tour.id}:`, imageError);
              return {
                ...tour,
                imageUrls: [],
              } as TourWithImages;
            }
          })
        );
        
        setTours(toursWithImages);
      } catch (error) {
        console.error('Error fetching tours:', error);
        setError(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    };

    fetchTours();
  }, [isLoggedIn, user?.role, token, establishmentId, ownershipVerified]);

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        {error && (
          <div className="mb-6">
            <Alert variant="destructive" appearance="light" close={true} onClose={() => setError(null)}>
              <AlertIcon>
                <CircleAlert />
              </AlertIcon>
              <AlertContent>
                <AlertTitle>Error al cargar tours</AlertTitle>
                <p className="text-sm mt-1">{error}</p>
              </AlertContent>
            </Alert>
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Reseñas de Tours
            </h1>
            <p className="text-muted-foreground">
              Selecciona un tour para ver sus reseñas.
            </p>
          </div>
        </div>

        {loading ? (
          <ActivityListLoading viewMode="list" count={3} />
        ) : tours.length === 0 ? (
          <EmptyState
            title="Aún no hay tours"
            description="Crea tu primer tour para comenzar a recibir reseñas"
            icon={<MessageSquare className="w-6 h-6 text-gray-400" />}
          />
        ) : (
          <div className="space-y-4">
            {tours.map((tour) => (
              <div
                key={tour.id}
                className="group flex gap-4 rounded-xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg"
              >
                <div className="flex-shrink-0 w-40 h-32">
                  <TourImageCarousel
                    images={tour.imageUrls}
                    tourName={tour.name}
                    tourId={tour.id}
                    size="small"
                    showViewMore={true}
                    showNavigation={true}
                  />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="mb-2 font-semibold text-lg text-foreground">
                      {tour.name}
                    </h3>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {tour.description || 'Sin descripción disponible'}
                    </p>
                  </div>

                  <div className="flex gap-2 mt-4">
                    <Link href={`/tour/${tour.id}`}>
                      <Button size="sm" variant="outline" className="gap-2">
                        <Eye className="h-4 w-4" />
                        Ver pública
                      </Button>
                    </Link>
                    <Link href={`/tours-agency/${establishmentId}/reviews/${tour.id}`}>
                      <Button size="sm" variant="outline" className="gap-2">
                        <MessageSquare className="h-4 w-4" />
                        Ver Reseñas
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
