'use client';

import { useParams } from 'next/navigation';
import { RouteGuard } from '@/components/auth/route-guard';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import { BackButton } from '@/components/shared';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { AlertCircle } from 'lucide-react';
import { reservationService, TourReservationOut } from '@/services/reservationService';
import { tourService } from '@/services/tourService';
import { establishmentService } from '@/services/establishmentService';
import { toast } from '@/hooks/use-toast';
import ReservationCard from '@/components/booking/booking-card';
import BookingFilter, { BookingFilterType } from '@/components/booking/booking-filter';

export default function TourReservationsDetailPage() {
  const params = useParams();
  const agencyId = Number(params.id);
  const tourId = Number(params.tourId);
  const { token } = useAuth();
  
  const [reservations, setReservations] = useState<TourReservationOut[]>([]);
  const [tourTitle, setTourTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<BookingFilterType>('active');
  const [ownershipVerified, setOwnershipVerified] = useState(false);

  // Verify ownership
  useEffect(() => {
    const verifyOwnership = async () => {
      if (!token || !agencyId || !tourId) {
        return;
      }

      try {
        // Get current user (owner)
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          setLoading(false);
          return;
        }

        // Get all tours agencies owned by this user
        const ownedAgencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
        
        // Verify that the agency belongs to this owner
        const ownsAgency = ownedAgencies.some(agency => agency.id === agencyId);
        
        if (!ownsAgency) {
          setError('No tienes permiso para acceder a las reservas de esta agencia.');
          setOwnershipVerified(false);
          setLoading(false);
          return;
        }

        // Verify that the tour belongs to this agency
        const tour = await tourService.getTourById(tourId);
        if (tour.agency_id !== agencyId) {
          setError('Este tour no pertenece a la agencia especificada.');
          setOwnershipVerified(false);
          setLoading(false);
          return;
        }

        setOwnershipVerified(true);
      } catch (err) {
        console.error('Error verifying ownership:', err);
        setError('Error al verificar permisos.');
        setOwnershipVerified(false);
        setLoading(false);
      }
    };

    verifyOwnership();
  }, [token, agencyId, tourId]);

  const fetchData = useCallback(async () => {
    if (!token || !ownershipVerified) {
      setError('No authentication token available or ownership not verified');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch tour details
      const tour = await tourService.getTourById(tourId);
      setTourTitle(tour.title);

      // Fetch reservations
      const fetchedReservations = await reservationService.getTourReservations(tourId, token);
      
      // Return all reservations - let component handle filtering
      setReservations(fetchedReservations);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar las reservas'
      );
    } finally {
      setLoading(false);
    }
  }, [token, tourId, ownershipVerified]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const cancelReservation = useCallback(
    async (reservation: TourReservationOut) => {
      if (!token) {
        toast({
          title: 'Error',
          description: 'No hay token de autenticación disponible',
          variant: 'destructive',
        });
        return;
      }

      try {
        // Call cancellation service with reservation ID
        await reservationService.cancelTourReservation(
          reservation.tour_id,
          reservation.id,
          token
        );

        // Update local state - mark as cancelled instead of removing
        setReservations((prev) =>
          prev.map((r) =>
            r.id === reservation.id
              ? { ...r, status: 'cancelled', cancelled_at: new Date().toISOString() }
              : r
          )
        );

        // Show success toast
        toast({
          title: 'Reserva cancelada',
          description:
            'La reserva ha sido cancelada exitosamente. El horario está disponible nuevamente.',
          variant: 'default',
        });
      } catch (err) {
        let errorMessage = 'No se pudo cancelar la reserva';
        
        if (err instanceof Error) {
          const message = err.message.toLowerCase();
          if (message.includes('24 horas') || message.includes('24 hours')) {
            errorMessage = 'No se puede cancelar una reserva con menos de 24 horas de anticipación';
          } else if (message.includes('ya está cancelada') || message.includes('already cancelled')) {
            errorMessage = 'Esta reserva ya está cancelada';
          } else if (message.includes('permiso') || message.includes('permission')) {
            errorMessage = 'No tienes permiso para cancelar esta reserva';
          } else if (message.includes('no encontrada') || message.includes('not found')) {
            errorMessage = 'La reserva no existe o ya fue eliminada';
            // Remove from list
            setReservations((prev) => prev.filter((r) => r.id !== reservation.id));
          } else {
            errorMessage = err.message;
          }
        }
        
        toast({
          title: 'Error al cancelar',
          description: errorMessage,
          variant: 'destructive',
        });
        throw err; // Re-throw to allow component to handle it
      }
    },
    [token]
  );

  // Filter reservations based on selected filter
  const filteredReservations = useMemo(() => {
    const now = new Date();
    
    return reservations.filter((res) => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      
      if (selectedFilter === 'active') {
        return resDate >= now && res.status === 'confirmed';
      } else if (selectedFilter === 'past') {
        return resDate < now && res.status === 'confirmed';
      } else if (selectedFilter === 'cancelled') {
        return res.status === 'cancelled';
      }
      return true; // 'all'
    });
  }, [reservations, selectedFilter]);

  // Calculate counts for each filter
  const counts = useMemo(() => {
    const now = new Date();
    const active = reservations.filter(res => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return resDate >= now && res.status === 'confirmed';
    }).length;
    const past = reservations.filter(res => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return resDate < now && res.status === 'confirmed';
    }).length;
    const cancelled = reservations.filter(res => res.status === 'cancelled').length;
    
    return {
      all: reservations.length,
      active,
      past,
      cancelled,
    };
  }, [reservations]);

  if (loading) {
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
          <BackButton className="mb-8" />
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Reservas: {tourTitle}
          </h1>
          <p className="text-muted-foreground">
            {filteredReservations.length}{' '}
            {filteredReservations.length === 1 ? 'reserva' : 'reservas'}
            {selectedFilter !== 'all' && ` ${
              selectedFilter === 'active' ? 'activa' : 
              selectedFilter === 'past' ? 'pasada' : 
              selectedFilter === 'cancelled' ? 'cancelada' : ''
            }${filteredReservations.length !== 1 ? 's' : ''}`}
          </p>
        </div>

        <BookingFilter
          selectedFilter={selectedFilter}
          onFilterChange={setSelectedFilter}
          counts={counts}
        />

        {filteredReservations.length === 0 ? (
          <Card className="py-12">
            <CardContent className="text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">
                No hay reservas {
                  selectedFilter === 'active' ? 'activas' : 
                  selectedFilter === 'past' ? 'pasadas' : 
                  selectedFilter === 'cancelled' ? 'canceladas' : ''
                }
              </h3>
              <p className="text-muted-foreground">
                {selectedFilter === 'active' 
                  ? 'Las nuevas reservas para este tour aparecerán aquí' 
                  : selectedFilter === 'past'
                  ? 'No hay reservas pasadas para este tour'
                  : selectedFilter === 'cancelled'
                  ? 'No hay reservas canceladas para este tour'
                  : 'No hay reservas para este tour'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredReservations.map((reservation, index) => (
              <ReservationCard
                key={index}
                reservation={reservation}
                isTourist={false}
                token={token || undefined}
                onCancel={async () => {
                  await cancelReservation(reservation);
                }}
                onVerifySuccess={fetchData}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
