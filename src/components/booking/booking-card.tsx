'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Calendar,
  Clock,
  Compass,
  Users,
  Utensils,
  Trash2,
} from 'lucide-react';
import { establishmentService } from '@/services/establishmentService';
import { tourService } from '@/services/tourService';
import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';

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
  token,
  onCancel,
}: {
  reservation: Reservation;
  isTourist?: boolean;
  token?: string;
  onCancel?: (reservation: Reservation) => Promise<void>;
}) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [title, setTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reservationDate = new Date(`${reservation.reservation_date}T${reservation.reservation_time}`);

  const handleCancelClick = async () => {
    if (!onCancel || isCancelling) return;
    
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
        <CardHeader className="flex flex-row items-start gap-2 px-6">
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 min-w-0">
              {reservation.restaurant_id || reservation.type === 'restaurant' ? (
                <Utensils className="h-5 w-5 text-primary flex-shrink-0" />
              ) : (
                <Compass className="h-5 w-5 text-primary flex-shrink-0" />
              )}
              <div className="text-lg font-semibold leading-none min-w-0 flex-1">
                {loading ? (
                  <LoadingSpinner size="sm" />
                ) : error ? (
                  <div className="text-destructive text-sm truncate">{error}</div>
                ) : (
                  <div className="truncate" title={title}>{title}</div>
                )}
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {reservation.restaurant_id || reservation.type === 'restaurant' 
                ? 'Restaurante' 
                : 'Tour'}
            </p>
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

        {/* Cancel Button - only show if onCancel is provided */}
        {onCancel && (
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
        )}
      </CardContent>
    </Card>
  );
}
