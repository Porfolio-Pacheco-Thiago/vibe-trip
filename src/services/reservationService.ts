import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

export type ReservationStatus = 'confirmed' | 'cancelled';

export interface RestaurantReservationOut {
  id: number;
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  restaurant_id: number;
  reservation_date: string;
  reservation_time: string;
  reservation_duration: number;
  attendees: number;
  special_requests?: string;
  review_id?: number;
  status: ReservationStatus;
  cancelled_at?: string;
  reservation_code?: string; // 4-letter reservation code
  verificated?: boolean; // Owner confirmation of tourist attendance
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
  id: number;
  tourist_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  tour_id: number;
  reservation_date: string;
  reservation_time: string;
  reservation_duration: number;
  attendees: number;
  special_requests?: string;
  review_id?: number;
  status: ReservationStatus;
  cancelled_at?: string;
  reservation_code?: string; // 4-letter reservation code
  verificated?: boolean; // Owner confirmation of tourist attendance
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

/**
 * Tourist reservation - represents a unified view of both restaurant and tour reservations
 * This interface combines the common fields from both reservation types for the tourist view
 */
export interface TouristReservation {
  reservation_id: number;
  place_name: string;
  reservation_time: string;
  reservation_date: string;
  attendees: number;
  tour_id?: number;
  restaurant_id?: number;
  status: ReservationStatus;
  cancelled_at?: string;
  reservation_code?: string; // 4-letter reservation code
  verificated?: boolean; // Owner confirmation of tourist attendance
  review_id?: number | null; // ID of the review linked to this reservation (null if no review exists)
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
 * Get confirmed reservations for a restaurant
 * GET /restaurants/reservations/{restaurant_id}
 */
async function getRestaurantConfirmedReservations(
  restaurantId: number,
  token: string
): Promise<RestaurantReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${restaurantId}`), 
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
 * Get cancelled reservations for a restaurant
 * GET /restaurants/reservations/{restaurant_id}/cancelled
 */
async function getRestaurantCancelledReservations(
  restaurantId: number,
  token: string
): Promise<RestaurantReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${restaurantId}/cancelled`), 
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
        `Error al obtener las reservas canceladas (${res.status})`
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
 * Get all reservations for a restaurant (confirmed + cancelled)
 * Combines results from both endpoints
 */
export async function getRestaurantReservations(
  restaurantId: number,
  token: string
): Promise<RestaurantReservationOut[]> {
  try {
    const [confirmed, cancelled] = await Promise.all([
      getRestaurantConfirmedReservations(restaurantId, token),
      getRestaurantCancelledReservations(restaurantId, token),
    ]);
    
    return [...confirmed, ...cancelled];
  } catch (error) {
    throw error;
  }
}

/**
 * Get confirmed reservations for a specific tour
 * GET /tours/reservations/{tour_id}
 */
async function getTourConfirmedReservations(
  tourId: number,
  token: string
): Promise<TourReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${tourId}`), 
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

/**
 * Get cancelled reservations for a specific tour
 * GET /tours/reservations/{tour_id}/cancelled
 */
async function getTourCancelledReservations(
  tourId: number,
  token: string
): Promise<TourReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${tourId}/cancelled`), 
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
        `Error al obtener las reservas canceladas del tour (${res.status})`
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
 * Get all reservations for a specific tour (confirmed + cancelled)
 * Combines results from both endpoints
 */
export async function getTourReservations(
  tourId: number,
  token: string
): Promise<TourReservationOut[]> {
  try {
    const [confirmed, cancelled] = await Promise.all([
      getTourConfirmedReservations(tourId, token),
      getTourCancelledReservations(tourId, token),
    ]);
    
    return [...confirmed, ...cancelled];
  } catch (error) {
    throw error;
  }
}

/**
 * Cancel a restaurant reservation
 * POST /restaurants/reservations/{restaurant_id}/{reservation_id}/cancel (for owners)
 * 
 * Marks the reservation as cancelled without deleting it
 */
export async function cancelRestaurantReservation(
  restaurantId: number,
  reservationId: number,
  token: string
): Promise<void> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${restaurantId}/${reservationId}/cancel`), 
      {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al cancelar la reserva (${res.status})`
      );
      throw new Error(errorMessage);
    }
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}

/**
 * Cancel a tour reservation
 * POST /tours/reservations/{tour_id}/{reservation_id}/cancel (for owners)
 * 
 * Marks the reservation as cancelled without deleting it
 */
export async function cancelTourReservation(
  tourId: number,
  reservationId: number,
  token: string
): Promise<void> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${tourId}/${reservationId}/cancel`), 
      {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al cancelar la reserva del tour (${res.status})`
      );
      throw new Error(errorMessage);
    }
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}

/**
 * Cancel a restaurant reservation (tourist perspective)
 * POST /restaurants/reservations/{reservation_id}/cancel
 * 
 * Marks the reservation as cancelled without deleting it
 * Only the tourist who made the reservation can cancel it
 * Reservation must be at least 24 hours in the future
 */
export async function cancelRestaurantReservationByTourist(
  reservationId: number,
  token: string
): Promise<void> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${reservationId}/cancel`), 
      {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al cancelar la reserva (${res.status})`
      );
      throw new Error(errorMessage);
    }
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}

/**
 * Cancel a tour reservation (tourist perspective)
 * POST /tours/reservations/{reservation_id}/cancel
 * 
 * Marks the reservation as cancelled without deleting it
 * Only the tourist who made the reservation can cancel it
 * Reservation must be at least 24 hours in the future
 */
export async function cancelTourReservationByTourist(
  reservationId: number,
  token: string
): Promise<void> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${reservationId}/cancel`), 
      {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al cancelar la reserva del tour (${res.status})`
      );
      throw new Error(errorMessage);
    }
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}

/**
 * Get all reservations for the authenticated tourist
 * GET /tourists/reservations/{tourist_id}
 * 
 * This function fetches all active reservations (both restaurant and tour) for the current tourist.
 * The backend returns a combined list of reservations from both sources.
 * 
 * @param touristId - ID of the tourist user
 * @param token - Authentication token for the current user
 * @returns Promise<TouristReservation[]> - Array of all tourist reservations
 * @throws Error if the request fails or the user is not authenticated
 */
export async function getTouristReservations(
  touristId: number,
  token: string
): Promise<TouristReservation[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tourists/reservations/${touristId}`), 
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
        `Error al obtener las reservas del turista (${res.status})`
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
 * Get the current tourist's reservations for a specific restaurant
 * GET /restaurants/{restaurant_id}/reservations/me
 * 
 * Returns only confirmed reservations ordered by date and time.
 * This endpoint allows tourists to view their own reservations for a restaurant,
 * which is useful when they want to create a review and need to select which
 * reservation corresponds to their experience.
 */
export async function getMyRestaurantReservations(
  restaurantId: number,
  token: string
): Promise<RestaurantReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/${restaurantId}/reservations/me`), 
      {
        method: 'GET',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      if (res.status === 404) {
        return [];
      }
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener tus reservas (${res.status})`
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
 * Get the current tourist's reservations for a specific tour
 * GET /tours/{tour_id}/reservations/me
 * 
 * Returns only confirmed reservations ordered by date and time.
 * This endpoint allows tourists to view their own reservations for a tour,
 * which is useful when they want to create a review and need to select which
 * reservation corresponds to their experience.
 */
export async function getMyTourReservations(
  tourId: number,
  token: string
): Promise<TourReservationOut[]> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/reservations/me`), 
      {
        method: 'GET',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      if (res.status === 404) {
        return [];
      }
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener tus reservas (${res.status})`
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
 * Get verification code for a restaurant reservation (tourist view)
 * GET /restaurants/reservations/{reservation_id}/code
 */
export async function getRestaurantReservationCode(
  reservationId: number,
  token: string
): Promise<{ reservation_id: number; verification_code: string }> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${reservationId}/code`),
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener el código de reserva (${res.status})`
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
 * Get verification code for a tour reservation (tourist view)
 * GET /tours/reservations/{reservation_id}/code
 */
export async function getTourReservationCode(
  reservationId: number,
  token: string
): Promise<{ reservation_id: number; verification_code: string }> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${reservationId}/code`),
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener el código de reserva (${res.status})`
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
 * Verify a restaurant reservation using verification code (owner perspective)
 * POST /restaurants/reservations/{restaurant_id}/{reservation_id}/verify
 */
export async function verifyRestaurantReservation(
  restaurantId: number,
  reservationId: number,
  verificationCode: string,
  token: string
): Promise<{ message: string; reservation_id: number; verificated: boolean }> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${restaurantId}/${reservationId}/verify`),
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ verification_code: verificationCode }),
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al verificar la reserva (${res.status})`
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
 * Verify a tour reservation using verification code (owner perspective)
 * POST /tours/reservations/{tour_id}/{reservation_id}/verify
 */
export async function verifyTourReservation(
  tourId: number,
  reservationId: number,
  verificationCode: string,
  token: string
): Promise<{ message: string; reservation_id: number; verificated: boolean }> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${tourId}/${reservationId}/verify`),
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ verification_code: verificationCode }),
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al verificar la reserva (${res.status})`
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
  cancelRestaurantReservation,
  cancelTourReservation,
  cancelRestaurantReservationByTourist,
  cancelTourReservationByTourist,
  getTouristReservations,
  getMyRestaurantReservations,
  getMyTourReservations,
  getRestaurantReservationCode,
  getTourReservationCode,
  verifyRestaurantReservation,
  verifyTourReservation,
};
