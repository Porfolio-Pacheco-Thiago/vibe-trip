/**
 * Hook for fetching and managing reservations
 * Supports both restaurant and tour agency reservations
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { 
  reservationService, 
  RestaurantReservationOut, 
  TourReservationOut,
  TourBasic,
  TouristReservation } from '@/services/reservationService';
import { tourService } from '@/services/tourService';
import { tourMediaService } from '@/services/tourMediaService';
import { toast } from '@/hooks/use-toast';


interface UseRestaurantReservationsResult {
  reservations: RestaurantReservationOut[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  cancelReservation: (reservation: RestaurantReservationOut) => Promise<void>;
}

interface UseTourReservationsResult {
  tours: TourBasic[];
  selectedTour: TourBasic | null;
  reservations: TourReservationOut[];
  loading: boolean;
  error: string | null;
  selectTour: (tour: TourBasic | null) => void;
  refresh: () => Promise<void>;
  cancelReservation: (reservation: TourReservationOut) => Promise<void>;
}

interface UseTouristReservationsResult {
  reservations: TouristReservation[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  cancelReservation: (reservation: TouristReservation) => Promise<void>;
}

/**
 * Hook for fetching restaurant reservations
 */
export function useRestaurantReservations(
  restaurantId: number
): UseRestaurantReservationsResult {
  const { token } = useAuth();
  const [reservations, setReservations] = useState<RestaurantReservationOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReservations = useCallback(async () => {
    if (!token) {
      setError('No authentication token available');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await reservationService.getRestaurantReservations(
        restaurantId,
        token
      );

      // Return all reservations - let component handle filtering
      setReservations(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar las reservas'
      );
    } finally {
      setLoading(false);
    }
  }, [restaurantId, token]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const cancelReservation = useCallback(
    async (reservation: RestaurantReservationOut) => {
      if (!token) {
        toast({
          title: 'Error',
          description: 'No hay token de autenticación disponible',
          variant: 'destructive',
        });
        return;
      }

      try {
        // Call cancellation service with reservation ID
        await reservationService.cancelRestaurantReservation(
          reservation.restaurant_id,
          reservation.id,
          token
        );

        // Update local state - mark as cancelled instead of removing
        setReservations((prev) =>
          prev.map((r) =>
            r.id === reservation.id
              ? { ...r, status: 'cancelled', cancelled_at: new Date().toISOString() }
              : r
          )
        );

        // Show success toast
        toast({
          title: 'Reserva cancelada',
          description:
            'La reserva ha sido cancelada exitosamente. El horario está disponible nuevamente.',
          variant: 'default',
        });
      } catch (err) {
        let errorMessage = 'No se pudo cancelar la reserva';
        
        if (err instanceof Error) {
          const message = err.message.toLowerCase();
          if (message.includes('24 horas') || message.includes('24 hours')) {
            errorMessage = 'No se puede cancelar una reserva con menos de 24 horas de anticipación';
          } else if (message.includes('ya está cancelada') || message.includes('already cancelled')) {
            errorMessage = 'Esta reserva ya está cancelada';
          } else if (message.includes('permiso') || message.includes('permission')) {
            errorMessage = 'No tienes permiso para cancelar esta reserva';
          } else if (message.includes('no encontrada') || message.includes('not found')) {
            errorMessage = 'La reserva no existe o ya fue eliminada';
            // Remove from list
            setReservations((prev) => prev.filter((r) => r.id !== reservation.id));
          } else {
            errorMessage = err.message;
          }
        }
        
        toast({
          title: 'Error al cancelar',
          description: errorMessage,
          variant: 'destructive',
        });
        throw err; // Re-throw to allow component to handle it
      }
    },
    [token]
  );

  return {
    reservations,
    loading,
    error,
    refresh: fetchReservations,
    cancelReservation,
  };
}

/**
 * Hook for fetching tour agency tours and their reservations
 */
export function useTourReservations(
  agencyId: number
): UseTourReservationsResult {
  const { token } = useAuth();
  const [tours, setTours] = useState<TourBasic[]>([]);
  const [selectedTour, setSelectedTour] = useState<TourBasic | null>(null);
  const [reservations, setReservations] = useState<TourReservationOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch tours list
  const fetchTours = useCallback(async () => {
    if (!token) {
      setError('No authentication token available');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const tours = await tourService.getAgencyTours(agencyId);

      // Map TourOut to TourBasic, resolving image URLs
      const tourBasics: TourBasic[] = await Promise.all(
        tours.map(async (tour) => {
          const imagesMeta = await tourMediaService.getImages(tour.id);
          const images = imagesMeta.map((img) =>
            tourMediaService.getImageFileUrl(tour.id, img.id)
          );
          return {
            id: tour.id,
            agency_id: tour.agency_id,
            title: tour.title,
            description: tour.description,
            price: tour.price,
            duration: tour.duration ? `${tour.duration} min` : undefined,
            images,
          } as TourBasic;
        })
      );

      setTours(tourBasics);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar los tours'
      );
    } finally {
      setLoading(false);
    }
  }, [agencyId, token]);

  // Fetch reservations for selected tour
  const fetchTourReservations = useCallback(async () => {
    if (!token || !selectedTour) {
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await reservationService.getTourReservations(
        selectedTour.id,
        token
      );

      // Return all reservations - let component handle filtering
      setReservations(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar las reservas'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedTour, token]);

  useEffect(() => {
    fetchTours();
  }, [fetchTours]);

  useEffect(() => {
    if (selectedTour) {
      fetchTourReservations();
    } else {
      setReservations([]);
    }
  }, [selectedTour, fetchTourReservations]);

  const selectTour = useCallback((tour: TourBasic | null) => {
    setSelectedTour(tour);
  }, []);

  const refresh = useCallback(async () => {
    await fetchTours();
    if (selectedTour) {
      await fetchTourReservations();
    }
  }, [fetchTours, fetchTourReservations, selectedTour]);

  const cancelReservation = useCallback(
    async (reservation: TourReservationOut) => {
      if (!token) {
        toast({
          title: 'Error',
          description: 'No hay token de autenticación disponible',
          variant: 'destructive',
        });
        return;
      }

      if (!selectedTour) {
        toast({
          title: 'Error',
          description: 'No hay tour seleccionado',
          variant: 'destructive',
        });
        return;
      }

      try {
        // Call cancellation service with reservation ID
        await reservationService.cancelTourReservation(
          reservation.tour_id,
          reservation.id,
          token
        );

        // Update local state - mark as cancelled instead of removing
        setReservations((prev) =>
          prev.map((r) =>
            r.id === reservation.id
              ? { ...r, status: 'cancelled', cancelled_at: new Date().toISOString() }
              : r
          )
        );

        // Show success toast
        toast({
          title: 'Reserva cancelada',
          description:
            'La reserva ha sido cancelada exitosamente. El horario está disponible nuevamente.',
          variant: 'default',
        });
      } catch (err) {
        let errorMessage = 'No se pudo cancelar la reserva';
        
        if (err instanceof Error) {
          const message = err.message.toLowerCase();
          if (message.includes('24 horas') || message.includes('24 hours')) {
            errorMessage = 'No se puede cancelar una reserva con menos de 24 horas de anticipación';
          } else if (message.includes('ya está cancelada') || message.includes('already cancelled')) {
            errorMessage = 'Esta reserva ya está cancelada';
          } else if (message.includes('permiso') || message.includes('permission')) {
            errorMessage = 'No tienes permiso para cancelar esta reserva';
          } else if (message.includes('no encontrada') || message.includes('not found')) {
            errorMessage = 'La reserva no existe o ya fue eliminada';
            // Remove from list
            setReservations((prev) => prev.filter((r) => r.id !== reservation.id));
          } else {
            errorMessage = err.message;
          }
        }
        
        toast({
          title: 'Error al cancelar',
          description: errorMessage,
          variant: 'destructive',
        });
        throw err; // Re-throw to allow component to handle it
      }
    },
    [token, selectedTour]
  );

  return {
    tours,
    selectedTour,
    reservations,
    loading,
    error,
    selectTour,
    refresh,
    cancelReservation,
  };
}

/**
 * Hook for fetching tourist reservations
 * Fetches all reservations (both restaurant and tour) for the authenticated tourist
 */
export function useTouristReservations(): UseTouristReservationsResult {
  const { token, user } = useAuth();
  const [reservations, setReservations] = useState<TouristReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [touristId, setTouristId] = useState<number | null>(null);

  // Fetch tourist ID from auth/me endpoint
  useEffect(() => {
    async function fetchTouristId() {
      if (!token || user?.role !== 'tourist') {
        setTouristId(null);
        return;
      }

      try {
        // Import authService dynamically to avoid circular dependencies
        const { authService } = await import('@/services/authService');
        const profile = await authService.getCurrentProfile(token);
        if (profile && typeof profile === 'object') {
          const profileData = profile as Record<string, unknown>;
          const id = profileData.id as number;
          setTouristId(id);
        }
      } catch (err) {
        console.error('Error fetching tourist ID:', err);
        setError('Error al obtener ID de turista');
      }
    }

    fetchTouristId();
  }, [token, user]);

  const fetchReservations = useCallback(async () => {
    if (!token) {
      setError('No authentication token available');
      setLoading(false);
      return;
    }

    if (!touristId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      // First, get all reservations with place_name from the general endpoint
      const generalReservations = await reservationService.getTouristReservations(touristId, token);

      console.log('[useTouristReservations] Fetched general reservations:', {
        touristId,
        count: generalReservations.length,
        reservations: generalReservations.map(r => ({
          reservation_id: r.reservation_id,
          restaurant_id: r.restaurant_id,
          tour_id: r.tour_id,
          place_name: r.place_name,
          reservation_date: r.reservation_date,
          reservation_time: r.reservation_time,
          status: r.status,
          verificated: r.verificated,
        }))
      });

      // Extract unique restaurant_ids and tour_ids
      const restaurantIds = new Set<number>();
      const tourIds = new Set<number>();
      
      generalReservations.forEach(res => {
        if (res.restaurant_id) {
          restaurantIds.add(res.restaurant_id);
        }
        if (res.tour_id) {
          tourIds.add(res.tour_id);
        }
      });

      // Fetch detailed reservations with review_id for each restaurant
      const restaurantReservationsMap = new Map<number, RestaurantReservationOut>();
      await Promise.all(
        Array.from(restaurantIds).map(async (restaurantId) => {
          try {
            const reservations = await reservationService.getMyRestaurantReservations(
              restaurantId,
              token
            );
            reservations.forEach(res => {
              restaurantReservationsMap.set(res.id, res);
            });
          } catch (err) {
            console.warn(`[useTouristReservations] Failed to fetch reservations for restaurant ${restaurantId}:`, err);
            // Continue with other restaurants even if one fails
          }
        })
      );

      // Fetch detailed reservations with review_id for each tour
      const tourReservationsMap = new Map<number, TourReservationOut>();
      await Promise.all(
        Array.from(tourIds).map(async (tourId) => {
          try {
            const reservations = await reservationService.getMyTourReservations(
              tourId,
              token
            );
            reservations.forEach(res => {
              tourReservationsMap.set(res.id, res);
            });
          } catch (err) {
            console.warn(`[useTouristReservations] Failed to fetch reservations for tour ${tourId}:`, err);
            // Continue with other tours even if one fails
          }
        })
      );

      // Merge the data: use place_name from general reservations, review_id from detailed reservations
      const mergedReservations: TouristReservation[] = generalReservations.map(generalRes => {
        const reservationId = generalRes.reservation_id;
        let reviewId: number | null | undefined = generalRes.review_id;
        let verificated = generalRes.verificated;

        // Try to get review_id from detailed reservation
        if (generalRes.restaurant_id) {
          const detailedRes = restaurantReservationsMap.get(reservationId);
          if (detailedRes) {
            reviewId = detailedRes.review_id ?? null;
            verificated = detailedRes.verificated ?? verificated;
          }
        } else if (generalRes.tour_id) {
          const detailedRes = tourReservationsMap.get(reservationId);
          if (detailedRes) {
            reviewId = detailedRes.review_id ?? null;
            verificated = detailedRes.verificated ?? verificated;
          }
        }

        return {
          ...generalRes,
          review_id: reviewId,
          verificated: verificated,
        };
      });

      console.log('[useTouristReservations] Merged reservations with review_id:', {
        count: mergedReservations.length,
        reservations: mergedReservations.map(r => ({
          reservation_id: r.reservation_id,
          restaurant_id: r.restaurant_id,
          tour_id: r.tour_id,
          place_name: r.place_name,
          reservation_date: r.reservation_date,
          reservation_time: r.reservation_time,
          status: r.status,
          verificated: r.verificated,
          review_id: r.review_id,
        }))
      });

      // Return all reservations - let component handle filtering
      setReservations(mergedReservations);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar las reservas'
      );
    } finally {
      setLoading(false);
    }
  }, [touristId, token]);

  useEffect(() => {
    if (touristId) {
      fetchReservations();
    }
  }, [fetchReservations, touristId]);

  const cancelReservation = useCallback(
    async (reservation: TouristReservation) => {
      if (!token) {
        toast({
          title: 'Error',
          description: 'No hay token de autenticación disponible',
          variant: 'destructive',
        });
        return;
      }

      try {
        // Determine if it's a restaurant or tour reservation
        const isRestaurant = !!reservation.restaurant_id;
        
        // Call appropriate cancellation service
        if (isRestaurant) {
          await reservationService.cancelRestaurantReservationByTourist(
            reservation.reservation_id,
            token
          );
        } else if (reservation.tour_id) {
          await reservationService.cancelTourReservationByTourist(
            reservation.reservation_id,
            token
          );
        } else {
          throw new Error('Tipo de reserva desconocido');
        }

        // Update local state - mark as cancelled instead of removing
        setReservations((prev) =>
          prev.map((r) =>
            r.reservation_id === reservation.reservation_id
              ? { ...r, status: 'cancelled', cancelled_at: new Date().toISOString() }
              : r
          )
        );

        // Show success toast
        toast({
          title: 'Reserva cancelada',
          description:
            'La reserva ha sido cancelada exitosamente. El horario está disponible nuevamente.',
          variant: 'default',
        });
      } catch (err) {
        toast({
          title: 'Error al cancelar',
          description:
            err instanceof Error ? err.message : 'No se pudo cancelar la reserva',
          variant: 'destructive',
        });
        throw err; // Re-throw to allow component to handle it
      }
    },
    [token]
  );

  return {
    reservations,
    loading,
    error,
    refresh: fetchReservations,
    cancelReservation,
  };
}
