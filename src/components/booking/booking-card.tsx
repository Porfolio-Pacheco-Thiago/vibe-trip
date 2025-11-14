'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Calendar,
  Clock,
  Compass,
  Users,
  Utensils,
} from 'lucide-react';
import { establishmentService } from '@/services/establishmentService';
import { tourService } from '@/services/tourService';
import { useState, useEffect } from 'react';

export interface Reservation {
  user_id?: number;
  tourist_id?: number;
  restaurant_id?: number;
  tour_id?: number;
  reservation_date: string;
  reservation_time: string;
  attendees: number;
  type?: 'restaurant' | 'tour';
}

export default function ReservationCard({
  reservation,
  isTourist = false,
  token
}: {
  reservation: Reservation;
  isTourist?: boolean;
  token?: string;
}) {
  const [title, setTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reservationDate = new Date(`${reservation.reservation_date}T${reservation.reservation_time}`);
  
  useEffect(() => {
    async function fetchEntityTitle() {
      if (!isTourist) {
        setLoading(false);
        return;
      }

      if (!token) {
        setError('Token no disponible');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        if (reservation.restaurant_id) {
          const restaurant = await establishmentService.getRestaurant(
            reservation.restaurant_id,
            token
          );
          setTitle(restaurant.title);
        } else if (reservation.tour_id) {
          const tour = await tourService.getTourById(reservation.tour_id);
          setTitle(tour.title);
        } else {
          setError('Tipo de reserva desconocido');
        }
      } catch (err) {
        console.error('Error fetching entity title:', err);
        setError('Error al cargar información');
      } finally {
        setLoading(false);
      }
    }

    fetchEntityTitle();
  }, [reservation.restaurant_id, reservation.tour_id, isTourist, token]);
  
  return (
    <Card className="hover:shadow-lg transition-shadow">
      {isTourist ? (
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2">
                {reservation.restaurant_id || reservation.type === 'restaurant' ? (
                  <>
                    <Utensils className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">
                      {loading ? (
                        <LoadingSpinner size="sm" />
                      ) : error ? (
                        <span className="text-destructive text-sm">{error}</span>
                      ) : (
                        title
                      )}
                    </CardTitle>
                  </>
                ) : (
                  <>
                    <Compass className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">
                      {loading ? (
                        <LoadingSpinner size="sm" />
                      ) : error ? (
                        <span className="text-destructive text-sm">{error}</span>
                      ) : (
                        title
                      )}
                    </CardTitle>
                  </>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {reservation.restaurant_id || reservation.type === 'restaurant' 
                  ? 'Restaurante' 
                  : 'Tour'}
              </p>
            </div>
          </div>
        </CardHeader>
      ) : (
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 flex-1">
              <CardTitle className="text-lg">
                Reserva de usuario con id: #{reservation.user_id || reservation.tourist_id}
              </CardTitle>
            </div>
          </div>
        </CardHeader>
      )}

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
