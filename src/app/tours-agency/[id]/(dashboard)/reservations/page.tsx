'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  AlertCircle,
} from 'lucide-react';
import { useTourReservations } from '@/hooks/use-reservations';
import { establishmentService } from '@/services/establishmentService';
import TourCardList from '@/components/tour/tour-card-list';

export default function ToursAgencyReservationsPage() {
  const params = useParams();
  const agencyId = Number(params.id);
  const { token } = useAuth();
  const { tours, loading, error } = useTourReservations(agencyId);
  const [ownershipVerified, setOwnershipVerified] = useState(false);
  const [ownershipError, setOwnershipError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(true);

  // Verify ownership
  useEffect(() => {
    const verifyOwnership = async () => {
      if (!token || !agencyId) {
        setVerifying(false);
        return;
      }

      try {
        // Get current user (owner)
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setOwnershipError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          setVerifying(false);
          return;
        }

        // Get all tours agencies owned by this user
        const ownedAgencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
        
        // Verify that the agency belongs to this owner
        const ownsAgency = ownedAgencies.some(agency => agency.id === agencyId);
        
        if (!ownsAgency) {
          setOwnershipError('No tienes permiso para acceder a las reservas de esta agencia.');
          setOwnershipVerified(false);
        } else {
          setOwnershipVerified(true);
        }
      } catch (err) {
        console.error('Error verifying ownership:', err);
        setOwnershipError('Error al verificar permisos.');
        setOwnershipVerified(false);
      } finally {
        setVerifying(false);
      }
    };

    verifyOwnership();
  }, [token, agencyId]);

  if (verifying) {
    return (
      <RouteGuard requiredRole="company">
        <div className="container mx-auto py-8 px-4">
          <div className="flex items-center justify-center min-h-[400px]">
            <LoadingSpinner size="lg" />
          </div>
        </div>
      </RouteGuard>
    );
  }

  if (ownershipError || !ownershipVerified) {
    return (
      <RouteGuard requiredRole="company">
        <div className="container mx-auto py-8 px-4">
          <Card className="border-destructive">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-destructive">
                <AlertCircle className="h-5 w-5" />
                <p>{ownershipError || 'Acceso denegado'}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </RouteGuard>
    );
  }

  if (loading && tours.length === 0) {
    return (
      <RouteGuard requiredRole="company">
        <div className="container mx-auto py-8 px-4">
          <div className="flex items-center justify-center min-h-[400px]">
            <LoadingSpinner size="lg" />
          </div>
        </div>
      </RouteGuard>
    );
  }

  if (error) {
    return (
      <RouteGuard requiredRole="company">
        <div className="container mx-auto py-8 px-4">
          <Card className="border-destructive">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-destructive">
                <AlertCircle className="h-5 w-5" />
                <p>{error}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </RouteGuard>
    );
  }

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Reservas de Tours
          </h1>
          <p className="text-muted-foreground">
            Selecciona un tour para ver sus reservas
          </p>
        </div>

        {tours.length === 0 ? (
          <Card className="py-12">
            <CardContent className="text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">
                No hay tours disponibles
              </h3>
              <p className="text-muted-foreground">
                Crea un tour para comenzar a recibir reservas
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {tours.map((tour) => (
              <TourCardList
                key={tour.id}
                tour={{ 
                  id: tour.id, 
                  agency_id: tour.agency_id,
                  name: tour.title, 
                  description: tour.description
                }}
                images={tour.images}
                showEditButton={false}
                showDeleteButton={false}
                showSeeReservationsButton={true}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
