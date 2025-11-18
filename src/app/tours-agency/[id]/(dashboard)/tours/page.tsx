'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Button } from '@/components/ui/button';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { tourService, type AppTour } from '@/services/tourService';
import { tourMediaService } from '@/services/tourMediaService';
import { establishmentService } from '@/services/establishmentService';
import { getErrorMessage } from '@/lib/error-handler';
import TourCardList from '@/components/tour/tour-card-list';
import { ActivityListLoading, EmptyState } from '@/components/activities/shared/activity-loading-states';

// Extended type to include image URLs
interface TourWithImages extends AppTour {
  imageUrls: string[];
}

export default function ToursAgencyToursPage() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, isLoggedIn, token } = useAuth();
  const [tours, setTours] = useState<TourWithImages[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownershipVerified, setOwnershipVerified] = useState(false);

  // Verify ownership
  useEffect(() => {
    const verifyOwnership = async () => {
      if (!isLoggedIn || user?.role !== 'company' || !token || !establishmentId) {
        return;
      }

      try {
        // Get current user (owner)
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          return;
        }

        // Get all tours agencies owned by this user
        const ownedAgencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
        
        // Verify that the agency belongs to this owner
        const ownsAgency = ownedAgencies.some(agency => agency.id === establishmentId);
        
        if (!ownsAgency) {
          setError('No tienes permiso para acceder a esta agencia. Solo el propietario puede ver sus tours.');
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

  // Fetch tours when component mounts
  useEffect(() => {
    const fetchTours = async () => {
      if (!isLoggedIn || user?.role !== 'company' || !token || !establishmentId || !ownershipVerified) {
        return;
      }

      try {
        setLoading(true);
        setError(null);
        
        const toursData = await tourService.fetchAgencyAppTours(establishmentId);
        
        // Fetch images for each tour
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
        {/* Alerta de error arriba */}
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
              Gestionar Tours
            </h1>
            <p className="text-muted-foreground">
              Gestiona todos los tours de tu agencia.
            </p>
          </div>
          <Link href={`/tour/create?agencyId=${establishmentId}`}>
            <Button className="gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600">
              <Plus className="h-4 w-4" />
              Crear Tour
            </Button>
          </Link>
        </div>

        {loading ? (
          <ActivityListLoading viewMode="list" count={3} />
        ) : tours.length === 0 ? (
          <EmptyState
            title="Aún no hay tours"
            description="Crea tu primer tour para comenzar a recibir reservas"
            icon={<Plus className="w-6 h-6 text-gray-400" />}
          />
        ) : (
          <div className="space-y-4">
            {tours.map((tour) => (
              <TourCardList
                key={tour.id}
                tour={tour}
                images={tour.imageUrls}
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
