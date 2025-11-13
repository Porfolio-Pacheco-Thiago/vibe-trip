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
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Calendar,
  Clock,
  Users,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { reservationService, TourReservationOut } from '@/services/reservationService';
import { tourService } from '@/services/tourService';

function TourReservationCard({
  reservation,
}: {
  reservation: TourReservationOut;
}) {
  const reservationDate = new Date(`${reservation.reservation_date}T${reservation.reservation_time}`);

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1">
            <CardTitle className="text-lg">
              Reserva de usuario con id: #{reservation.tourist_id}
            </CardTitle>
            <CardDescription>
              {reservation.attendees}{' '}
              {reservation.attendees === 1 ? 'persona' : 'personas'}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-2">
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
          <Button
            variant="ghost"
            onClick={() => router.push(`/tours-agency/${agencyId}/reservations`)}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver a tours
          </Button>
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
              <TourReservationCard key={index} reservation={reservation} />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
