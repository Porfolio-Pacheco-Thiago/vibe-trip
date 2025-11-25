'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { establishmentService } from '@/services/establishmentService';
import { getErrorMessage } from '@/lib/error-handler';
import ReviewList from '@/components/reviews/review-list';

export default function RestaurantReviewsPage() {
  const params = useParams();
  const restaurantId = Number(params.id);
  const { user, isLoggedIn, token } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [ownershipVerified, setOwnershipVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifyOwnership = async () => {
      if (!isLoggedIn || user?.role !== 'company' || !token || !restaurantId) {
        return;
      }

      try {
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          return;
        }

        const ownedRestaurants = await establishmentService.getOwnerRestaurants(currentUser.id);
        const ownsRestaurant = ownedRestaurants.some(restaurant => restaurant.id === restaurantId);
        
        if (!ownsRestaurant) {
          setError('No tienes permiso para acceder a este restaurante. Solo el propietario puede ver las reseñas.');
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
  }, [isLoggedIn, user?.role, token, restaurantId]);

  useEffect(() => {
    const fetchRestaurantName = async () => {
      if (!restaurantId || !token || !ownershipVerified) {
        return;
      }

      try {
        setLoading(true);
        const restaurantData = await establishmentService.getRestaurant(restaurantId, token);
        setRestaurantName(restaurantData.title || 'Restaurante');
      } catch (err) {
        console.error('Error fetching restaurant:', err);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    fetchRestaurantName();
  }, [restaurantId, token, ownershipVerified]);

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
                <AlertTitle>Error</AlertTitle>
                <p className="text-sm mt-1">{error}</p>
              </AlertContent>
            </Alert>
          </div>
        )}

        {!loading && ownershipVerified && (
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Reseñas de {restaurantName}
            </h1>
            <p className="text-muted-foreground">
              Gestiona las reseñas de tu restaurante
            </p>
          </div>
        )}

        {ownershipVerified && (
          <ReviewList
            entityId={restaurantId}
            isTour={false}
            showDeleteButton={false}
            isEstablishmentOwner={true}
          />
        )}
      </div>
    </RouteGuard>
  );
}
