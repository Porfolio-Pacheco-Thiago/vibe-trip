import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

export interface RestaurantReservationOut {
  user_id: number,
  restaurant_id: number,
  reservation_date: string,
  reservation_time: string,
  attendees: number,
}

export interface RestaurantReservation {
  first_name: string,
  last_name: string,
  restaurant_id: number,
  reservation_date: string,
  reservation_time: string,
  attendees: number,
}

export interface TourReservationOut {
  tourist_id: number,
  tour_id: number,
  reservation_date: string,
  reservation_time: string,
  attendees: number,
}

export interface TourReservation {
  first_name: string,
  last_name: string,
  tour_id: number,
  reservation_date: string,
  reservation_time: string,
  attendees: number,
}

export interface TourBasic {
  id: number;
  agency_id: number;
  title: string;
  description?: string;
  price?: number;
  duration?: string;
  images: string[];
}

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

/**
 * Get reservations for a restaurant
 * GET /restaurants/reservations/{restaurant_id}/
 */
export async function getRestaurantReservations(
  restaurantId: number,
  token: string
): Promise<RestaurantReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${restaurantId}/`), 
      {
      method: 'GET',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      if (res.status === 404) {
        return [];
      }
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener las reservas (${res.status})`
      );
      throw new Error(errorMessage);
    }

    return await res.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}

/**
 * Get reservations for a specific tour
 * GET /tours/reservations/{tour_id}/
 */
export async function getTourReservations(
  tourId: number,
  token: string
): Promise<TourReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${tourId}/`), 
    {
      method: 'GET',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      if (res.status === 404) {
        return [];
      }
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener las reservas del tour (${res.status})`
      );
      throw new Error(errorMessage);
    }

    return await res.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}

export const reservationService = {
  getRestaurantReservations,
  getTourReservations,
};
