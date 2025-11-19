'use client';

import { useState, useMemo } from 'react';
import { RouteGuard } from '@/components/auth/route-guard';
import { useAuth } from '@/contexts/auth-context';
import { Card, CardContent } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { AlertCircle } from 'lucide-react';
import ReservationCard from '@/components/booking/booking-card';
import BookingFilter, { BookingFilterType } from '@/components/booking/booking-filter';
import { useTouristReservations } from '@/hooks/use-reservations';

export default function TouristReservationsPage() {
  const { token } = useAuth();
  const { reservations, loading, error, cancelReservation } = useTouristReservations();
  const [selectedFilter, setSelectedFilter] = useState<BookingFilterType>('active');

  // Filter reservations based on selected filter
  const filteredReservations = useMemo(() => {
    const now = new Date();
    
    return reservations.filter((res) => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      
      // Filter by status first
      if (selectedFilter === 'active') {
        return resDate >= now && res.status === 'confirmed';
      } else if (selectedFilter === 'past') {
        return resDate < now && res.status === 'confirmed';
      } else if (selectedFilter === 'cancelled') {
        return res.status === 'cancelled';
      }
      return true; // 'all' - show everything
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
            Mis Reservaciones
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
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
                  ? 'Las nuevas reservas aparecerán aquí' 
                  : selectedFilter === 'past'
                  ? 'No tienes reservas pasadas'
                  : selectedFilter === 'cancelled'
                  ? 'No tienes reservas canceladas'
                  : 'No tienes reservas'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredReservations.map((reservation, index) => (
              <ReservationCard
                key={`${reservation.reservation_id}-${index}`}
                reservation={{
                  ...reservation,
                  reservation_id: reservation.reservation_id,
                  type: reservation.tour_id ? 'tour' : 'restaurant',
                  status: reservation.status,
                  cancelled_at: reservation.cancelled_at,
                }}
                isTourist={true}
                token={token || undefined}
                onCancel={async () => {
                  await cancelReservation(reservation);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
