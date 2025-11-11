// Servicio para gestión de reservas (booking) en VibeTripFront
import { establishmentService, type RestaurantOut, type TourOut, type AvailabilityResponse, type TimeSlot } from './establishmentService';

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
    
    if (Array.isArray(availabilityResponse.slots)) {
      // Si es un array de TimeSlot (cuando se proporciona fecha específica)
      availabilityResponse.slots.forEach((slot: TimeSlot) => {
        slots.push({
          time: slot.time,
          availableSpots: slot.available_capacity,
          maxCapacity: slot.total_capacity,
          isAvailable: slot.available_capacity > 0,
        });
      });
    } else {
      // Si es un objeto con días de la semana
      // Para el caso actual, asumiremos que necesitamos procesar el día actual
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
              time: slot.time,
              availableSpots: slot.available_capacity,
              maxCapacity: slot.total_capacity,
              isAvailable: slot.available_capacity > 0,
            });
          }
        });
      }
    }
    
    return slots.sort((a, b) => a.time.localeCompare(b.time));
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
};
