// Servicio para establecimientos y gestión de horarios en VibeTripFront
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';
import type { OwnerOut } from '@/services/ownerService';

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// Tipos para Restaurant - Según documentación backend
export interface RestaurantCreate {
  owner_id: number;
  title: string;
  description: string; // Required by API
  capacity: number; // Required by API - Capacidad del restaurante (número de personas)
  contact_email: string; // Required by API
  // Ubicación - Required by API
  country: string;
  locality: string; // Required by API
  place_id: string; // Required by API
  postal_code: string; // Required by API
  additional_info: string; // Required by API
  formatted_address: string; // Required by API
  latitude: number; // Required by API
  longitude: number; // Required by API
  // Opcionales
  contact_phone?: string;
  social_networks?: string[];
  website?: string;
}

export interface RestaurantOut {
  id: number;
  owner_id: number;
  title: string;
  description?: string;
  capacity?: number;
  contact_email?: string;
  contact_phone?: string;
  country?: string;
  locality?: string;
  place_id?: string;
  postal_code?: string;
  additional_info?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  social_networks?: string[];
  website?: string;
  review_score?: number;
  verified_score?: number | null; // Average rating from verified reviews only
  total_score?: number | null;
  verified_reviews_count: number; // Total number of verified reviews (default: 0)
  unverified_reviews_count: number; // Total number of unverified reviews (default: 0)
  menu_pdf_url?: string;
  menu_pdf_filename?: string;
  menu_pdf_size?: number;
  menu_pdf_uploaded_at?: string;
}

// Tipos para disponibilidad de horarios
export interface TimeSlot {
  start_time: string;
  capacity: number;
}

export interface DaySlots {
  [dayOfWeek: string]: string[] | TimeSlot[];
}

// Respuesta de disponibilidad - puede ser un objeto con slots o un array directo
export type AvailabilityResponse = 
  | {
      date?: string;
      slots: DaySlots | TimeSlot[];
    }
  | TimeSlot[]; // Respuesta directa del endpoint /availability/slots con fecha

// Tipos para Tours Agency - Según documentación backend
export interface ToursAgencyCreate {
  owner_id: number;
  title: string;
  description: string; // Required by API
  contact_email: string; // Required by API
  // Ubicación - Required by API
  country: string;
  locality: string; // Required by API
  place_id: string; // Required by API
  postal_code: string; // Required by API
  additional_info: string; // Required by API
  formatted_address: string; // Required by API
  latitude: number; // Required by API
  longitude: number; // Required by API
}

export interface ToursAgencyOut {
  id: number;
  owner_id: number;
  title: string;
  description?: string;
  country?: string;
  locality?: string;
  place_id?: string;
  postal_code?: string;
  additional_info?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  contact_phone?: string;
  contact_email?: string;
  social_networks?: string[];
  website?: string;
  review_score?: number;
}

// Tipos para Tours - Según documentación backend
export interface TourOut {
  id: number;
  agency_id: number;
  description: string;
  title: string;
  capacity: number;
  price: string;
  score?: number | null;
  verified_score?: number | null; // Average rating from verified reviews only
  total_score?: number | null;
  verified_reviews_count: number; // Total number of verified reviews (default: 0)
  unverified_reviews_count: number; // Total number of unverified reviews (default: 0)
  country: string;
  locality: string;
  place_id: string;
  postal_code: string;
  additional_info: string;
  formatted_address: string;
  latitude: number;
  longitude: number;
}

// Tipos para Tours - Según documentación backend
export interface TourCreate {
  agency_id: number;
  title: string;
  description?: string;
  price?: number;
  duration?: string;
}

export interface EstablishmentAttributes {
  email?: string;
  name?: string;
  type?: string; // Agregado para coincidir con el backend
  description?: string;
  contact_phone?: string;
  contact_email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  website?: string;
  social_networks?: string[]; // Ahora es un array de strings
  // Otros campos actualizables según backend
}

// Tipos para actualizar restaurantes y agencias de tours
export interface RestaurantAttributes {
  title?: string;
  description?: string;
  capacity?: number;
  contact_phone?: string;
  contact_email?: string;
  social_networks?: string[];
  website?: string;
}

export interface ToursAgencyAttributes {
  title?: string;
  description?: string;
  contact_phone?: string;
  contact_email?: string;
  social_networks?: string[];
  website?: string;
}

export interface EstablishmentOut {
  id: number;
  email: string;
  contact_phone?: string;
  contact_email?: string;
  name?: string;
  social_networks?: string[];
  website?: string;
  description?: string;
  type?: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  // Campos de ubicación desde Google Places API
  place_id?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  locality?: string;
  postal_code?: string;
  additional_info?: string;
  [key: string]: any; // Para campos adicionales del backend
}

export interface DaySchedule {
  opening_hour: number, // Hour as integer 0-23
  closing_hour: number, // Hour as integer 0-23
}

export interface EstablishmentAvailabilityBase {
  establishment_id: number,
  capacity: number, // Number of people per slot
  duration: number, // Duration of each slot in hours (integer)
  monday?: DaySchedule,
  tuesday?: DaySchedule,
  wednesday?: DaySchedule,
  thursday?: DaySchedule,
  friday?: DaySchedule,
  saturday?: DaySchedule,
  sunday?: DaySchedule
}

export type EstablishmentAvailabilityCreate = EstablishmentAvailabilityBase;
export type EstablishmentAvailabilityUpdate = EstablishmentAvailabilityBase;
export type EstablishmentAvailabilityOut = EstablishmentAvailabilityBase;

// export interface EstablishmentAvailabilityOut {
//   establishment_id: number,
//   capacity: string,
//   duration: string,
//   monday?: DaySchedule,
//   tuesday?: DaySchedule,
//   wednesday?: DaySchedule,
//   thursday?: DaySchedule,
//   friday?: DaySchedule,
//   saturday?: DaySchedule,
//   sunday?: DaySchedule,
// }

// Tipos para Imágenes
export interface EstablishmentImageOut {
  id: number;
  establishment_id: number;
  image_url: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  created_at?: string;
}
export type EstablishmentImageUploadResponse = EstablishmentImageOut;

// Tipos para Videos
export interface EstablishmentVideoOut {
  id: number;
  establishment_id: number;
  video_url: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  duration?: number;
  created_at?: string;
}
export type EstablishmentVideoUploadResponse = EstablishmentVideoOut;

// Interfaz para filtros de restaurantes con soporte de bounding box geográfico
export interface RestaurantFilters {
  skip?: number;
  limit?: number;
  search?: string;
  min_score?: number;
  max_score?: number;
  min_lat?: number;  // Latitud mínima del bounding box (-90 a 90)
  max_lat?: number;  // Latitud máxima del bounding box (-90 a 90)
  min_lng?: number;  // Longitud mínima del bounding box (-180 a 180)
  max_lng?: number;  // Longitud máxima del bounding box (-180 a 180)
}

export const establishmentService = {
  // POST /api/v1/restaurants/ - Crear restaurante
  createRestaurant: async (
    data: RestaurantCreate,
    token: string
  ): Promise<RestaurantOut> => {
    // Log de datos enviados
    console.log('🔵 Creando restaurante con datos:', JSON.stringify(data, null, 2));
    
    const res = await safeFetch(
      buildApiUrl('/restaurants/'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
      console.log('📥 Respuesta del servidor:', JSON.stringify(responseData, null, 2));
    } catch (e) {
      console.error('❌ Error al parsear respuesta JSON:', e);
    }

    if (!res.ok) {
      console.error('🔴 Error HTTP:', res.status, res.statusText);
      console.error('🔴 Datos de error:', responseData);
      
      // Para errores 422, mostrar detalles de validación
      if (res.status === 422 && responseData && typeof responseData === 'object') {
        console.error('🔴 Detalles de validación 422:', responseData);
        if ('detail' in responseData) {
          const detail = responseData.detail;
          console.error('🔴 Detail completo:', JSON.stringify(detail, null, 2));
          
          // Si es un array de errores de validación
          if (Array.isArray(detail)) {
            detail.forEach((err, index: number) => {
              console.error(`🔴 Error ${index + 1}:`, JSON.stringify(err, null, 2));
            });
          }
        }
      }
      
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al crear restaurante'
      );
      throw new Error(msg);
    }

    console.log('✅ Restaurante creado exitosamente');
    return responseData as RestaurantOut;
  },

  // POST /api/v1/tours-agencies/ - Crear agencia de tours
  createToursAgency: async (
    data: ToursAgencyCreate,
    token: string
  ): Promise<ToursAgencyOut> => {
    // Log de datos enviados
    console.log('🔵 Creando agencia de tours con datos:', JSON.stringify(data, null, 2));
    
    const res = await safeFetch(
      buildApiUrl('/tours-agencies/'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
      console.log('📥 Respuesta del servidor:', JSON.stringify(responseData, null, 2));
    } catch (e) {
      console.error('❌ Error al parsear respuesta JSON:', e);
    }

    if (!res.ok) {
      console.error('🔴 Error HTTP:', res.status, res.statusText);
      console.error('🔴 Datos de error:', responseData);
      
      // Para errores 422, mostrar detalles de validación
      if (res.status === 422 && responseData && typeof responseData === 'object') {
        console.error('🔴 Detalles de validación 422:', responseData);
        if ('detail' in responseData) {
          const detail = responseData.detail;
          console.error('🔴 Detail completo:', JSON.stringify(detail, null, 2));
          
          // Si es un array de errores de validación
          if (Array.isArray(detail)) {
            detail.forEach((err, index: number) => {
              console.error(`🔴 Error ${index + 1}:`, JSON.stringify(err, null, 2));
            });
          }
        }
      }
      
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al crear agencia de tours'
      );
      throw new Error(msg);
    }

    console.log('✅ Agencia de tours creada exitosamente');
    return responseData as ToursAgencyOut;
  },

  // GET /api/v1/restaurants/ - Listar restaurantes con filtros opcionales incluyendo bounding box geográfico
  listRestaurants: async (token: string, filters: RestaurantFilters = {}): Promise<RestaurantOut[]> => {
    try {
      // Construir URL con todos los parámetros de filtrado
      const url = new URL(buildApiUrl('/restaurants/'));
      
      // Paginación
      if (filters.skip !== undefined) url.searchParams.append('skip', filters.skip.toString());
      if (filters.limit !== undefined) url.searchParams.append('limit', filters.limit.toString());
      
      // Filtros generales
      if (filters.search) url.searchParams.append('search', filters.search);
      if (filters.min_score !== undefined) url.searchParams.append('min_score', filters.min_score.toString());
      if (filters.max_score !== undefined) url.searchParams.append('max_score', filters.max_score.toString());
      
      // Filtros geográficos (bounding box)
      if (filters.min_lat !== undefined) url.searchParams.append('min_lat', filters.min_lat.toString());
      if (filters.max_lat !== undefined) url.searchParams.append('max_lat', filters.max_lat.toString());
      if (filters.min_lng !== undefined) url.searchParams.append('min_lng', filters.min_lng.toString());
      if (filters.max_lng !== undefined) url.searchParams.append('max_lng', filters.max_lng.toString());
      
      console.log('🔍 Fetching restaurants from:', url.toString());
      
      const res = await safeFetch(url.toString(), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      console.log('📊 Response status:', res.status);

      let responseData: unknown = null;
      try {
        responseData = await res.json();
        console.log('📄 Response data length:', Array.isArray(responseData) ? responseData.length : 'not array');
      } catch (e) {
        console.error('❌ Error parsing JSON:', e);
      }

      if (!res.ok) {
        console.error('❌ HTTP error:', res.status, res.statusText);
        if (res.status === 404) {
          return []; // Return empty array if no restaurants found
        }
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al obtener restaurantes'
        );
        throw new Error(msg);
      }

      const result = responseData as RestaurantOut[];
      console.log('✅ Restaurants retrieved:', result.length);
      return result;
    } catch (error) {
      console.error('❌ Error fetching restaurants:', error);
      
      if (error instanceof TypeError) {
        throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
      }
      throw error;
    }
  },

  // GET /api/v1/tours-agencies/ - Listar todas las agencias de tours
  // NOTA: Este endpoint no está disponible en el backend (405 Method Not Allowed)
  // Usar getOwnerToursAgencies en su lugar
  listToursAgencies: async (token: string): Promise<ToursAgencyOut[]> => {
    const res = await safeFetch(
      buildApiUrl('/tours-agencies/'),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch (e) {
      // Error parsing JSON
    }

    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener agencias de tours'
      );
      throw new Error(msg);
    }

    // If no ownerId provided, we need to get the current user first
    // This is a fallback for backward compatibility
    console.warn('⚠️ listToursAgencies called without ownerId. Getting current user first...');
    try {
      const currentUser = await establishmentService.getCurrentUser(token);
      if (currentUser.role !== 'company' || !currentUser.id) {
        throw new Error('Usuario no es una empresa o no tiene ID');
      }
      return await establishmentService.getOwnerToursAgencies(currentUser.id);
    } catch (error) {
      console.error('❌ Error obteniendo agencias de tours:', error);
      throw error;
    }
  },

  // GET /api/v1/owners/{owner_id} - Obtener información del owner
  getOwner: async (ownerId: number, token: string): Promise<OwnerOut> => {
    const res = await safeFetch(
      buildApiUrl(`/owners/${ownerId}`),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error('No se pudo obtener el owner');
    }

    const data = await res.json();
    return data;
  },

  // GET /api/v1/restaurants/owner/{owner_id} - Obtener restaurantes de un owner
  getOwnerRestaurants: async (ownerId: number): Promise<RestaurantOut[]> => {
    const res = await safeFetch(buildApiUrl(`/restaurants/owner/${ownerId}`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener restaurantes del owner ${ownerId}`);
      return [];
    }
    
    const data = await res.json();
    return data as RestaurantOut[];
  },

  // GET /api/v1/tours-agencies/owner/{owner_id} - Obtener agencias de un owner
  getOwnerToursAgencies: async (ownerId: number): Promise<ToursAgencyOut[]> => {
    const res = await safeFetch(buildApiUrl(`/tours-agencies/owner/${ownerId}`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener agencias del owner ${ownerId}`);
      return [];
    }
    
    const data = await res.json();
    return data as ToursAgencyOut[];
  },

  // GET /api/v1/tours/ - Listar todos los tours
  listTours: async (token?: string): Promise<TourOut[]> => {
    try {
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      
      const res = await safeFetch(
        buildApiUrl('/tours/'),
        {
          method: 'GET',
          headers,
        }
      );

      if (!res.ok) {
        const errorText = await res.text();
        console.warn(`No se pudieron obtener los tours. Status: ${res.status}`, errorText);
        return [];
      }

      const data = await res.json();
      return data as TourOut[];
    } catch (error) {
      console.error('Error en listTours:', error);
      // Retornar array vacío en vez de propagar el error
      return [];
    }
  },

  // GET /api/v1/tours/agency/{agency_id} - Obtener tours de una agencia
  getAgencyTours: async (agencyId: number): Promise<TourOut[]> => {
    const res = await safeFetch(buildApiUrl(`/tours/agency/${agencyId}`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener tours de la agencia ${agencyId}`);
      return [];
    }
    
    const data = await res.json();
    return data as TourOut[];
  },

  // GET /api/v1/tours/{tour_id} - Obtener tour por ID
  getTour: async (tourId: number, token: string): Promise<TourOut> => {
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}`),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error('No se pudo obtener el tour');
    }

    const data = await res.json();
    return data as TourOut;
  },

  // GET /api/v1/tours/{tour_id}/images - Obtener imágenes del tour
  getTourImages: async (tourId: number): Promise<EstablishmentImageOut[]> => {
    const res = await safeFetch(buildApiUrl(`/tours/${tourId}/images`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener imágenes del tour ${tourId}`);
      return [];
    }
    
    const data = await res.json();
    return data as EstablishmentImageOut[];
  },

  // GET /api/v1/tours/{tour_id}/images/{image_id}/file - URL de imagen de tour
  getTourImageUrl: (tourId: number, imageId: number): string => {
    return buildApiUrl(`/tours/${tourId}/images/${imageId}/file`);
  },

  // GET /api/v1/restaurants/{restaurant_id} - Obtener restaurante por ID
  getRestaurant: async (restaurantId: number, token: string): Promise<RestaurantOut> => {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/${restaurantId}`),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error('No se pudo obtener el restaurante');
    }

    const data = await res.json();
    return data as RestaurantOut;
  },

  // GET /api/v1/tours-agencies/{tours_agency_id} - Obtener agencia por ID
  getToursAgency: async (toursAgencyId: number, token: string): Promise<ToursAgencyOut> => {
    const res = await safeFetch(
      buildApiUrl(`/tours-agencies/${toursAgencyId}`),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error('No se pudo obtener la agencia de tours');
    }

    const data = await res.json();
    return data as ToursAgencyOut;
  },

  // GET /api/v1/restaurants/{restaurant_id}/images - Obtener imágenes del restaurante
  getRestaurantImages: async (restaurantId: number): Promise<EstablishmentImageOut[]> => {
    const res = await safeFetch(buildApiUrl(`/restaurants/${restaurantId}/images`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener imágenes del restaurante ${restaurantId}`);
      return [];
    }
    
    const data = await res.json();
    return data as EstablishmentImageOut[];
  },

  // GET /api/v1/tours-agencies/{tours_agency_id}/images - Obtener imágenes de la agencia
  getToursAgencyImages: async (toursAgencyId: number): Promise<EstablishmentImageOut[]> => {
    const res = await safeFetch(buildApiUrl(`/tours-agencies/${toursAgencyId}/images`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener imágenes de la agencia ${toursAgencyId}`);
      return [];
    }
    
    const data = await res.json();
    return data as EstablishmentImageOut[];
  },

  // GET /api/v1/restaurants/{restaurant_id}/images/{image_id}/file - URL de imagen de restaurante
  getRestaurantImageUrl: (restaurantId: number, imageId: number): string => {
    return buildApiUrl(`/restaurants/${restaurantId}/images/${imageId}/file`);
  },

  // GET /api/v1/tours-agencies/{tours_agency_id}/images/{image_id}/file - URL de imagen de agencia
  getToursAgencyImageUrl: (toursAgencyId: number, imageId: number): string => {
    return buildApiUrl(`/tours-agencies/${toursAgencyId}/images/${imageId}/file`);
  },

  // POST /api/v1/restaurants/{restaurant_id}/images - Subir imagen de restaurante
  uploadRestaurantImage: async (restaurantId: number, file: File, token: string): Promise<EstablishmentImageOut> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(buildApiUrl(`/restaurants/${restaurantId}/images`), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    
    if (!res.ok) {
      throw new Error('Error al subir imagen del restaurante');
    }
    
    const data = await res.json();
    return data as EstablishmentImageOut;
  },

  // POST /api/v1/tours-agencies/{tours_agency_id}/images - Subir imagen de agencia
  uploadToursAgencyImage: async (toursAgencyId: number, file: File, token: string): Promise<EstablishmentImageOut> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(buildApiUrl(`/tours-agencies/${toursAgencyId}/images`), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    
    if (!res.ok) {
      throw new Error('Error al subir imagen de la agencia');
    }
    
    const data = await res.json();
    return data as EstablishmentImageOut;
  },

  // DELETE /api/v1/restaurants/{restaurant_id}/images/{image_id} - Eliminar imagen de restaurante
  deleteRestaurantImage: async (restaurantId: number, imageId: number, token: string): Promise<void> => {
    const res = await safeFetch(buildApiUrl(`/restaurants/${restaurantId}/images/${imageId}`), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    if (!res.ok) {
      throw new Error('Error al eliminar imagen del restaurante');
    }
  },

  // DELETE /api/v1/tours-agencies/{tours_agency_id}/images/{image_id} - Eliminar imagen de agencia
  deleteToursAgencyImage: async (toursAgencyId: number, imageId: number, token: string): Promise<void> => {
    const res = await safeFetch(buildApiUrl(`/tours-agencies/${toursAgencyId}/images/${imageId}`), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    if (!res.ok) {
      throw new Error('Error al eliminar imagen de la agencia');
    }
  },

  // GET /api/v1/restaurants/{restaurant_id}/videos - Obtener videos del restaurante
  getRestaurantVideos: async (restaurantId: number): Promise<EstablishmentVideoOut[]> => {
    const res = await safeFetch(buildApiUrl(`/restaurants/${restaurantId}/videos`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener videos del restaurante ${restaurantId}`);
      return [];
    }
    
    const data = await res.json();
    return data as EstablishmentVideoOut[];
  },

  // GET /api/v1/tours-agencies/{tours_agency_id}/videos - Obtener videos de la agencia
  getToursAgencyVideos: async (toursAgencyId: number): Promise<EstablishmentVideoOut[]> => {
    const res = await safeFetch(buildApiUrl(`/tours-agencies/${toursAgencyId}/videos`));
    
    if (!res.ok) {
      console.warn(`No se pudieron obtener videos de la agencia ${toursAgencyId}`);
      return [];
    }
    
    const data = await res.json();
    return data as EstablishmentVideoOut[];
  },

  // GET /api/v1/restaurants/{restaurant_id}/videos/{video_id}/file - URL de video de restaurante
  getRestaurantVideoUrl: (restaurantId: number, videoId: number): string => {
    return buildApiUrl(`/restaurants/${restaurantId}/videos/${videoId}/file`);
  },

  // GET /api/v1/tours-agencies/{tours_agency_id}/videos/{video_id}/file - URL de video de agencia
  getToursAgencyVideoUrl: (toursAgencyId: number, videoId: number): string => {
    return buildApiUrl(`/tours-agencies/${toursAgencyId}/videos/${videoId}/file`);
  },

  // POST /api/v1/restaurants/{restaurant_id}/videos - Subir video de restaurante
  uploadRestaurantVideo: async (restaurantId: number, file: File, token: string): Promise<EstablishmentVideoOut> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(buildApiUrl(`/restaurants/${restaurantId}/videos`), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    
    if (!res.ok) {
      throw new Error('Error al subir video del restaurante');
    }
    
    const data = await res.json();
    return data as EstablishmentVideoOut;
  },

  // POST /api/v1/tours-agencies/{tours_agency_id}/videos - Subir video de agencia
  uploadToursAgencyVideo: async (toursAgencyId: number, file: File, token: string): Promise<EstablishmentVideoOut> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(buildApiUrl(`/tours-agencies/${toursAgencyId}/videos`), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    
    if (!res.ok) {
      throw new Error('Error al subir video de la agencia');
    }
    
    const data = await res.json();
    return data as EstablishmentVideoOut;
  },

  // DELETE /api/v1/restaurants/{restaurant_id}/videos/{video_id} - Eliminar video de restaurante
  deleteRestaurantVideo: async (restaurantId: number, videoId: number, token: string): Promise<void> => {
    const res = await safeFetch(buildApiUrl(`/restaurants/${restaurantId}/videos/${videoId}`), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    if (!res.ok) {
      throw new Error('Error al eliminar video del restaurante');
    }
  },

  // DELETE /api/v1/tours-agencies/{tours_agency_id}/videos/{video_id} - Eliminar video de agencia
  deleteToursAgencyVideo: async (toursAgencyId: number, videoId: number, token: string): Promise<void> => {
    const res = await safeFetch(buildApiUrl(`/tours-agencies/${toursAgencyId}/videos/${videoId}`), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    if (!res.ok) {
      throw new Error('Error al eliminar video de la agencia');
    }
  },

  // GET /api/v1/establishments - Listar establecimientos
  listEstablishments: async (token: string): Promise<EstablishmentOut[]> => {
    const res = await safeFetch(
      buildApiUrl('/establishments'),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener establecimientos'
      );
      throw new Error(msg);
    }

    return responseData as EstablishmentOut[];
  },

  // PUT /api/v1/restaurants/{restaurant_id} - Actualizar restaurante
  updateRestaurant: async (
    restaurantId: number,
    data: RestaurantAttributes,
    token: string
  ): Promise<RestaurantOut> => {
    console.log('🔵 Actualizando restaurante:', restaurantId, 'con datos:', JSON.stringify(data, null, 2));
    
    const res = await safeFetch(
      buildApiUrl(`/restaurants/${restaurantId}`),
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    let responseText: string = '';
    
    try {
      // Intentar leer como texto primero para debugging
      responseText = await res.text();
      console.log('📥 Respuesta del servidor (texto):', responseText);
      
      // Intentar parsear como JSON
      if (responseText.trim()) {
        try {
          responseData = JSON.parse(responseText);
          console.log('📥 Respuesta del servidor (JSON):', JSON.stringify(responseData, null, 2));
        } catch (parseError) {
          console.error('❌ Error al parsear respuesta JSON:', parseError);
          console.error('❌ Texto de respuesta:', responseText);
          responseData = responseText; // Usar el texto como fallback
        }
      } else {
        console.warn('⚠️ Respuesta vacía del servidor');
        responseData = {};
      }
    } catch (e) {
      console.error('❌ Error al leer respuesta:', e);
    }

    if (!res.ok) {
      console.error('🔴 Error HTTP:', res.status, res.statusText);
      console.error('🔴 URL:', buildApiUrl(`/restaurants/${restaurantId}`));
      console.error('🔴 Payload enviado:', JSON.stringify(data, null, 2));
      console.error('🔴 Datos de error:', responseData);
      console.error('🔴 Texto de respuesta:', responseText);
      
      // Para errores 422, mostrar detalles de validación
      if (res.status === 422) {
        if (responseData && typeof responseData === 'object' && Object.keys(responseData).length > 0) {
          console.error('🔴 Detalles de validación 422:', responseData);
          if ('detail' in responseData) {
            const detail = (responseData as any).detail;
            console.error('🔴 Detail completo:', JSON.stringify(detail, null, 2));
            
            // Si es un array de errores de validación, formatear mensaje detallado
            if (Array.isArray(detail)) {
              const validationErrors = detail.map((err: any, index: number) => {
                console.error(`🔴 Error ${index + 1}:`, JSON.stringify(err, null, 2));
                const loc = Array.isArray(err.loc) ? err.loc.join('.') : 'campo';
                const msg = err.msg || 'Error de validación';
                return `${loc}: ${msg}`;
              }).join('; ');
              
              const msg = validationErrors || extractErrorMessageFromResponse(
                responseData,
                res.statusText || 'Error de validación al actualizar restaurante'
              );
              throw new Error(msg);
            }
          }
        } else {
          // Si no hay detalles, el problema podría ser con el payload
          console.error('🔴 Error 422 sin detalles. Verificar que el payload sea válido.');
          throw new Error('Error de validación: El servidor rechazó los datos. Verifica que todos los campos sean válidos.');
        }
      }
      
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al actualizar restaurante'
      );
      console.error('🔴 Mensaje de error extraído:', msg);
      throw new Error(msg);
    }

    console.log('✅ Restaurante actualizado exitosamente');
    return responseData as RestaurantOut;
  },

  // PUT /api/v1/tours-agencies/{tours_agency_id} - Actualizar agencia de tours
  updateToursAgency: async (
    toursAgencyId: number,
    data: ToursAgencyAttributes,
    token: string
  ): Promise<ToursAgencyOut> => {
    console.log('🔵 Actualizando agencia de tours:', toursAgencyId, 'con datos:', JSON.stringify(data, null, 2));
    
    const res = await safeFetch(
      buildApiUrl(`/tours-agencies/${toursAgencyId}`),
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
      console.log('📥 Respuesta del servidor:', JSON.stringify(responseData, null, 2));
    } catch (e) {
      console.error('❌ Error al parsear respuesta JSON:', e);
    }

    if (!res.ok) {
      console.error('🔴 Error HTTP:', res.status, res.statusText);
      console.error('🔴 Datos de error:', responseData);
      
      // Para errores 422, mostrar detalles de validación
      if (res.status === 422 && responseData && typeof responseData === 'object') {
        console.error('🔴 Detalles de validación 422:', responseData);
        if ('detail' in responseData) {
          const detail = (responseData as any).detail;
          console.error('🔴 Detail completo:', JSON.stringify(detail, null, 2));
          
          // Si es un array de errores de validación, formatear mensaje detallado
          if (Array.isArray(detail)) {
            const validationErrors = detail.map((err: any, index: number) => {
              console.error(`🔴 Error ${index + 1}:`, JSON.stringify(err, null, 2));
              const loc = Array.isArray(err.loc) ? err.loc.join('.') : 'campo';
              const msg = err.msg || 'Error de validación';
              return `${loc}: ${msg}`;
            }).join('; ');
            
            const msg = validationErrors || extractErrorMessageFromResponse(
              responseData,
              res.statusText || 'Error de validación al actualizar agencia de tours'
            );
            throw new Error(msg);
          }
        }
      }
      
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al actualizar agencia de tours'
      );
      console.error('🔴 Mensaje de error extraído:', msg);
      throw new Error(msg);
    }

    console.log('✅ Agencia de tours actualizada exitosamente');
    return responseData as ToursAgencyOut;
  },

  // PUT /api/v1/restaurants/{restaurant_id}/location - Actualizar ubicación del restaurante
  updateRestaurantLocation: async (
    restaurantId: number,
    location: { 
      place_id?: string;
      formatted_address?: string; 
      latitude?: number; 
      longitude?: number;
      country?: string;
      locality?: string;
      postal_code?: string;
      additional_info?: string;
    },
    token: string
  ): Promise<any> => {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/${restaurantId}/location`),
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(location),
      }
    );
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        await res.json().catch(() => ({})),
        'Error actualizando ubicación del restaurante'
      );
      throw new Error(msg);
    }
    return res.json();
  },

  // PUT /api/v1/tours-agencies/{tours_agency_id}/location - Actualizar ubicación de la agencia de tours
  updateToursAgencyLocation: async (
    toursAgencyId: number,
    location: { 
      place_id?: string;
      formatted_address?: string; 
      latitude?: number; 
      longitude?: number;
      country?: string;
      locality?: string;
      postal_code?: string;
      additional_info?: string;
    },
    token: string
  ): Promise<any> => {
    const res = await safeFetch(
      buildApiUrl(`/tours-agencies/${toursAgencyId}/location`),
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(location),
      }
    );
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        await res.json().catch(() => ({})),
        'Error actualizando ubicación de la agencia de tours'
      );
      throw new Error(msg);
    }
    return res.json();
  },

  // DEPRECATED: Use updateRestaurant or updateToursAgency instead
  // PUT /api/v1/establishments/{establishment_id} - Actualizar datos del establecimiento
  updateEstablishment: async (
    establishmentId: number,
    data: EstablishmentAttributes,
    token: string
  ): Promise<EstablishmentAttributes> => {
    console.warn('⚠️ updateEstablishment is deprecated. Use updateRestaurant or updateToursAgency instead.');
    throw new Error('updateEstablishment is deprecated. Use updateRestaurant or updateToursAgency based on establishment type.');
  },

  // DEPRECATED: Use updateRestaurantLocation or updateToursAgencyLocation instead
  // PUT /api/v1/establishments/{establishment_id}/location - Actualizar ubicación del establecimiento
  updateEstablishmentLocation: async (
    establishmentId: number,
    location: { 
      place_id?: string;
      formatted_address?: string; 
      latitude?: number; 
      longitude?: number;
      country?: string;
      locality?: string;
      postal_code?: string;
      additional_info?: string;
    },
    token: string
  ): Promise<any> => {
    console.warn('⚠️ updateEstablishmentLocation is deprecated. Use updateRestaurantLocation or updateToursAgencyLocation instead.');
    throw new Error('updateEstablishmentLocation is deprecated. Use updateRestaurantLocation or updateToursAgencyLocation based on establishment type.');
  },

  // POST /api/v1/restaurants/{restaurant_id}/availability - Crear horarios de apertura (for restaurants)
  // POST /api/v1/tours-agencies/{tours_agency_id}/availability - Crear horarios de apertura (for tours agencies)
  createOpeningHours: async (
    establishmentId: number,
    data: EstablishmentAvailabilityCreate,
    establishmentType: 'restaurant' | 'tours_agency',
    token?: string
  ): Promise<EstablishmentAvailabilityOut> => {
    let endpoint: string;
    if (establishmentType === 'restaurant') {
      endpoint = `/restaurants/${establishmentId}/availability`;
    } else {
      endpoint = `/tours-agencies/${establishmentId}/availability`;
    }
    
    console.log('[createOpeningHours] 🔗 Construyendo endpoint:');
    console.log('[createOpeningHours] 🔗   - establishmentType:', establishmentType);
    console.log('[createOpeningHours] 🔗   - establishmentId:', establishmentId);
    console.log('[createOpeningHours] 🔗   - endpoint final:', endpoint);
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    const res = await safeFetch(buildApiUrl(endpoint), {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 400) {
        throw new Error('Error de validación. Verifica los datos enviados.');
      }
      if (res.status === 404) {
        throw new Error('Establecimiento no encontrado');
      }
      if (res.status === 409) {
        throw new Error(
          'Este establecimiento ya tiene horarios configurados. Usa PUT para actualizarlos.'
        );
      }
      let msg = res.statusText || 'Error al crear horarios';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }

    let estAvailabilityOut = responseData as EstablishmentAvailabilityOut;
    estAvailabilityOut.establishment_id = establishmentId;
    return estAvailabilityOut;
  },

  // PUT /api/v1/restaurants/{restaurant_id}/availability - Actualizar horarios (for restaurants)
  // PUT /api/v1/tours-agencies/{tours-agencies_id}/availability - Actualizar horarios (for tours agencies)
  updateOpeningHours: async (
    establishmentId: number,
    data: EstablishmentAvailabilityUpdate,
    establishmentType: 'restaurant' | 'tours_agency',
    token?: string
  ): Promise<EstablishmentAvailabilityOut> => {
    const endpoint = establishmentType === 'restaurant' 
      ? `/restaurants/${establishmentId}/availability`
      : `/tours-agencies/${establishmentId}/availability`;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    const res = await safeFetch(
      buildApiUrl(endpoint),
      {
        method: 'PUT',
        headers,
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 400) {
        throw new Error('Error de validación. Verifica los datos enviados.');
      }
      if (res.status === 404) {
        throw new Error(
          'No se encontraron horarios para este establecimiento. Usa POST para crearlos.'
        );
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al actualizar horarios'
      );
      throw new Error(msg);
    }

    let estAvailabilityOut = responseData as EstablishmentAvailabilityOut;
    estAvailabilityOut.establishment_id = establishmentId;
    return estAvailabilityOut;
  },

  // GET /api/v1/restaurants/{restaurant_id}/availability - Obtener horarios (for restaurants)
  // GET /api/v1/tours-agencies/{tours_agency_id}/availability - Obtener horarios (for tours agencies)
  // Retorna null si no hay horarios definidos (404)
  getOpeningHours: async (
    establishmentId: number,
    establishmentType: 'restaurant' | 'tours_agency'
  ): Promise<EstablishmentAvailabilityOut | null> => {
    const endpoint = establishmentType === 'restaurant' 
      ? `/restaurants/${establishmentId}/availability`
      : `/tours-agencies/${establishmentId}/availability`;
    
    const res = await safeFetch(
      buildApiUrl(endpoint),
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 404) {
        // No hay horarios definidos - esto es válido, no es un error
        console.info('No hay horarios definidos para este establecimiento (404)');
        return null;
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener horarios'
      );
      throw new Error(msg);
    }

    let estAvailabilityOut = responseData as EstablishmentAvailabilityOut;
    estAvailabilityOut.establishment_id = establishmentId;
    return estAvailabilityOut;
  },

  // ===================== IMÁGENES =====================
  // GET /api/v1/establishments/{establishment_id}/images
  getImages: async (establishmentId: number): Promise<EstablishmentImageOut[]> => {
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/images`));
    let data: unknown = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        data,
        res.statusText || 'Error al obtener imágenes'
      );
      throw new Error(msg);
    }
    return data as EstablishmentImageOut[];
  },

  // POST /api/v1/establishments/{establishment_id}/images
  uploadImage: async (
    establishmentId: number,
    file: File,
    token: string
  ): Promise<EstablishmentImageUploadResponse> => {
    const form = new FormData();
    form.append('file', file);
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/images`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    let data: unknown = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        data,
        res.statusText || 'Error al subir imagen'
      );
      throw new Error(msg);
    }
    return data as EstablishmentImageUploadResponse;
  },

  // DELETE /api/v1/establishments/{establishment_id}/images/{image_id}
  deleteImage: async (
    establishmentId: number,
    imageId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/images/${imageId}`), {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      let data: unknown = null;
      try { data = await res.json(); } catch {}
      const msg = extractErrorMessageFromResponse(
        data,
        res.statusText || 'Error al eliminar imagen'
      );
      throw new Error(msg);
    }
  },

  // GET /api/v1/establishments/{establishment_id}/images/{image_id}/file
  getImageFileUrl: (
    establishmentId: number,
    imageId: number
  ): string => buildApiUrl(`/establishments/${establishmentId}/images/${imageId}/file`),

  // ===================== VIDEOS =====================
  // GET /api/v1/establishments/{establishment_id}/videos
  getVideos: async (establishmentId: number): Promise<EstablishmentVideoOut[]> => {
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/videos`));
    let data: unknown = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Error al obtener videos';
      if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        msg = (d.detail as string) || (d.error as string) || (d.message as string) || msg;
      }
      throw new Error(msg);
    }
    return data as EstablishmentVideoOut[];
  },

  // POST /api/v1/establishments/{establishment_id}/videos
  uploadVideo: async (
    establishmentId: number,
    file: File,
    token: string
  ): Promise<EstablishmentVideoUploadResponse> => {
    const form = new FormData();
    form.append('file', file);
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/videos`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    let data: unknown = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Error al subir video';
      if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        msg = (d.detail as string) || (d.error as string) || (d.message as string) || msg;
      }
      throw new Error(msg);
    }
    return data as EstablishmentVideoUploadResponse;
  },

  // DELETE /api/v1/establishments/{establishment_id}/videos/{video_id}
  deleteVideo: async (
    establishmentId: number,
    videoId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/videos/${videoId}`), {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      let msg = res.statusText || 'Error al eliminar video';
      let data: unknown = null;
      try { data = await res.json(); } catch {}
      if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        msg = (d.detail as string) || (d.error as string) || (d.message as string) || msg;
      }
      throw new Error(msg);
    }
  },

  // GET /api/v1/establishments/{establishment_id}/videos/{video_id}/file
  getVideoFileUrl: (
    establishmentId: number,
    videoId: number
  ): string => buildApiUrl(`/establishments/${establishmentId}/videos/${videoId}/file`),

  // GET /api/v1/establishments - Lista todos los establecimientos (público)
  getPublicEstablishments: async (): Promise<EstablishmentOut[]> => {
    const res = await safeFetch(
      buildApiUrl('/establishments'),
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      let msg = res.statusText || 'Error al obtener establecimientos';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }

    return responseData as EstablishmentOut[];
  },

  // GET /api/v1/establishments/{establishment_id} - Vista pública (sin autenticación)
  getPublicEstablishment: async (establishmentId: number): Promise<EstablishmentOut> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}`),
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Establecimiento no encontrado');
      }
      let msg = res.statusText || 'Error al obtener establecimiento';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }

    return responseData as EstablishmentOut;
  },

  // GET /api/v1/establishments/{establishment_id}/activities - Obtener actividades de un establecimiento
  getEstablishmentActivities: async (establishmentId: number): Promise<any[]> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/activities`),
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 404) {
        return []; // Si no hay actividades, retornar array vacío
      }
      let msg = res.statusText || 'Error al obtener actividades del establecimiento';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }

    return responseData as any[];
  },

  // ===================== USUARIO ACTUAL =====================
  // GET /api/v1/auth/me
  getCurrentUser: async (token: string): Promise<{
    id: number;
    email: string;
    name?: string;
    description?: string;
    contact_phone?: string;
    contact_email?: string;
    website?: string;
    address?: string;
    role: string;
    type?: string;
    city?: string;
    country?: string;
    phone?: string;
    place_id?: string;
    formatted_address?: string;
    latitude?: number;
    longitude?: number;
    locality?: string;
    postal_code?: string;
    additional_info?: string;
    social_networks?: string[];
    [key: string]: any;
  }> => {
    const res = await safeFetch(buildApiUrl('/auth/me'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    let data: unknown = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      throw new Error('No se pudo obtener el usuario actual');
    }
    // El backend devuelve { id, email, ..., role, ... }
    return data as {
      id: number;
      email: string;
      name?: string;
      description?: string;
      contact_phone?: string;
      contact_email?: string;
      website?: string;
      address?: string;
      role: string;
      type?: string;
      city?: string;
      country?: string;
      phone?: string;
      place_id?: string;
      formatted_address?: string;
      latitude?: number;
      longitude?: number;
      locality?: string;
      postal_code?: string;
      additional_info?: string;
      social_networks?: string[];
      [key: string]: any;
    };
  },

  // DISPONIBILIDAD DE HORARIOS
  
  // GET /api/v1/restaurants/{restaurant_id}/availability/slots
  getRestaurantAvailability: async (
    restaurantId: number,
    date?: string
  ): Promise<AvailabilityResponse> => {
    const url = new URL(buildApiUrl(`/restaurants/${restaurantId}/availability/slots`));
    if (date) {
      url.searchParams.append('date', date);
    }

    const res = await safeFetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const errorMsg = await extractErrorMessageFromResponse(res, 'Error al obtener disponibilidad del restaurante');
      throw new Error(errorMsg);
    }

    const data = await res.json();
    return data as AvailabilityResponse;
  },

  // GET /api/v1/tours/{tour_id}/availability/slots
  getTourAvailability: async (
    tourId: number,
    date?: string
  ): Promise<AvailabilityResponse> => {
    const url = new URL(buildApiUrl(`/tours/${tourId}/availability/slots`));
    if (date) {
      url.searchParams.append('date', date);
    }

    const res = await safeFetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const errorMsg = await extractErrorMessageFromResponse(res, 'Error al obtener disponibilidad del tour');
      throw new Error(errorMsg);
    }

    const data = await res.json();
    return data as AvailabilityResponse;
  },

  // GET /api/v1/tours/{tour_id} - Obtener información de un tour  
  getTourById: async (tourId: number): Promise<TourOut> => {
    const res = await safeFetch(buildApiUrl(`/tours/${tourId}`), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const errorMsg = await extractErrorMessageFromResponse(res, 'Error al obtener información del tour');
      throw new Error(errorMsg);
    }

    const data = await res.json();
    return data as TourOut;
  },

  // GET /api/v1/restaurants/{restaurant_id}/images/{image_id}/file
  getRestaurantImageFileUrl: (restaurantId: number, imageId: number): string => {
    return buildApiUrl(`/restaurants/${restaurantId}/images/${imageId}/file`);
  },

  // GET /api/v1/tours/{tour_id}/images/{image_id}/file  
  getTourImageFileUrl: (tourId: number, imageId: number): string => {
    return buildApiUrl(`/tours/${tourId}/images/${imageId}/file`);
  },

  // ===================== ELIMINACIÓN DE ESTABLECIMIENTOS =====================
  // Nota: El backend actualmente NO tiene endpoints DELETE para restaurantes y tours agencies completos.
  // Estos métodos están preparados para cuando se implementen en el futuro.
  // Por ahora, retornan un error indicando que la funcionalidad no está disponible.

  // DELETE /api/v1/restaurants/{restaurant_id} - Eliminar restaurante (NO IMPLEMENTADO EN BACKEND)
  deleteRestaurant: async (restaurantId: number, token: string): Promise<void> => {
    throw new Error('La eliminación de restaurantes aún no está implementada en el backend. Por favor, contacta al administrador del sistema.');
    
    // Código preparado para cuando esté disponible:
    /*
    const res = await safeFetch(
      buildApiUrl(`/restaurants/${restaurantId}`),
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorMsg = await extractErrorMessageFromResponse(res, 'Error al eliminar el restaurante');
      throw new Error(errorMsg);
    }
    */
  },

  // DELETE /api/v1/tours-agencies/{tours_agency_id} - Eliminar agencia de tours (NO IMPLEMENTADO EN BACKEND)
  deleteToursAgency: async (toursAgencyId: number, token: string): Promise<void> => {
    throw new Error('La eliminación de agencias de tours aún no está implementada en el backend. Por favor, contacta al administrador del sistema.');
    
    // Código preparado para cuando esté disponible:
    /*
    const res = await safeFetch(
      buildApiUrl(`/tours-agencies/${toursAgencyId}`),
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorMsg = await extractErrorMessageFromResponse(res, 'Error al eliminar la agencia de tours');
      throw new Error(errorMsg);
    }
    */
  },
};
