// Servicio para imágenes y videos de establecimientos en VibeTripFront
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

// Tipos para Imágenes
export interface EstablishmentImage {
  id: number;
  establishment_id: number;
  image_url: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  created_at?: string;
}

export interface EstablishmentImageUploadResponse extends EstablishmentImage {}

// Tipos para Videos
export interface EstablishmentVideo {
  id: number;
  establishment_id: number;
  video_url: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  duration: number;
  created_at?: string;
}

export interface EstablishmentVideoUploadResponse extends EstablishmentVideo {}

type EstablishmentType = 'restaurant' | 'tours_agency';

function getMediaEndpoint(establishmentId: number, establishmentType: EstablishmentType, resource: 'images' | 'videos'): string {
  if (establishmentType === 'restaurant') {
    return `/restaurants/${establishmentId}/${resource}`;
  }
  // Tours agencies don't have media endpoints in the API, but we'll keep the generic endpoint as fallback
  return `/establishments/${establishmentId}/${resource}`;
}

export const establishmentMediaService = {
  // IMÁGENES
  // POST /api/v1/restaurants/{restaurant_id}/images (for restaurants)
  uploadImage: async (
    establishmentId: number,
    file: File,
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<EstablishmentImageUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await safeFetch(
      buildApiUrl(getMediaEndpoint(establishmentId, establishmentType, 'images')),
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
    return responseData as EstablishmentImageUploadResponse;
  },

  // GET /api/v1/restaurants/{restaurant_id}/images (for restaurants)
  getImages: async (
    establishmentId: number,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<EstablishmentImage[]> => {
    const res = await safeFetch(
      buildApiUrl(getMediaEndpoint(establishmentId, establishmentType, 'images')),
      {
        method: 'GET',
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      // If 404, return empty array (no images exist yet - this is fine)
      if (res.status === 404) {
        return [];
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener imágenes'
      );
      throw new Error(msg);
    }
    return responseData as EstablishmentImage[];
  },

  // DELETE /api/v1/restaurants/{restaurant_id}/images/{image_id} (for restaurants)
  deleteImage: async (
    establishmentId: number,
    imageId: number,
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`${getMediaEndpoint(establishmentId, establishmentType, 'images')}/${imageId}`),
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

  // GET /api/v1/restaurants/{restaurant_id}/images/{image_id}/file (for restaurants)
  getImageFileUrl: (
    establishmentId: number,
    imageId: number,
    establishmentType: EstablishmentType = 'restaurant'
  ): string => {
    return buildApiUrl(`${getMediaEndpoint(establishmentId, establishmentType, 'images')}/${imageId}/file`);
  },

  // Borra todas las imágenes de un establecimiento
  deleteAllImages: async (
    establishmentId: number,
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<void> => {
    // Obtener todas las imágenes primero
    const images = await establishmentMediaService.getImages(establishmentId, establishmentType);
    for (const img of images) {
      await establishmentMediaService.deleteImage(establishmentId, img.id, token, establishmentType);
    }
  },

  // Sube múltiples imágenes al establecimiento
  uploadImages: async (
    establishmentId: number,
    files: File[],
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<EstablishmentImageUploadResponse[]> => {
    const results: EstablishmentImageUploadResponse[] = [];
    for (const file of files) {
      const res = await establishmentMediaService.uploadImage(establishmentId, file, token, establishmentType);
      results.push(res);
    }
    return results;
  },

  // VIDEOS
  // POST /api/v1/restaurants/{restaurant_id}/videos (for restaurants)
  uploadVideo: async (
    establishmentId: number,
    file: File,
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<EstablishmentVideoUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await safeFetch(
      buildApiUrl(getMediaEndpoint(establishmentId, establishmentType, 'videos')),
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
    return responseData as EstablishmentVideoUploadResponse;
  },

  // GET /api/v1/restaurants/{restaurant_id}/videos (for restaurants)
  getVideos: async (
    establishmentId: number,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<EstablishmentVideo[]> => {
    const res = await safeFetch(
      buildApiUrl(getMediaEndpoint(establishmentId, establishmentType, 'videos')),
      {
        method: 'GET',
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      // If 404, return empty array (no videos exist yet - this is fine)
      if (res.status === 404) {
        return [];
      }
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener videos'
      );
      throw new Error(msg);
    }
    return responseData as EstablishmentVideo[];
  },

  // DELETE /api/v1/restaurants/{restaurant_id}/videos/{video_id} (for restaurants)
  deleteVideo: async (
    establishmentId: number,
    videoId: number,
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`${getMediaEndpoint(establishmentId, establishmentType, 'videos')}/${videoId}`),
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
  },

  // GET /api/v1/restaurants/{restaurant_id}/videos/{video_id}/file (for restaurants)
  getVideoFileUrl: (
    establishmentId: number,
    videoId: number,
    establishmentType: EstablishmentType = 'restaurant'
  ): string => {
    return buildApiUrl(`${getMediaEndpoint(establishmentId, establishmentType, 'videos')}/${videoId}/file`);
  },

  // Borra todos los videos de un establecimiento
  deleteAllVideos: async (
    establishmentId: number,
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<void> => {
    const videos = await establishmentMediaService.getVideos(establishmentId, establishmentType);
    for (const vid of videos) {
      await establishmentMediaService.deleteVideo(establishmentId, vid.id, token, establishmentType);
    }
  },

  // Sube múltiples videos al establecimiento
  uploadVideos: async (
    establishmentId: number,
    files: File[],
    token: string,
    establishmentType: EstablishmentType = 'restaurant'
  ): Promise<EstablishmentVideoUploadResponse[]> => {
    const results: EstablishmentVideoUploadResponse[] = [];
    for (const file of files) {
      const res = await establishmentMediaService.uploadVideo(establishmentId, file, token, establishmentType);
      results.push(res);
    }
    return results;
  },
};
