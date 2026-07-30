'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { establishmentService, type RestaurantOut, type TourOut } from '@/services/establishmentService';
import { useBooking } from '@/contexts/booking-context';
import RestaurantBookingConfirmation from '@/components/booking/restaurant-booking-confirmation';
import TourBookingConfirmation from '@/components/booking/tour-booking-confirmation';
import { BackButton } from '@/components/shared';

export default function BookingConfirmPage() {
  const searchParams = useSearchParams();
  const { selectedRestaurant, selectedDate, selectedTime } = useBooking();
  
  const restaurantId = searchParams.get('restaurantId');
  const tourId = searchParams.get('tourId');
  const date = searchParams.get('date');
  const time = searchParams.get('time');
  
  console.log('🔍 [Confirm Page] URL params:', { restaurantId, tourId, date, time });
  console.log('🔍 [Confirm Page] Context data:', { selectedRestaurant, selectedDate, selectedTime });
  
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(selectedRestaurant);
  const [tour, setTour] = useState<TourOut | null>(null);
  const [bookingDate, setBookingDate] = useState<Date | null>(
    selectedDate || (date ? new Date(date) : null)
  );
  const [bookingTime, setBookingTime] = useState<string | null>(
    selectedTime || time
  );
  const [loading, setLoading] = useState((!selectedRestaurant && !!restaurantId) || !!tourId);
  const [error, setError] = useState<string | null>(null);
  
  console.log('🔍 [Confirm Page] State:', { 
    restaurant: !!restaurant, 
    tour: !!tour,
    bookingDate, 
    bookingTime, 
    loading, 
    error 
  });

  useEffect(() => {
    const loadEntity = async () => {
      // Cargar restaurante si no lo tenemos pero sí tenemos el ID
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
      } 
      // Cargar tour si tenemos el ID
      else if (tourId) {
        console.log('📥 [Confirm Page] Loading tour with ID:', tourId);
        try {
          setLoading(true);
          setError(null);
          const tourData = await establishmentService.getTourById(Number(tourId));
          console.log('✅ [Confirm Page] Tour loaded:', tourData);
          setTour(tourData);
        } catch (err) {
          console.error('❌ [Confirm Page] Error loading tour:', err);
          setError('Error al cargar la información del tour');
        } finally {
          setLoading(false);
        }
      } else if (restaurant) {
        // Si ya tenemos el restaurante, asegurarnos que loading es false
        console.log('✅ [Confirm Page] Restaurant already loaded');
        setLoading(false);
      }
    };

    loadEntity();
  }, [restaurantId, tourId, restaurant]); // Incluir restaurant para detectar cuando se carga

  console.log('🎨 [Confirm Page] About to render:', { 
    loading, 
    hasError: !!error, 
    hasRestaurant: !!restaurant,
    hasTour: !!tour, 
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

  if (error || (!restaurant && !tour) || !bookingDate || !bookingTime) {
    console.log('❌ [Confirm Page] Showing error state:', { 
      error, 
      hasRestaurant: !!restaurant,
      hasTour: !!tour, 
      hasBookingDate: !!bookingDate, 
      hasBookingTime: !!bookingTime,
      restaurantId,
      tourId,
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
                {!restaurant && !tour && <p>• Falta información del {restaurantId ? 'restaurante' : 'tour'}</p>}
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

  // TODO: Crear componente TourBookingConfirmation similar a RestaurantBookingConfirmation
  if (tour) {
    return (
      <TourBookingConfirmation
        tour={tour}
        date={bookingDate}
        time={bookingTime}
      />
    );
  }

  return (
    <RestaurantBookingConfirmation
      restaurant={restaurant!}
      date={bookingDate}
      time={bookingTime}
    />
  );
}
