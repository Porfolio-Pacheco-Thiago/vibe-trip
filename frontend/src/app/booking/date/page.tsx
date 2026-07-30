'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { bookingService, type BookingEntity } from '@/services/bookingService';
import BookingTimeSelection from '@/components/booking/booking-time-selection';
import { BackButton } from '@/components/shared';

export default function BookingDatePage() {
  const searchParams = useSearchParams();
  
  const [bookingEntity, setBookingEntity] = useState<BookingEntity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadBookingEntity = async () => {
      try {
        setLoading(true);
        
        const bookingInfo = bookingService.getBookingType(searchParams);
        if (!bookingInfo) {
          setError('Parámetros de reserva no válidos. Se necesita restaurantId o tourId.');
          setLoading(false);
          return;
        }

        console.log(`🎯 [Booking] Cargando ${bookingInfo.type} ID: ${bookingInfo.id}`);
        
        const entity = await bookingService.getBookingEntity(bookingInfo.type, bookingInfo.id);
        setBookingEntity(entity);
        
        console.log('✅ [Booking] Entidad cargada:', entity);
      } catch (err) {
        console.error('❌ [Booking] Error cargando entidad:', err);
        const errorMessage = err instanceof Error ? err.message : 'Error desconocido';
        setError(`Error al cargar la información: ${errorMessage}`);
      } finally {
        setLoading(false);
      }
    };

    loadBookingEntity();
  }, [searchParams]);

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

  if (error || !bookingEntity) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <BackButton variant="minimal" className="mb-6" />
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-destructive mb-4">⚠️ {error || 'Información no encontrada'}</p>
              <p className="text-muted-foreground">Por favor, intenta nuevamente o verifica la URL</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return <BookingTimeSelection entity={bookingEntity} />;
}
