'use client';

import { useParams } from 'next/navigation';
import { RouteGuard } from '@/components/auth/route-guard';
import { useEffect, useState, useCallback } from 'react';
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
import { toast } from '@/hooks/use-toast';
import ReservationCard from '@/components/booking/booking-card';

export default function TourReservationsDetailPage() {
  const params = useParams();
  const agencyId = Number(params.id);
  const tourId = Number(params.tourId);
  const { token } = useAuth();
  
  const [reservations, setReservations] = useState<TourReservationOut[]>([]);
  const [tourTitle, setTourTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!token) {
      setError('No authentication token available');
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
      
      // Filter only active/future reservations
      const now = new Date();
      const activeReservations = fetchedReservations.filter((res) => {
        const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
        return resDate >= now;
      });

      setReservations(activeReservations);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar las reservas'
      );
    } finally {
      setLoading(false);
    }
  }, [token, tourId]);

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
        // Call mocked cancellation service
        await reservationService.cancelTourReservation(
          reservation.tour_id,
          reservation.reservation_date,
          reservation.reservation_time,
          token
        );

        // Remove from local state
        setReservations((prev) =>
          prev.filter(
            (r) =>
              r.reservation_date !== reservation.reservation_date ||
              r.reservation_time !== reservation.reservation_time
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
        toast({
          title: 'Error al cancelar',
          description:
            err instanceof Error ? err.message : 'No se pudo cancelar la reserva',
          variant: 'destructive',
        });
        throw err; // Re-throw to allow component to handle it
      }
    },
    [token]
  );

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
            {reservations.length}{' '}
            {reservations.length === 1 ? 'reserva activa' : 'reservas activas'}
          </p>
        </div>

        {reservations.length === 0 ? (
          <Card className="py-12">
            <CardContent className="text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">
                No hay reservas activas
              </h3>
              <p className="text-muted-foreground">
                Las nuevas reservas para este tour aparecerán aquí
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reservations.map((reservation, index) => (
              <ReservationCard
                key={index}
                reservation={reservation}
                onCancel={async (res) => {
                  // Cast back to TourReservationOut for the cancelReservation function
                  await cancelReservation(res as any);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
