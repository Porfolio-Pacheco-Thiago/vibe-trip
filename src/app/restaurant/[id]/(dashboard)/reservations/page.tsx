'use client';

import { useParams } from 'next/navigation';
import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { AlertCircle } from 'lucide-react';
import { useRestaurantReservations } from '@/hooks/use-reservations';
import ReservationCard from '@/components/booking/booking-card';

export default function RestaurantReservationsPage() {
  const params = useParams();
  const restaurantId = Number(params.id);
  const { reservations, loading, error, cancelReservation } = useRestaurantReservations(restaurantId);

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
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Reservas del Restaurante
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
                Las nuevas reservas aparecerán aquí
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reservations.map((reservation, index) => (
              <ReservationCard
                key={`${reservation.reservation_date}-${reservation.reservation_time}-${index}`}
                reservation={reservation}
                onCancel={async (res) => {
                  // Cast back to RestaurantReservationOut for the cancelReservation function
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
