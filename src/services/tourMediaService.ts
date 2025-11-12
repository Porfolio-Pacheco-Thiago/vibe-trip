// Servicio para imágenes y videos de tours en VibeTripFront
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

// Tipos para Imágenes de Tours
export interface TourImageOut {
  id: number;
  tour_id: number;
  image_url: string;
  filename: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface TourImageUploadResponse {
  id: number;
  tour_id: number;
  image_url: string;
  filename: string;
}

// Tipos para Videos de Tours
export interface TourVideoOut {
  id: number;
  tour_id: number;
  video_url: string;
  filename: string;
  file_size: number;
  mime_type: string;
  duration?: number;
  uploaded_at: string;
}

export interface TourVideoUploadResponse {
  id: number;
  tour_id: number;
  video_url: string;
  filename: string;
}

export const tourMediaService = {
  // POST /api/v1/tours/{id}/images - Subir imagen
  uploadImage: async (
    tourId: number,
    file: File,
    token: string
  ): Promise<TourImageUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/images`),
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
    
    return responseData as TourImageUploadResponse;
  },

  // GET /api/v1/tours/{id}/images - Listar todas las imágenes
  getImages: async (
    tourId: number
  ): Promise<TourImageOut[]> => {
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/images`),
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
    
    return responseData as TourImageOut[];
  },

  // DELETE /api/v1/tours/{id}/images/{image_id} - Eliminar imagen
  deleteImage: async (
    tourId: number,
    imageId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/images/${imageId}`),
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

  // GET /api/v1/tours/{id}/images/{image_id}/file - Obtener URL del archivo
  getImageFileUrl: (
    tourId: number,
    imageId: number
  ): string => {
    return buildApiUrl(`/tours/${tourId}/images/${imageId}/file`);
  },

  // Sube múltiples imágenes al tour
  uploadImages: async (
    tourId: number,
    files: File[],
    token: string
  ): Promise<TourImageUploadResponse[]> => {
    const results: TourImageUploadResponse[] = [];
    for (const file of files) {
      const res = await tourMediaService.uploadImage(tourId, file, token);
      results.push(res);
    }
    return results;
  },

  // Borra todas las imágenes de un tour
  deleteAllImages: async (
    tourId: number,
    token: string
  ): Promise<void> => {
    const images = await tourMediaService.getImages(tourId);
    for (const img of images) {
      await tourMediaService.deleteImage(tourId, img.id, token);
    }
  },

  // VIDEOS
  // POST /api/v1/tours/{id}/videos - Subir video
  uploadVideo: async (
    tourId: number,
    file: File,
    token: string
  ): Promise<TourVideoUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/videos`),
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
    
    return responseData as TourVideoUploadResponse;
  },

  // GET /api/v1/tours/{id}/videos - Listar todos los videos
  getVideos: async (
    tourId: number
  ): Promise<TourVideoOut[]> => {
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/videos`),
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
    
    return responseData as TourVideoOut[];
  },

  // DELETE /api/v1/tours/{id}/videos/{video_id} - Eliminar video
  deleteVideo: async (
    tourId: number,
    videoId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`/tours/${tourId}/videos/${videoId}`),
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

  // GET /api/v1/tours/{id}/videos/{video_id}/file - Obtener URL del archivo
  getVideoFileUrl: (
    tourId: number,
    videoId: number
  ): string => {
    return buildApiUrl(`/tours/${tourId}/videos/${videoId}/file`);
  },

  // Sube múltiples videos al tour
  uploadVideos: async (
    tourId: number,
    files: File[],
    token: string
  ): Promise<TourVideoUploadResponse[]> => {
    const results: TourVideoUploadResponse[] = [];
    for (const file of files) {
      const res = await tourMediaService.uploadVideo(tourId, file, token);
      results.push(res);
    }
    return results;
  },

  // Borra todos los videos de un tour
  deleteAllVideos: async (
    tourId: number,
    token: string
  ): Promise<void> => {
    const videos = await tourMediaService.getVideos(tourId);
    for (const vid of videos) {
      await tourMediaService.deleteVideo(tourId, vid.id, token);
    }
  },
};
