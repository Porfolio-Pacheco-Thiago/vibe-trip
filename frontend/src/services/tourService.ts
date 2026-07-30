// Servicio de tours para VibeTripFront
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

// Helper for safe fetch with error handling
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err) {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

export interface TourIn {
  title: string;
  description?: string;
  price?: number;
  capacity?: number;
  opening_hours?: string;
  duration?: number;
  country?: string;
  locality?: string;
  place_id?: string;
  postal_code?: string;
  additional_info?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
}

export interface TourOut {
  id: number;
  agency_id: number;
  title: string;
  description?: string;
  price?: number;
  capacity?: number;
  opening_hours?: string;
  duration?: number;
  country?: string;
  locality?: string;
  place_id?: string;
  postal_code?: string;
  additional_info?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  score?: number;
  created_at?: string;
  updated_at?: string;
}

// Mapper: TourOut -> app's Tour shape
export type AppTour = {
  id: number;
  name: string;
  rating: number;
  reviews: number;
  price: number;
  location: {
    country: string;
    city: string;
    neighborhood: string;
    address: string;
    coordinates: { lat: number; lng: number };
  };
  image: string;
  trending?: boolean;
  description?: string;
  schedule?: string;
  duration?: number;
  availableDates?: string[];
  media?: { photos: string[]; videos?: string[] };
  capacity?: number;
  agency_id: number;
  establishmentId?: number; // ID de la agencia (mismo que agency_id)
};

// Interfaz para filtros de tours con soporte de bounding box geográfico
export interface TourFilters {
  skip?: number;
  limit?: number;
  search?: string;
  min_price?: number;
  max_price?: number;
  min_score?: number;
  max_score?: number;
  min_lat?: number;  // Latitud mínima del bounding box (-90 a 90)
  max_lat?: number;  // Latitud máxima del bounding box (-90 a 90)
  min_lng?: number;  // Longitud mínima del bounding box (-180 a 180)
  max_lng?: number;  // Longitud máxima del bounding box (-180 a 180)
}

const mapTourOutToApp = (t: TourOut): AppTour => {
  // Preservar el precio original del backend (puede ser undefined, 0, o un número positivo)
  const price = typeof t.price === 'number' ? t.price : (t.price ?? 0);

  // Usar el score del backend o generar rating basado en el ID para consistencia
  const seed = t.id;
  const rating = t.score ?? (3 + ((seed * 7) % 20) / 10); // Rating entre 3.0 y 5.0
  const reviews = 50 + ((seed * 13) % 450); // Reviews entre 50 y 500

  return {
    id: t.id,
    agency_id: t.agency_id,
    establishmentId: t.agency_id, // Mapear agency_id a establishmentId para compatibilidad
    name: t.title,
    rating: Math.round(rating * 10) / 10, // Redondear a 1 decimal
    reviews: reviews,
    price: price,
    location: {
      country: t.country ?? 'Argentina',
      city: t.locality ?? '',
      neighborhood: '',
      address: t.formatted_address ?? '',
      coordinates: { 
        lat: t.latitude ?? 0, 
        lng: t.longitude ?? 0 
      },
    },
    image: '/placeholder.svg',
    trending: seed % 3 === 0, // Aproximadamente 1/3 son trending
    description: t.description,
    schedule: t.opening_hours,
    duration: t.duration,
    availableDates: [],
    media: { photos: ['/placeholder.svg'] },
    capacity: t.capacity,
  };
};

export const tourService = {
  // GET /api/v1/tours/ - Lista tours con filtros opcionales incluyendo bounding box geográfico
  getTours: async (filters: TourFilters = {}): Promise<TourOut[]> => {
    try {
      // Construir URL con todos los parámetros de filtrado
      const url = new URL(buildApiUrl('/tours/'));
      
      // Paginación
      if (filters.skip !== undefined) url.searchParams.append('skip', filters.skip.toString());
      if (filters.limit !== undefined) url.searchParams.append('limit', filters.limit.toString());
      
      // Filtros generales
      if (filters.search) url.searchParams.append('search', filters.search);
      if (filters.min_price !== undefined) url.searchParams.append('min_price', filters.min_price.toString());
      if (filters.max_price !== undefined) url.searchParams.append('max_price', filters.max_price.toString());
      if (filters.min_score !== undefined) url.searchParams.append('min_score', filters.min_score.toString());
      if (filters.max_score !== undefined) url.searchParams.append('max_score', filters.max_score.toString());
      
      // Filtros geográficos (bounding box)
      if (filters.min_lat !== undefined) url.searchParams.append('min_lat', filters.min_lat.toString());
      if (filters.max_lat !== undefined) url.searchParams.append('max_lat', filters.max_lat.toString());
      if (filters.min_lng !== undefined) url.searchParams.append('min_lng', filters.min_lng.toString());
      if (filters.max_lng !== undefined) url.searchParams.append('max_lng', filters.max_lng.toString());
      
      console.log('🔍 Fetching tours from:', url.toString());
      
      const res = await safeFetch(url.toString(), {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      console.log('📊 Response status:', res.status);

      let responseData: unknown = null;
      try {
        responseData = await res.json();
        console.log('📄 Response data:', responseData);
      } catch (e) {
        console.error('❌ Error parsing JSON:', e);
      }

      if (!res.ok) {
        console.error('❌ HTTP error:', res.status, res.statusText);
        if (res.status === 404) {
          throw new Error('No se encontraron tours');
        }
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al obtener tours'
        );
        throw new Error(msg);
      }

      const result = responseData as TourOut[];
      console.log('✅ Tours retrieved:', result.length);
      return result;
    } catch (error) {
      console.error('❌ Error fetching tours:', error);
      
      // Distinguir entre errores de red y errores del servidor
      if (error instanceof TypeError) {
        throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
      } else if (error instanceof Error && error.message.includes('500')) {
        throw new Error('Error del servidor. Nuestro equipo está trabajando para solucionarlo.');
      } else if (error instanceof Error && error.message.includes('404')) {
        throw new Error('Servicio no disponible temporalmente. Intenta nuevamente en unos minutos.');
      } else {
        throw error;
      }
    }
  },

  // GET /api/v1/tours/agency/{agency_id} - Lista tours de una agencia específica
  getAgencyTours: async (agencyId: number): Promise<TourOut[]> => {
    try {
      const listUrl = buildApiUrl(`/tours/agency/${agencyId}`);
      console.log('🔍 Fetching agency tours from:', listUrl);
      
      const res = await safeFetch(listUrl, {
        method: 'GET',
        headers: { 
          'Content-Type': 'application/json',
        },
      });

      console.log('📊 Response status:', res.status);

      let responseData: unknown = null;
      try {
        responseData = await res.json();
        console.log('📄 Response data:', responseData);
      } catch (e) {
        console.error('❌ Error parsing JSON:', e);
      }

      if (!res.ok) {
        console.error('❌ HTTP error:', res.status, res.statusText);
        if (res.status === 404) {
          return []; // Return empty array if no tours found
        }
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al obtener tours'
        );
        throw new Error(msg);
      }

      const result = responseData as TourOut[];
      console.log('✅ Agency tours retrieved:', result.length);
      return result;
    } catch (error) {
      console.error('❌ Error fetching agency tours:', error);
      
      if (error instanceof TypeError) {
        throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
      }
      throw error;
    }
  },

  // GET /api/v1/tours/{id} - Obtiene un tour por ID
  getTourById: async (id: number): Promise<TourOut> => {
    const res = await safeFetch(buildApiUrl(`/tours/${id}`), {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Tour no encontrado');
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener tour'
      );
      throw new Error(msg);
    }

    return responseData as TourOut;
  },

  // POST /api/v1/tours/ - Crea un nuevo tour (requiere JWT con role=owner)
  createTour: async (
    tour: TourIn,
    agencyId: number,
    token: string
  ): Promise<TourOut> => {
    const url = new URL(buildApiUrl('/tours/'));
    url.searchParams.append('agency_id', agencyId.toString());
    
    console.log('🔵 Creating tour:', { tour, agencyId, url: url.toString() });
    
    const res = await safeFetch(url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(tour),
    });

    console.log('📊 Response status:', res.status);

    let responseData: unknown = null;
    try {
      responseData = await res.json();
      console.log('📄 Response data:', responseData);
    } catch (e) {
      console.error('❌ Error parsing JSON:', e);
    }

    if (!res.ok) {
      console.error('❌ HTTP error:', res.status, res.statusText);
      console.error('❌ Response body:', responseData);
      
      if (res.status === 400) {
        // Extract more detailed error message for validation errors
        const detailedMsg = extractErrorMessageFromResponse(
          responseData,
          'Error de validación. Verifica los datos enviados.'
        );
        throw new Error(detailedMsg);
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error('No autorizado. Debes iniciar sesión como propietario de la agencia.');
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al crear tour'
      );
      throw new Error(msg);
    }

    return responseData as TourOut;
  },

  // PUT /api/v1/tours/{id} - Actualiza un tour (requiere JWT con role=owner)
  updateTour: async (
    id: number,
    tour: Partial<TourIn>,
    token: string
  ): Promise<TourOut> => {
    const res = await safeFetch(buildApiUrl(`/tours/${id}`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(tour),
    });

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 400) {
        throw new Error('Error de validación. Verifica los datos enviados.');
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error('No autorizado. Solo el propietario de la agencia puede actualizar este tour.');
      }
      if (res.status === 404) {
        throw new Error('Tour no encontrado');
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al actualizar tour'
      );
      throw new Error(msg);
    }

    return responseData as TourOut;
  },

  // Helper: obtiene tours con filtros opcionales y los mapea al formato de la app
  fetchAppTours: async (filters: TourFilters = {}): Promise<AppTour[]> => {
    console.log('🎬 fetchAppTours started with filters:', filters);
    try {
      const tours = await tourService.getTours(filters);
      console.log('🔄 Mapping tours:', tours.length);
      const mapped = tours.map(mapTourOutToApp);
      
      console.log('✅ fetchAppTours completed:', mapped.length);
      return mapped;
    } catch (error) {
      console.error('❌ fetchAppTours failed:', error);
      throw error;
    }
  },

  // Helper: Carga imágenes para un tour específico (lazy loading)
  loadTourImages: async (tourId: number): Promise<string[]> => {
    try {
      const { tourMediaService } = await import('./tourMediaService');
      const images = await tourMediaService.getImages(tourId);
      if (images.length > 0) {
        return images.map(img => 
          tourMediaService.getImageFileUrl(tourId, img.id)
        );
      }
      return [];
    } catch (error) {
      console.error(`Error loading images for tour ${tourId}:`, error);
      return [];
    }
  },

  // Helper: obtiene un tour por ID y lo mapea al formato de la app
  fetchAppTourById: async (id: number): Promise<AppTour> => {
    const tour = await tourService.getTourById(id);
    const appTour = mapTourOutToApp(tour);
    
    // Intentar cargar imágenes y videos de la API
    try {
      const { tourMediaService } = await import('./tourMediaService');
      
      // Cargar imágenes
      const images = await tourMediaService.getImages(id);
      const imageUrls = images.length > 0 
        ? images.map(img => tourMediaService.getImageFileUrl(id, img.id))
        : [];
      
      // Cargar videos
      const videos = await tourMediaService.getVideos(id);
      const videoUrls = videos.length > 0
        ? videos.map(vid => tourMediaService.getVideoFileUrl(id, vid.id))
        : [];
      
      // Combinar imágenes y videos en media
      if (imageUrls.length > 0 || videoUrls.length > 0) {
        appTour.media = { 
          photos: imageUrls,
          videos: videoUrls
        };
        if (imageUrls.length > 0) {
          appTour.image = imageUrls[0]; // Primera imagen como principal
        }
      }
    } catch (error) {
      console.error('Error loading tour media:', error);
      // Continuar con la imagen placeholder si hay error
    }
    
    // Try to load availability data (without token, public endpoint)
    try {
      const availability = await tourService.getAvailability(id, '');
      if (availability) {
        // Convert hours to minutes for duration
        appTour.duration = availability.duration * 60;
        
        // Convert availability days to schedule string
        const diasMap: Record<string, string> = {
          "monday": "Lunes",
          "tuesday": "Martes",
          "wednesday": "Miércoles",
          "thursday": "Jueves",
          "friday": "Viernes",
          "saturday": "Sábado",
          "sunday": "Domingo"
        };

        const bloques: Record<string, string[]> = {};
        
        Object.keys(diasMap).forEach(dayKey => {
          if (availability[dayKey]) {
            const opening = availability[dayKey].opening_hour;
            const closing = availability[dayKey].closing_hour;
            const timeRange = `${opening.toString().padStart(2, '0')}:00 - ${closing.toString().padStart(2, '0')}:00`;
            
            if (!bloques[timeRange]) {
              bloques[timeRange] = [];
            }
            bloques[timeRange].push(diasMap[dayKey]);
          }
        });

        // Create schedule string
        const scheduleArr = Object.entries(bloques).map(([timeRange, dias]) => {
          return `${dias.join(', ')}: ${timeRange}`;
        });
        
        if (scheduleArr.length > 0) {
          appTour.schedule = scheduleArr.join(' | ');
        }
      }
    } catch (error) {
      console.warn('No availability data found for tour:', error);
      // Continue without availability data
    }
    
    return appTour;
  },

  // Helper: obtiene tours de una agencia y los mapea al formato de la app
  fetchAgencyAppTours: async (agencyId: number): Promise<AppTour[]> => {
    console.log('🎬 fetchAgencyAppTours started');
    try {
      const tours = await tourService.getAgencyTours(agencyId);
      console.log('🔄 Mapping agency tours:', tours.length);
      const mapped = tours.map(mapTourOutToApp);
      console.log('✅ fetchAgencyAppTours completed:', mapped.length);
      return mapped;
    } catch (error) {
      console.error('❌ fetchAgencyAppTours failed:', error);
      throw error;
    }
  },

  // POST/PUT /api/v1/tours/{tour_id}/availability - Save tour availability
  saveAvailability: async (
    tourId: number,
    availability: Record<string, any>,
    token: string
  ): Promise<void> => {
    try {
      // First try to get existing availability to determine if we should POST or PUT
      let method = 'POST';
      try {
        const getRes = await safeFetch(buildApiUrl(`/tours/${tourId}/availability`), {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        
        if (getRes.ok) {
          // Availability exists, use PUT
          method = 'PUT';
        }
      } catch (e) {
        // Availability doesn't exist, use POST
        method = 'POST';
      }

      const res = await safeFetch(buildApiUrl(`/tours/${tourId}/availability`), {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(availability),
      });

      if (!res.ok) {
        let responseData: unknown = null;
        try {
          responseData = await res.json();
        } catch {}
        
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al guardar disponibilidad del tour'
        );
        throw new Error(msg);
      }
    } catch (error) {
      console.error('Error saving tour availability:', error);
      throw error;
    }
  },

  // GET /api/v1/tours/{tour_id}/availability - Get tour availability
  getAvailability: async (tourId: number, token: string): Promise<any> => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const res = await safeFetch(buildApiUrl(`/tours/${tourId}/availability`), {
        method: 'GET',
        headers,
      });

      if (!res.ok) {
        if (res.status === 404) {
          return null; // No availability set yet
        }
        let responseData: unknown = null;
        try {
          responseData = await res.json();
        } catch {}
        
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al obtener disponibilidad del tour'
        );
        throw new Error(msg);
      }

      return await res.json();
    } catch (error) {
      console.error('Error getting tour availability:', error);
      return null; // Return null instead of throwing for public access
    }
  },
};
