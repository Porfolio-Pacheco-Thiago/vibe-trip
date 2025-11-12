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
  
  console.log('🔍 [Confirm Page] URL params:', { restaurantId, date, time });
  console.log('🔍 [Confirm Page] Context data:', { selectedRestaurant, selectedDate, selectedTime });
  
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(selectedRestaurant);
  const [bookingDate, setBookingDate] = useState<Date | null>(
    selectedDate || (date ? new Date(date) : null)
  );
  const [bookingTime, setBookingTime] = useState<string | null>(
    selectedTime || time
  );
  const [loading, setLoading] = useState(!selectedRestaurant && !!restaurantId);
  const [error, setError] = useState<string | null>(null);
  
  console.log('🔍 [Confirm Page] State:', { restaurant: !!restaurant, bookingDate, bookingTime, loading, error });

  useEffect(() => {
    const loadRestaurant = async () => {
      // Solo cargar si no tenemos restaurante pero sí tenemos el ID
      if (!restaurant && restaurantId) {
        console.log('📥 [Confirm Page] Loading restaurant with ID:', restaurantId);
        try {
          setLoading(true);
          setError(null);
          const restaurantData = await establishmentService.getRestaurant(Number(restaurantId), '');
          console.log('✅ [Confirm Page] Restaurant loaded:', restaurantData);
          setRestaurant(restaurantData);
        } catch (err) {
          console.error('❌ [Confirm Page] Error loading restaurant:', err);
          setError('Error al cargar la información del restaurante');
        } finally {
          setLoading(false);
        }
      } else if (restaurant) {
        // Si ya tenemos el restaurante, asegurarnos que loading es false
        console.log('✅ [Confirm Page] Restaurant already loaded');
        setLoading(false);
      }
    };

    loadRestaurant();
  }, [restaurantId, restaurant]); // Incluir restaurant para detectar cuando se carga

  console.log('🎨 [Confirm Page] About to render:', { 
    loading, 
    hasError: !!error, 
    hasRestaurant: !!restaurant, 
    hasDate: !!bookingDate, 
    hasTime: !!bookingTime 
  });

  if (loading) {
    console.log('⏳ [Confirm Page] Rendering loading state');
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
    console.log('❌ [Confirm Page] Showing error state:', { 
      error, 
      hasRestaurant: !!restaurant, 
      hasBookingDate: !!bookingDate, 
      hasBookingTime: !!bookingTime,
      restaurantId,
      date,
      time
    });
    
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <BackButton variant="minimal" className="mb-6" />
          <div className="flex items-center justify-center py-12">
            <div className="text-center max-w-md">
              <p className="text-destructive mb-4 text-lg font-semibold">
                ⚠️ {error || 'Información de reserva incompleta'}
              </p>
              <div className="text-sm text-muted-foreground space-y-2 mb-6">
                {!restaurant && <p>• Falta información del restaurante</p>}
                {!bookingDate && <p>• Falta la fecha de reserva</p>}
                {!bookingTime && <p>• Falta la hora de reserva</p>}
              </div>
              <p className="text-muted-foreground">
                Por favor, vuelve a la página anterior y selecciona una fecha y hora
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
