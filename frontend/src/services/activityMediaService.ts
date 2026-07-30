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

// Tipos para Videos de Actividades
export interface ActivityVideoOut {
  id: number;
  activity_id: number;
  video_url: string;
  filename: string;
  file_size: number;
  mime_type: string;
  duration?: number;
  uploaded_at: string;
}

export interface ActivityVideoUploadResponse {
  id: number;
  activity_id: number;
  video_url: string;
  filename: string;
}

export const activityMediaService = {
  // NOTE: Activity image/video endpoints are NOT available in the API
  // The API only supports /restaurants/{id}/images and /tours/{id}/images
  // These methods will fail until activity endpoints are added to the backend
  
  // POST /api/v1/activities/{id}/images - Subir imagen (NOT IMPLEMENTED IN API)
  uploadImage: async (
    activityId: number,
    file: File,
    token: string
  ): Promise<ActivityImageUploadResponse> => {
    throw new Error('Activity image upload endpoint is not available in the API. Activities do not have their own image endpoints.');
    
    // Original implementation (disabled):
    /*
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
    */
  },

  // GET /api/v1/activities/{id}/images - Listar todas las imágenes (NOT IMPLEMENTED IN API)
  getImages: async (
    activityId: number
  ): Promise<ActivityImageOut[]> => {
    // Activity image endpoints are not available in the API
    // Return empty array instead of throwing to prevent UI errors
    console.warn(`Activity image endpoint not available. Activity ID: ${activityId}`);
    return [];
    
    // Original implementation (disabled):
    /*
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
    */
  },

  // DELETE /api/v1/activities/{id}/images/{image_id} - Eliminar imagen (NOT IMPLEMENTED IN API)
  deleteImage: async (
    activityId: number,
    imageId: number,
    token: string
  ): Promise<void> => {
    throw new Error('Activity image delete endpoint is not available in the API.');
    
    // Original implementation (disabled):
    /*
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
    */
  },

  // GET /api/v1/activities/{id}/images/{image_id}/file - Obtener URL del archivo (NOT IMPLEMENTED IN API)
  getImageFileUrl: (
    activityId: number,
    imageId: number
  ): string => {
    // Activity image endpoints are not available in the API
    console.warn(`Activity image file URL endpoint not available. Activity ID: ${activityId}, Image ID: ${imageId}`);
    return '';
    // Original: return buildApiUrl(`/activities/${activityId}/images/${imageId}/file`);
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

  // VIDEOS
  // POST /api/v1/activities/{id}/videos - Subir video (NOT IMPLEMENTED IN API)
  uploadVideo: async (
    activityId: number,
    file: File,
    token: string
  ): Promise<ActivityVideoUploadResponse> => {
    throw new Error('Activity video upload endpoint is not available in the API. Activities do not have their own video endpoints.');
    
    // Original implementation (disabled):
    /*
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(
      buildApiUrl(`/activities/${activityId}/videos`),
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
        res.statusText || 'Error al subir video'
      );
      throw new Error(msg);
    }
    
    return responseData as ActivityVideoUploadResponse;
    */
  },

  // GET /api/v1/activities/{id}/videos - Listar todos los videos (NOT IMPLEMENTED IN API)
  getVideos: async (
    activityId: number
  ): Promise<ActivityVideoOut[]> => {
    // Activity video endpoints are not available in the API
    // Return empty array instead of throwing to prevent UI errors
    console.warn(`Activity video endpoint not available. Activity ID: ${activityId}`);
    return [];
    
    // Original implementation (disabled):
    /*
    const res = await safeFetch(
      buildApiUrl(`/activities/${activityId}/videos`),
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
        res.statusText || 'Error al obtener videos'
      );
      throw new Error(msg);
    }
    
    return responseData as ActivityVideoOut[];
    */
  },

  // DELETE /api/v1/activities/{id}/videos/{video_id} - Eliminar video (NOT IMPLEMENTED IN API)
  deleteVideo: async (
    activityId: number,
    videoId: number,
    token: string
  ): Promise<void> => {
    throw new Error('Activity video delete endpoint is not available in the API.');
    
    // Original implementation (disabled):
    /*
    const res = await safeFetch(
      buildApiUrl(`/activities/${activityId}/videos/${videoId}`),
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
        res.statusText || 'Error al eliminar video'
      );
      throw new Error(msg);
    }
    */
  },

  // GET /api/v1/activities/{id}/videos/{video_id}/file - Obtener URL del archivo (NOT IMPLEMENTED IN API)
  getVideoFileUrl: (
    activityId: number,
    videoId: number
  ): string => {
    // Activity video endpoints are not available in the API
    console.warn(`Activity video file URL endpoint not available. Activity ID: ${activityId}, Video ID: ${videoId}`);
    return '';
    // Original: return buildApiUrl(`/activities/${activityId}/videos/${videoId}/file`);
  },

  // Sube múltiples videos a la actividad
  uploadVideos: async (
    activityId: number,
    files: File[],
    token: string
  ): Promise<ActivityVideoUploadResponse[]> => {
    const results: ActivityVideoUploadResponse[] = [];
    for (const file of files) {
      const res = await activityMediaService.uploadVideo(activityId, file, token);
      results.push(res);
    }
    return results;
  },

  // Borra todos los videos de una actividad
  deleteAllVideos: async (
    activityId: number,
    token: string
  ): Promise<void> => {
    const videos = await activityMediaService.getVideos(activityId);
    for (const vid of videos) {
      await activityMediaService.deleteVideo(activityId, vid.id, token);
    }
  },
};
