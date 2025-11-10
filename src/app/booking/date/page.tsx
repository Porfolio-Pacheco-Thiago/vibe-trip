'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { establishmentService, type RestaurantOut } from '@/services/establishmentService';
import RestaurantTimeSelection from '@/components/booking/restaurant-time-selection';
import { BackButton } from '@/components/shared';

export default function RestaurantBookingDatePage() {
  const searchParams = useSearchParams();
  const restaurantId = searchParams.get('restaurantId');
  
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadRestaurant = async () => {
      if (!restaurantId) {
        setError('ID del restaurante no encontrado');
        setLoading(false);
        return;
      }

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
    };

    loadRestaurant();
  }, [restaurantId]);

  if (loading) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <BackButton variant="minimal" className="mb-6" />
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
              <p className="text-muted-foreground">Cargando información del restaurante...</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !restaurant) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <BackButton variant="minimal" className="mb-6" />
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-destructive mb-4">⚠️ {error || 'Restaurante no encontrado'}</p>
              <p className="text-muted-foreground">Por favor, intenta nuevamente</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return <RestaurantTimeSelection restaurant={restaurant} />;
}
