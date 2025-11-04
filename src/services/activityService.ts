// Servicio de actividades para VibeTripFront
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

export interface ActivityIn {
  titulo: string;
  descripcion: string;
  tipo: 'alojamiento' | 'experiencia' | 'culinario';
  ubicacion?: string;
  precio?: number;
}

export interface ActivityOut {
  id: number;
  titulo: string;
  descripcion: string;
  tipo: 'alojamiento' | 'experiencia' | 'culinario';
  ubicacion?: string;
  precio?: number | string; // El backend puede devolver string
}

// Mapper: ActivityOut -> app's Activity shape
export type AppActivity = {
  id: number;
  name: string;
  type: string;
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
  availableDates?: string[];
  media?: { photos: string[] };
};

const mapActivityOutToApp = (a: ActivityOut): AppActivity => {
  // Convertir precio a número si viene como string
  const precio =
    typeof a.precio === 'string' ? parseFloat(a.precio) : (a.precio ?? 0);

  // Generar rating y reviews aleatorios basados en el ID para consistencia
  const seed = a.id;
  const rating = 3 + ((seed * 7) % 20) / 10; // Rating entre 3.0 y 5.0
  const reviews = 50 + ((seed * 13) % 450); // Reviews entre 50 y 500

  return {
    id: a.id,
    name: a.titulo,
    type: a.tipo,
    rating: Math.round(rating * 10) / 10, // Redondear a 1 decimal
    reviews: reviews,
    price: precio,
    location: {
      country: 'Argentina',
      city: a.ubicacion ?? '',
      neighborhood: '',
      address: a.ubicacion ?? '',
      coordinates: { lat: 0, lng: 0 },
    },
    image: '/placeholder.svg',
    trending: seed % 3 === 0, // Aproximadamente 1/3 son trending
    description: a.descripcion,
    availableDates: [],
    media: { photos: ['/placeholder.svg'] },
  };
};

export const activityService = {
  // GET /api/v1/activities/ - Lista todas las actividades (sin autenticación) con paginación
  getActivities: async (skip: number = 0, limit: number = 20): Promise<ActivityOut[]> => {
    try {
      // Construir URL con parámetros de paginación
      const url = new URL(buildApiUrl('/activities/'));
      url.searchParams.append('skip', skip.toString());
      url.searchParams.append('limit', limit.toString());
      
      console.log('🔍 Fetching activities from:', url.toString());
      
      const res = await fetch(url.toString(), {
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
          throw new Error('No se encontraron actividades');
        }
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al obtener actividades'
        );
        throw new Error(msg);
      }

      const result = responseData as ActivityOut[];
      console.log('✅ Activities retrieved:', result.length);
      return result;
    } catch (error) {
      console.error('❌ Error fetching activities:', error);
      console.error('❌ Error type:', error instanceof TypeError ? 'TypeError' : error instanceof Error ? 'Error' : 'Unknown');
      console.error('❌ Error message:', error instanceof Error ? error.message : String(error));
      
      // Distinguir entre errores de red y errores del servidor
      if (error instanceof TypeError) {
        console.error('❌ TypeError - Possible network issue.');
        throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
      } else if (error instanceof Error && error.message.includes('500')) {
        throw new Error(
          'Error del servidor. Nuestro equipo está trabajando para solucionarlo.'
        );
      } else if (error instanceof Error && error.message.includes('404')) {
        throw new Error(
          'Servicio no disponible temporalmente. Intenta nuevamente en unos minutos.'
        );
      } else {
        throw new Error(
          'Error del servidor. Nuestro equipo está trabajando para solucionarlo.'
        );
      }
    }
  },

  // GET /api/v1/establishments/{id}/activities - Lista actividades del establecimiento específico
  getEstablishmentActivities: async (establishmentId: number, token: string): Promise<ActivityOut[]> => {
    try {
      const listUrl = buildApiUrl(`/establishments/${establishmentId}/activities`);
      console.log('🔍 Fetching establishment activities from:', listUrl);
      
      const res = await fetch(listUrl, {
        method: 'GET',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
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
          throw new Error('No se encontraron actividades para este establecimiento');
        }
        if (res.status === 401 || res.status === 403) {
          throw new Error('No autorizado. Debes iniciar sesión como establecimiento.');
        }
        const msg = extractErrorMessageFromResponse(
          responseData,
          res.statusText || 'Error al obtener actividades'
        );
        throw new Error(msg);
      }

      const result = responseData as ActivityOut[];
      console.log('✅ Establishment activities retrieved:', result.length);
      return result;
    } catch (error) {
      console.error('❌ Error fetching establishment activities:', error);
      console.error('❌ Error type:', error instanceof TypeError ? 'TypeError' : error instanceof Error ? 'Error' : 'Unknown');
      console.error('❌ Error message:', error instanceof Error ? error.message : String(error));
      
      // Distinguir entre errores de red y errores del servidor
      if (error instanceof TypeError) {
        console.error('❌ TypeError - Possible network issue.');
        throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
      } else if (error instanceof Error && error.message.includes('500')) {
        throw new Error(
          'Error del servidor. Nuestro equipo está trabajando para solucionarlo.'
        );
      } else if (error instanceof Error && error.message.includes('404')) {
        throw new Error(
          'Servicio no disponible temporalmente. Intenta nuevamente en unos minutos.'
        );
      } else {
        throw new Error(
          'Error del servidor. Nuestro equipo está trabajando para solucionarlo.'
        );
      }
    }
  },

  // GET /api/v1/activities/{id} - Obtiene una actividad por ID
  getActivityById: async (id: number): Promise<ActivityOut> => {
    const res = await fetch(buildApiUrl(`/activities/${id}`), {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Actividad no encontrada');
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener actividad'
      );
      throw new Error(msg);
    }

    return responseData as ActivityOut;
  },

  // POST /api/v1/activities/ - Crea una nueva actividad (requiere JWT con role=establishment)
  createActivity: async (
    activity: ActivityIn,
    token: string
  ): Promise<ActivityOut> => {
    const res = await fetch(buildApiUrl('/activities/'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(activity),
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
        throw new Error(
          'No autorizado. Debes iniciar sesión como establecimiento.'
        );
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al crear actividad'
      );
      throw new Error(msg);
    }

    return responseData as ActivityOut;
  },

  // PUT /api/v1/activities/{id} - Actualiza una actividad (requiere JWT con role=establishment)
  updateActivity: async (
    id: number,
    activity: Partial<ActivityIn>,
    token: string
  ): Promise<ActivityOut> => {
    const res = await fetch(buildApiUrl(`/activities/${id}`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(activity),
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
        throw new Error(
          'No autorizado. Solo el propietario del establecimiento puede actualizar esta actividad.'
        );
      }
      if (res.status === 404) {
        throw new Error('Actividad no encontrada');
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al actualizar actividad'
      );
      throw new Error(msg);
    }

    return responseData as ActivityOut;
  },

  // Helper: obtiene actividades y las mapea al formato de la app
  // OPTIMIZADO: Ya no carga todas las imágenes de golpe para mejorar rendimiento
  fetchAppActivities: async (skip: number = 0, limit: number = 20): Promise<AppActivity[]> => {
    console.log('🎬 fetchAppActivities started with pagination:', { skip, limit });
    try {
      const activities = await activityService.getActivities(skip, limit);
      console.log('🔄 Mapping activities:', activities.length);
      const mapped = activities.map(mapActivityOutToApp);
      
      // IMPORTANTE: NO cargamos las imágenes aquí para mejorar el rendimiento inicial
      // Las imágenes se cargarán bajo demanda cuando se necesiten (lazy loading)
      // Esto reduce drásticamente el tiempo de carga inicial de la página
      
      console.log('✅ fetchAppActivities completed:', mapped.length);
      return mapped;
    } catch (error) {
      console.error('❌ fetchAppActivities failed:', error);
      throw error;
    }
  },

  // Helper: Carga imágenes para una actividad específica (lazy loading)
  loadActivityImages: async (activityId: number): Promise<string[]> => {
    try {
      const { activityMediaService } = await import('./activityMediaService');
      const images = await activityMediaService.getImages(activityId);
      if (images.length > 0) {
        return images.map(img => 
          activityMediaService.getImageFileUrl(activityId, img.id)
        );
      }
      return [];
    } catch (error) {
      console.error(`Error loading images for activity ${activityId}:`, error);
      return [];
    }
  },

  // Helper: obtiene una actividad por ID y la mapea al formato de la app
  fetchAppActivityById: async (id: number): Promise<AppActivity> => {
    const activity = await activityService.getActivityById(id);
    const appActivity = mapActivityOutToApp(activity);
    
    // Intentar cargar imágenes de la API
    try {
      const { activityMediaService } = await import('./activityMediaService');
      const images = await activityMediaService.getImages(id);
      if (images.length > 0) {
        const imageUrls = images.map(img => 
          activityMediaService.getImageFileUrl(id, img.id)
        );
        appActivity.media = { 
          photos: imageUrls 
        };
        appActivity.image = imageUrls[0]; // Primera imagen como principal
      }
    } catch (error) {
      console.error('Error loading activity images:', error);
      // Continuar con la imagen placeholder si hay error
    }
    
    return appActivity;
  },

  // Helper: obtiene actividades del establecimiento autenticado y las mapea al formato de la app
  fetchEstablishmentAppActivities: async (establishmentId: number, token: string): Promise<AppActivity[]> => {
    console.log('🎬 fetchEstablishmentAppActivities started');
    try {
      const activities = await activityService.getEstablishmentActivities(establishmentId, token);
      console.log('🔄 Mapping establishment activities:', activities.length);
      const mapped = activities.map(mapActivityOutToApp);
      console.log('✅ fetchEstablishmentAppActivities completed:', mapped.length);
      return mapped;
    } catch (error) {
      console.error('❌ fetchEstablishmentAppActivities failed:', error);
      throw error;
    }
  },
};
