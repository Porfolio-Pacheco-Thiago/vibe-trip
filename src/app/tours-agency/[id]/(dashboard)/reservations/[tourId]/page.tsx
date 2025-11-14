'use client';

import { useParams, useRouter } from 'next/navigation';
import { RouteGuard } from '@/components/auth/route-guard';
import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Calendar,
  Clock,
  Users,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { reservationService, TourReservationOut } from '@/services/reservationService';
import { tourService } from '@/services/tourService';
import { toast } from '@/hooks/use-toast';

function TourReservationCard({
  reservation,
  onCancel,
}: {
  reservation: TourReservationOut;
  onCancel: (reservation: TourReservationOut) => Promise<void>;
}) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const reservationDate = new Date(`${reservation.reservation_date}T${reservation.reservation_time}`);

  const handleCancelClick = async () => {
    if (isCancelling) return;
    
    if (!showConfirm) {
      // First click: show warning toast
      setShowConfirm(true);
      toast({
        title: 'Confirmación requerida',
        description: '¿Estás seguro que deseas cancelar esta reserva? Esta acción no se puede deshacer. Haz clic en "Cancelar reserva" nuevamente para confirmar.',
        variant: 'destructive',
      });
      return;
    }
    
    // Second click: proceed with cancellation
    setIsCancelling(true);
    try {
      await onCancel(reservation);
    } catch (error) {
      // Error handling is done in parent component
      setIsCancelling(false);
      setShowConfirm(false);
    }
  };

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1">
            <CardTitle className="text-lg">
              Reserva de usuario con id: #{reservation.tourist_id}
            </CardTitle>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              {reservationDate.toLocaleDateString('es-ES', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>
              {reservationDate.toLocaleTimeString('es-ES', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="h-4 w-4" />
            <span>
              {reservation.attendees}{' '}
              {reservation.attendees === 1
                ? 'asistente'
                : 'asistentes'}
            </span>
          </div>
        </div>

        {/* Cancel Button - styled similar to "Desactivar" */}
        <div className="pt-2 border-t">
          <Button
            size="sm"
            variant="outline"
            className="w-full gap-2 text-destructive hover:bg-destructive hover:text-destructive-foreground"
            onClick={handleCancelClick}
            disabled={isCancelling}
          >
            <Trash2 className="h-4 w-4" />
            {isCancelling ? 'Cancelando...' : 'Cancelar reserva'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TourReservationsDetailPage() {
  const params = useParams();
  const router = useRouter();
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
              <TourReservationCard
                key={index}
                reservation={reservation}
                onCancel={cancelReservation}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
