// Servicio para imágenes de actividades en VibeTripFront
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err) {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// Tipos para Imágenes de Actividades
export interface ActivityImageOut {
  id: number;
  activity_id: number;
  image_url: string;
  filename: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface ActivityImageUploadResponse {
  id: number;
  activity_id: number;
  image_url: string;
  filename: string;
}

export const activityMediaService = {
  // POST /api/v1/activities/{id}/images - Subir imagen
  uploadImage: async (
    activityId: number,
    file: File,
    token: string
  ): Promise<ActivityImageUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(
      buildApiUrl(`/activities/${activityId}/images`),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      }
    );
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al subir imagen'
      );
      throw new Error(msg);
    }
    
    return responseData as ActivityImageUploadResponse;
  },

  // GET /api/v1/activities/{id}/images - Listar todas las imágenes
  getImages: async (
    activityId: number
  ): Promise<ActivityImageOut[]> => {
    const res = await safeFetch(
      buildApiUrl(`/activities/${activityId}/images`),
      {
        method: 'GET',
      }
    );
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener imágenes'
      );
      throw new Error(msg);
    }
    
    return responseData as ActivityImageOut[];
  },

  // DELETE /api/v1/activities/{id}/images/{image_id} - Eliminar imagen
  deleteImage: async (
    activityId: number,
    imageId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`/activities/${activityId}/images/${imageId}`),
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    
    if (!res.ok) {
      let responseData: unknown = null;
      try {
        responseData = await res.json();
      } catch {}
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al eliminar imagen'
      );
      throw new Error(msg);
    }
  },

  // GET /api/v1/activities/{id}/images/{image_id}/file - Obtener URL del archivo
  getImageFileUrl: (
    activityId: number,
    imageId: number
  ): string => {
    return buildApiUrl(`/activities/${activityId}/images/${imageId}/file`);
  },

  // Sube múltiples imágenes a la actividad
  uploadImages: async (
    activityId: number,
    files: File[],
    token: string
  ): Promise<ActivityImageUploadResponse[]> => {
    const results: ActivityImageUploadResponse[] = [];
    for (const file of files) {
      const res = await activityMediaService.uploadImage(activityId, file, token);
      results.push(res);
    }
    return results;
  },

  // Borra todas las imágenes de una actividad
  deleteAllImages: async (
    activityId: number,
    token: string
  ): Promise<void> => {
    const images = await activityMediaService.getImages(activityId);
    for (const img of images) {
      await activityMediaService.deleteImage(activityId, img.id, token);
    }
  },
};
