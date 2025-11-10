'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { establishmentService, type RestaurantOut } from '@/services/establishmentService';
import { useBooking } from '@/contexts/booking-context';
import RestaurantBookingConfirmation from '@/components/booking/restaurant-booking-confirmation';
import { BackButton } from '@/components/shared';

export default function RestaurantBookingConfirmPage() {
  const searchParams = useSearchParams();
  const { selectedRestaurant, selectedDate, selectedTime } = useBooking();
  
  const restaurantId = searchParams.get('restaurantId');
  const date = searchParams.get('date');
  const time = searchParams.get('time');
  
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(selectedRestaurant);
  const [bookingDate, setBookingDate] = useState<Date | null>(
    selectedDate || (date ? new Date(date) : null)
  );
  const [bookingTime, setBookingTime] = useState<string | null>(
    selectedTime || time
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadRestaurant = async () => {
      if (!restaurant && restaurantId) {
        try {
          setLoading(true);
          const restaurantData = await establishmentService.getRestaurant(Number(restaurantId), '');
          setRestaurant(restaurantData);
        } catch (err) {
          console.error('Error cargando restaurante:', err);
          setError('Error al cargar la información del restaurante');
        } finally {
          setLoading(false);
        }
      }
    };

    loadRestaurant();
  }, [restaurant, restaurantId]);

  if (loading) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <BackButton variant="minimal" className="mb-6" />
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
              <p className="text-muted-foreground">Cargando información...</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !restaurant || !bookingDate || !bookingTime) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <BackButton variant="minimal" className="mb-6" />
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-destructive mb-4">
                ⚠️ {error || 'Información de reserva incompleta'}
              </p>
              <p className="text-muted-foreground">
                Por favor, selecciona una fecha y hora antes de continuar
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <RestaurantBookingConfirmation
      restaurant={restaurant}
      date={bookingDate}
      time={bookingTime}
    />
  );
}
