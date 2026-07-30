// Servicio para gestión de reservas (booking) en VibeTripFront
import { establishmentService, type RestaurantOut, type TourOut, type AvailabilityResponse, type TimeSlot } from './establishmentService';
import { buildApiUrl } from '@/lib/api-config';

export type BookingType = 'restaurant' | 'tour';

export interface BookingEntity {
  id: number;
  title: string;
  description: string;
  capacity?: number;
  type: BookingType;
  formatted_address?: string;
  // Campos específicos para restaurante
  restaurant_data?: RestaurantOut;
  // Campos específicos para tour
  tour_data?: TourOut;
  price?: string;
}

export interface ProcessedTimeSlot {
  time: string;
  availableSpots: number;
  maxCapacity: number;
  isAvailable: boolean;
}

export interface RestaurantReservationRequest {
  restaurant_id: number;
  reservation_date: string; // formato: "YYYY-MM-DD"
  reservation_time: string; // formato: "HH:mm:ss"
  attendees: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  special_requests?: string;
  gamification_points_used?: number;
}

export interface RestaurantReservationResponse {
  id?: number;
  user_id?: number;
  restaurant_id?: number;
  reservation_date?: string;
  reservation_time?: string;
  attendees?: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  special_requests?: string;
  reservation_code?: string; // 4-letter reservation code
  created_at?: string;
  status?: string;
  // Campos de la respuesta real del backend
  message?: string;
  reservation_id?: number;
  verification_code?: string;
  total_price?: number;
}

export interface TourReservationRequest {
  tour_id: number;
  reservation_date: string; // formato: "YYYY-MM-DD"
  reservation_time: string; // formato: "HH:mm:ss" o "HH:mm:ss.SSSZ"
  attendees: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  special_requests?: string;
  gamification_points_used?: number;
}

export interface TourReservationResponse {
  id?: number;
  user_id?: number;
  tour_id?: number;
  reservation_date?: string;
  reservation_time?: string;
  attendees?: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  special_requests?: string;
  reservation_code?: string; // 4-letter reservation code
  created_at?: string;
  status?: string;
  // Campos de la respuesta real del backend
  message?: string;
  reservation_id?: number;
  verification_code?: string;
  total_price?: number;
}

// Helper function to get authentication token from localStorage or cookies
const getAuthToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  
  // First, try localStorage (for users who clicked "remember me")
  const localToken = localStorage.getItem('access_token');
  if (localToken) {
    return localToken;
  }
  
  // If not in localStorage, check cookies (for users who didn't click "remember me")
  const match = document.cookie.match(/(?:^|; )vibetrip_token=([^;]*)/);
  if (match) {
    return match[1];
  }
  
  return null;
};

export const bookingService = {
  // Determinar el tipo de entidad basado en los parámetros de URL
  getBookingType: (searchParams: URLSearchParams): { type: BookingType; id: number } | null => {
    const restaurantId = searchParams.get('restaurantId');
    const tourId = searchParams.get('tourId');

    if (restaurantId) {
      return { type: 'restaurant', id: parseInt(restaurantId) };
    }

    if (tourId) {
      return { type: 'tour', id: parseInt(tourId) };
    }

    return null;
  },

  // Obtener horarios de apertura del establecimiento
  getOpeningHours: async (type: BookingType, id: number) => {
    try {
      if (type === 'restaurant') {
        return await establishmentService.getOpeningHours(id, 'restaurant');
      } else {
        // Para tours, primero necesitamos obtener el tour para saber su agency_id
        const tour = await establishmentService.getTourById(id);
        return await establishmentService.getOpeningHours(tour.agency_id, 'tours_agency');
      }
    } catch (error) {
      console.warn(`No se pudieron obtener horarios de apertura para ${type} ${id}:`, error);
      return null;
    }
  },

  // Obtener información de la entidad (restaurante o tour)
  getBookingEntity: async (type: BookingType, id: number): Promise<BookingEntity> => {
    try {
      if (type === 'restaurant') {
        const restaurant = await establishmentService.getRestaurant(id, '');
        return {
          id: restaurant.id,
          title: restaurant.title,
          description: restaurant.description || '',
          capacity: restaurant.capacity,
          type: 'restaurant',
          formatted_address: restaurant.formatted_address,
          restaurant_data: restaurant,
        };
      } else {
        const tour = await establishmentService.getTourById(id);
        return {
          id: tour.id,
          title: tour.title,
          description: tour.description,
          capacity: tour.capacity,
          type: 'tour',
          formatted_address: tour.formatted_address,
          tour_data: tour,
          price: tour.price,
        };
      }
    } catch (error) {
      console.error(`Error loading ${type}:`, error);
      throw error;
    }
  },

  // Obtener disponibilidad de horarios
  getAvailability: async (
    type: BookingType,
    id: number,
    date?: string
  ): Promise<AvailabilityResponse> => {
    try {
      if (type === 'restaurant') {
        return await establishmentService.getRestaurantAvailability(id, date);
      } else {
        return await establishmentService.getTourAvailability(id, date);
      }
    } catch (error) {
      console.error(`Error loading ${type} availability:`, error);
      throw error;
    }
  },

  // Procesar los slots de tiempo para mostrar en la UI
  processTimeSlots: (availabilityResponse: AvailabilityResponse): ProcessedTimeSlot[] => {
    const slots: ProcessedTimeSlot[] = [];

    console.log('[processTimeSlots] 📊 Procesando respuesta:', availabilityResponse);

    // Verificar si la respuesta es directamente un array de TimeSlot
    if (Array.isArray(availabilityResponse)) {
      // Respuesta directa del endpoint /availability/slots con fecha
      availabilityResponse.forEach((slot: TimeSlot) => {
        slots.push({
          time: slot.start_time,
          availableSpots: slot.capacity,
          maxCapacity: slot.capacity,
          isAvailable: slot.capacity > 0,
        });
      });
    } else if ('slots' in availabilityResponse) {
      // Es un objeto con la propiedad 'slots'
      if (Array.isArray(availabilityResponse.slots)) {
        // Si slots es un array de TimeSlot
        availabilityResponse.slots.forEach((slot: TimeSlot) => {
          slots.push({
            time: slot.start_time,
            availableSpots: slot.capacity,
            maxCapacity: slot.capacity,
            isAvailable: slot.capacity > 0,
          });
        });
      } else {
        // Si slots es un objeto con días de la semana (DaySlots)
        const today = new Date().toLocaleDateString('en-CA', {
          weekday: 'long'
        }).toLowerCase();

        const todaySlots = availabilityResponse.slots[today];
        if (Array.isArray(todaySlots)) {
          todaySlots.forEach((slot: string | TimeSlot) => {
            if (typeof slot === 'string') {
              // Slot simple (solo tiempo)
              slots.push({
                time: slot,
                availableSpots: 8, // Capacidad por defecto
                maxCapacity: 8,
                isAvailable: true,
              });
            } else {
              // Slot con información de capacidad
              slots.push({
                time: slot.start_time,
                availableSpots: slot.capacity,
                maxCapacity: slot.capacity,
                isAvailable: slot.capacity > 0,
              });
            }
          });
        }
      }
    }

    console.log('[processTimeSlots] ✅ Slots procesados:', slots);
    return slots.sort((a, b) => a.time.localeCompare(b.time));
  },

  // Crear una reserva de restaurante
  createRestaurantReservation: async (
    reservationData: RestaurantReservationRequest
  ): Promise<RestaurantReservationResponse> => {
    try {
      console.log('[createRestaurantReservation] 📤 Enviando reserva:', reservationData);
      
      // Obtener token del localStorage o cookies
      const token = getAuthToken();
      
      if (!token) {
        throw new Error('No se encontró token de autenticación. Por favor, inicia sesión.');
      }

      const response = await fetch(
        buildApiUrl('/restaurants/reservations'),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify(reservationData),
        }
      );

      console.log('[createRestaurantReservation] 📡 Response status:', response.status);

      if (!response.ok) {
        let errorData = null;
        try {
          errorData = await response.json();
          console.error('[createRestaurantReservation] ❌ Error response:', errorData);
        } catch (parseError) {
          const textError = await response.text();
          console.error('[createRestaurantReservation] ❌ Error text:', textError);
        }

        throw new Error(
          errorData?.detail || errorData?.message || `Error al crear reserva: ${response.status} ${response.statusText}`
        );
      }

      const reservation = await response.json();
      console.log('[createRestaurantReservation] ✅ Reserva creada:', reservation);

      return reservation;
    } catch (error) {
      console.error('[createRestaurantReservation] ❌ Error completo:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Error desconocido al crear la reserva');
    }
  },

  // Crear una reserva de tour
  createTourReservation: async (
    reservationData: TourReservationRequest
  ): Promise<TourReservationResponse> => {
    try {
      console.log('[createTourReservation] 📤 Enviando reserva de tour:', reservationData);
      
      // Obtener token del localStorage o cookies
      const token = getAuthToken();
      
      if (!token) {
        throw new Error('No se encontró token de autenticación. Por favor, inicia sesión.');
      }

      const response = await fetch(
        buildApiUrl('/tours/reservations'),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify(reservationData),
        }
      );

      console.log('[createTourReservation] 📡 Response status:', response.status);

      if (!response.ok) {
        let errorData = null;
        try {
          errorData = await response.json();
          console.error('[createTourReservation] ❌ Error response:', errorData);
        } catch (parseError) {
          const textError = await response.text();
          console.error('[createTourReservation] ❌ Error text:', textError);
        }

        throw new Error(
          errorData?.detail || errorData?.message || `Error al crear reserva de tour: ${response.status} ${response.statusText}`
        );
      }

      const reservation = await response.json();
      console.log('[createTourReservation] ✅ Reserva de tour creada:', reservation);

      return reservation;
    } catch (error) {
      console.error('[createTourReservation] ❌ Error completo:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Error desconocido al crear la reserva de tour');
    }
  },

  // Obtener URL de imagen principal
  getMainImageUrl: async (type: BookingType, id: number): Promise<string | null> => {
    try {
      if (type === 'restaurant') {
        const images = await establishmentService.getRestaurantImages(id);
        if (images.length > 0) {
          return establishmentService.getRestaurantImageFileUrl(id, images[0].id);
        }
      } else {
        // Para tours, necesitaríamos implementar getTourImages
        // Por ahora, devolvemos null
        return null;
      }
    } catch (error) {
      console.warn(`No images found for ${type} ${id}:`, error);
    }

    return null;
  },

  // Formatear fecha para el backend (YYYY-MM-DD)
  formatDateForAPI: (date: Date): string => {
    return date.toISOString().split('T')[0];
  },

  // Validar si una fecha es válida para reserva
  isValidBookingDate: (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date >= today;
  },

  // Verificar si un día de la semana está abierto según los horarios
  isDayOpen: (date: Date, openingHours: any): boolean => {
    if (!openingHours) {
      // Si no hay horarios configurados, asumimos que está abierto
      return true;
    }

    // Obtener el nombre del día en inglés (lowercase)
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = dayNames[date.getDay()];

    // Verificar si existe configuración para ese día
    const daySchedule = openingHours[dayName];

    // Si no hay horario definido para ese día, está cerrado
    return daySchedule !== undefined && daySchedule !== null;
  },
};
