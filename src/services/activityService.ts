// Servicio de actividades para VibeTripFront

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/activities`;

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
  const precio = typeof a.precio === 'string' ? parseFloat(a.precio) : (a.precio ?? 0);
  
  return {
    id: a.id,
    name: a.titulo,
    type: a.tipo,
    rating: 0,
    reviews: 0,
    price: precio,
    location: {
      country: 'Argentina',
      city: a.ubicacion ?? '',
      neighborhood: '',
      address: a.ubicacion ?? '',
      coordinates: { lat: 0, lng: 0 },
    },
    image: '/placeholder.jpg',
    trending: false,
    description: a.descripcion,
    availableDates: [],
    media: { photos: [] },
  };
};

export const activityService = {
  // GET /api/v1/activities/ - Lista todas las actividades
  getActivities: async (): Promise<ActivityOut[]> => {
    console.log('📡 Fetching activities from:', BASE_URL);
    const res = await fetch(BASE_URL, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    
    console.log('📊 Response status:', res.status, res.statusText);
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
      console.log('📦 Response data:', responseData);
    } catch (e) {
      console.error('❌ Error parsing JSON:', e);
    }
    
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('No se encontraron actividades');
      }
      let msg = res.statusText || 'Error al obtener actividades';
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
    
    return responseData as ActivityOut[];
  },

  // GET /api/v1/activities/{id} - Obtiene una actividad por ID
  getActivityById: async (id: number): Promise<ActivityOut> => {
    const res = await fetch(`${BASE_URL}/${id}`, {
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
      let msg = res.statusText || 'Error al obtener actividad';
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
    
    return responseData as ActivityOut;
  },

  // POST /api/v1/activities/ - Crea una nueva actividad (requiere JWT con role=establishment)
  createActivity: async (activity: ActivityIn, token: string): Promise<ActivityOut> => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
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
        throw new Error('No autorizado. Debes iniciar sesión como establecimiento.');
      }
      let msg = res.statusText || 'Error al crear actividad';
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
    
    return responseData as ActivityOut;
  },

  // Helper: obtiene actividades y las mapea al formato de la app
  fetchAppActivities: async (): Promise<AppActivity[]> => {
    console.log('🔄 fetchAppActivities: Starting...');
    const activities = await activityService.getActivities();
    console.log('🔄 fetchAppActivities: Got', activities.length, 'activities');
    const mapped = activities.map(mapActivityOutToApp);
    console.log('✅ fetchAppActivities: Mapped to', mapped.length, 'AppActivities');
    return mapped;
  },

  // Helper: obtiene una actividad por ID y la mapea al formato de la app
  fetchAppActivityById: async (id: number): Promise<AppActivity> => {
    const activity = await activityService.getActivityById(id);
    return mapActivityOutToApp(activity);
  },
};
