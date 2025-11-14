'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { useAuth } from '@/contexts/auth-context';
import { Card, CardContent } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Calendar, AlertCircle } from 'lucide-react';
import ReservationCard from '@/components/booking/booking-card';
import { useTouristReservations } from '@/hooks/use-reservations';

export default function TouristReservationsPage() {
  const { token } = useAuth();
  const { reservations, loading, error } = useTouristReservations();

  if (loading) {
    return (
      <RouteGuard requiredRole="tourist">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <LoadingSpinner size="lg" />
          </div>
        </div>
      </RouteGuard>
    );
  }

  if (error) {
    return (
      <RouteGuard requiredRole="tourist">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
    <RouteGuard requiredRole="tourist">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Mis Reservaciones Activas
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {reservations.length}{' '}
            {reservations.length === 1 ? 'reserva activa' : 'reservas activas'}
          </p>
        </div>

        {reservations.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                No tienes reservaciones activas
              </h3>
              <p className="text-muted-foreground">
                No tienes reservaciones activas en este momento
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reservations.map((reservation, index) => (
              <ReservationCard
                key={`${reservation.reservation_date}-${reservation.reservation_time}-${index}`}
                reservation={reservation}
                isTourist={true}
                token={token || undefined}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
