// Servicio para establecimientos y gestión de horarios en VibeTripFront
import { buildApiUrl } from '@/lib/api-config';

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// Tipos para Establishement - Actualizados según documentación backend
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

// Tipos para Opening Hours - Actualizados según documentación backend
// El backend espera campos planos (monday_open_hour, monday_close_hour), NO objetos anidados
export interface OpeningHoursCreate {
  establishment_id: number;
  monday_open_hour?: string;    // Formato: "HH:MM" (ej: "09:00")
  monday_close_hour?: string;   // Formato: "HH:MM" (ej: "18:00")
  tuesday_open_hour?: string;
  tuesday_close_hour?: string;
  wednesday_open_hour?: string;
  wednesday_close_hour?: string;
  thursday_open_hour?: string;
  thursday_close_hour?: string;
  friday_open_hour?: string;
  friday_close_hour?: string;
  saturday_open_hour?: string;
  saturday_close_hour?: string;
  sunday_open_hour?: string;    // null o ausente = cerrado ese día
  sunday_close_hour?: string;
}

export interface OpeningHoursUpdate {
  monday_open_hour?: string;
  monday_close_hour?: string;
  tuesday_open_hour?: string;
  tuesday_close_hour?: string;
  wednesday_open_hour?: string;
  wednesday_close_hour?: string;
  thursday_open_hour?: string;
  thursday_close_hour?: string;
  friday_open_hour?: string;
  friday_close_hour?: string;
  saturday_open_hour?: string;
  saturday_close_hour?: string;
  sunday_open_hour?: string;
  sunday_close_hour?: string;
}

export interface OpeningHoursOut {
  id: number;
  establishment_id: number;
  monday_open_hour?: string;
  monday_close_hour?: string;
  tuesday_open_hour?: string;
  tuesday_close_hour?: string;
  wednesday_open_hour?: string;
  wednesday_close_hour?: string;
  thursday_open_hour?: string;
  thursday_close_hour?: string;
  friday_open_hour?: string;
  friday_close_hour?: string;
  saturday_open_hour?: string;
  saturday_close_hour?: string;
  sunday_open_hour?: string;
  sunday_close_hour?: string;
}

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
export interface EstablishmentImageUploadResponse extends EstablishmentImageOut {}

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
export interface EstablishmentVideoUploadResponse extends EstablishmentVideoOut {}

export const establishmentService = {
  // PUT /api/v1/establishments/{establishment_id} - Actualizar datos del establecimiento
  updateEstablishment: async (
    establishmentId: number,
    data: EstablishmentAttributes,
    token: string
  ): Promise<EstablishmentAttributes> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}`),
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
    } catch {}

    if (!res.ok) {
      let msg = res.statusText || 'Error al actualizar establecimiento';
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

    return responseData as EstablishmentAttributes;
  },

  // PUT /api/v1/establishments/{establishment_id}/location - Actualizar ubicación del establecimiento
  updateEstablishmentLocation: async (
    establishmentId: number,
    location: { formatted_address?: string; latitude?: number; longitude?: number },
    token: string
  ): Promise<any> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/location`),
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(location),
      }
    );
    if (!res.ok) throw new Error('Error actualizando ubicación');
    return res.json();
  },

  // POST /api/v1/establishment-opening-hours - Crear horarios de apertura
  createOpeningHours: async (
    data: OpeningHoursCreate
  ): Promise<OpeningHoursOut> => {
    const res = await safeFetch(buildApiUrl('/establishment-opening-hours'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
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

    return responseData as OpeningHoursOut;
  },

  // PUT /api/v1/establishment-opening-hours/{establishment_id} - Actualizar horarios
  updateOpeningHours: async (
    establishmentId: number,
    data: OpeningHoursUpdate
  ): Promise<OpeningHoursOut> => {
    const res = await safeFetch(
      buildApiUrl(`/establishment-opening-hours/${establishmentId}`),
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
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
      let msg = res.statusText || 'Error al actualizar horarios';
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

    return responseData as OpeningHoursOut;
  },

  // GET /api/v1/establishment-opening-hours/{establishment_id} - Obtener horarios
  getOpeningHours: async (
    establishmentId: number
  ): Promise<OpeningHoursOut> => {
    const res = await safeFetch(
      buildApiUrl(`/establishment-opening-hours/${establishmentId}`),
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
        throw new Error(
          'No se encontraron horarios para este establecimiento.'
        );
      }
      let msg = res.statusText || 'Error al obtener horarios';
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

    return responseData as OpeningHoursOut;
  },

  // ===================== IMÁGENES =====================
  // GET /api/v1/establishments/{establishment_id}/images
  getImages: async (establishmentId: number): Promise<EstablishmentImageOut[]> => {
    const res = await safeFetch(buildApiUrl(`/establishments/${establishmentId}/images`));
    let data: unknown = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Error al obtener imágenes';
      if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        msg = (d.detail as string) || (d.error as string) || (d.message as string) || msg;
      }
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
      let msg = res.statusText || 'Error al subir imagen';
      if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        msg = (d.detail as string) || (d.error as string) || (d.message as string) || msg;
      }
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
      let msg = res.statusText || 'Error al eliminar imagen';
      let data: unknown = null;
      try { data = await res.json(); } catch {}
      if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        msg = (d.detail as string) || (d.error as string) || (d.message as string) || msg;
      }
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
};
