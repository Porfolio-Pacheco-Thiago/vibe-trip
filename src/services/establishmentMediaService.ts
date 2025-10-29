// Servicio para imágenes y videos de establecimientos en VibeTripFront
import { buildApiUrl } from '@/lib/api-config';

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

export const establishmentMediaService = {
  // IMÁGENES
  // POST /api/v1/establishments/{establishment_id}/images
  uploadImage: async (
    establishmentId: number,
    file: File,
    token: string
  ): Promise<EstablishmentImageUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/images`),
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
      let msg = res.statusText || 'Error al subir imagen';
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
    return responseData as EstablishmentImageUploadResponse;
  },

  // GET /api/v1/establishments/{establishment_id}/images
  getImages: async (
    establishmentId: number
  ): Promise<EstablishmentImage[]> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/images`),
      {
        method: 'GET',
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Error al obtener imágenes';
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
    return responseData as EstablishmentImage[];
  },

  // DELETE /api/v1/establishments/{establishment_id}/images/{image_id}
  deleteImage: async (
    establishmentId: number,
    imageId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/images/${imageId}`),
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
      let msg = res.statusText || 'Error al eliminar imagen';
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
  },

  // GET /api/v1/establishments/{establishment_id}/images/{image_id}/file
  getImageFileUrl: (
    establishmentId: number,
    imageId: number
  ): string => {
    return buildApiUrl(`/establishments/${establishmentId}/images/${imageId}/file`);
  },

  // Borra todas las imágenes de un establecimiento
  deleteAllImages: async (
    establishmentId: number,
    token: string
  ): Promise<void> => {
    // Obtener todas las imágenes primero
    const images = await establishmentMediaService.getImages(establishmentId);
    for (const img of images) {
      await establishmentMediaService.deleteImage(establishmentId, img.id, token);
    }
  },

  // Sube múltiples imágenes al establecimiento
  uploadImages: async (
    establishmentId: number,
    files: File[],
    token: string
  ): Promise<EstablishmentImageUploadResponse[]> => {
    const results: EstablishmentImageUploadResponse[] = [];
    for (const file of files) {
      const res = await establishmentMediaService.uploadImage(establishmentId, file, token);
      results.push(res);
    }
    return results;
  },

  // VIDEOS
  // POST /api/v1/establishments/{establishment_id}/videos
  uploadVideo: async (
    establishmentId: number,
    file: File,
    token: string
  ): Promise<EstablishmentVideoUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/videos`),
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
      let msg = res.statusText || 'Error al subir video';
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
    return responseData as EstablishmentVideoUploadResponse;
  },

  // GET /api/v1/establishments/{establishment_id}/videos
  getVideos: async (
    establishmentId: number
  ): Promise<EstablishmentVideo[]> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/videos`),
      {
        method: 'GET',
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Error al obtener videos';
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
    return responseData as EstablishmentVideo[];
  },

  // DELETE /api/v1/establishments/{establishment_id}/videos/{video_id}
  deleteVideo: async (
    establishmentId: number,
    videoId: number,
    token: string
  ): Promise<void> => {
    const res = await safeFetch(
      buildApiUrl(`/establishments/${establishmentId}/videos/${videoId}`),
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
      let msg = res.statusText || 'Error al eliminar video';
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
  },

  // GET /api/v1/establishments/{establishment_id}/videos/{video_id}/file
  getVideoFileUrl: (
    establishmentId: number,
    videoId: number
  ): string => {
    return buildApiUrl(`/establishments/${establishmentId}/videos/${videoId}/file`);
  },

  // Borra todos los videos de un establecimiento
  deleteAllVideos: async (
    establishmentId: number,
    token: string
  ): Promise<void> => {
    const videos = await establishmentMediaService.getVideos(establishmentId);
    for (const vid of videos) {
      await establishmentMediaService.deleteVideo(establishmentId, vid.id, token);
    }
  },

  // Sube múltiples videos al establecimiento
  uploadVideos: async (
    establishmentId: number,
    files: File[],
    token: string
  ): Promise<EstablishmentVideoUploadResponse[]> => {
    const results: EstablishmentVideoUploadResponse[] = [];
    for (const file of files) {
      const res = await establishmentMediaService.uploadVideo(establishmentId, file, token);
      results.push(res);
    }
    return results;
  },
};
