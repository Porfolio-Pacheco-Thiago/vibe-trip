// Review Media Service for VibeTripFront
// Handles photo uploads for reviews

import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

// Helper for safe fetch
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err) {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// Types for Review Images
export interface ReviewImageOut {
  id: number;
  review_id: number;
  image_url: string;
  filename: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface ReviewImageUploadResponse {
  id: number;
  review_id: number;
  image_url: string;
  filename: string;
}

export interface PhotoUploadResult {
  success: boolean;
  imageUrl?: string;
  filename: string;
  error?: string;
}

export const reviewMediaService = {
  /**
   * Upload a single photo for a review
   * POST /api/v1/reviews/{review_id}/images
   * 
   * @param reviewId - Review ID
   * @param file - Image file to upload
   * @param token - Auth token (required)
   * @param isTour - Whether this is a tour review
   * @returns Promise with upload response
   */
  uploadImage: async (
    reviewId: number,
    file: File,
    token: string,
    isTour: boolean = false
  ): Promise<ReviewImageUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    
    // Endpoint pattern: /restaurants/{restaurant_id}/reviews/{review_id}/images
    // or /tours/{tour_id}/reviews/{review_id}/images
    // For now, we'll use a generic endpoint until backend is ready
    const endpoint = `/reviews/${reviewId}/images`;
    
    const res = await safeFetch(
      buildApiUrl(endpoint),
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
    } catch {
      // Response body is not JSON
    }
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al subir imagen'
      );
      throw new Error(msg);
    }
    
    return responseData as ReviewImageUploadResponse;
  },

  /**
   * Upload multiple photos for a review
   * Handles partial failures gracefully
   * 
   * @param reviewId - Review ID
   * @param files - Array of image files to upload
   * @param token - Auth token (required)
   * @param isTour - Whether this is a tour review
   * @returns Promise with array of upload results (success/failure for each)
   */
  uploadMultipleImages: async (
    reviewId: number,
    files: File[],
    token: string,
    isTour: boolean = false
  ): Promise<PhotoUploadResult[]> => {
    const results: PhotoUploadResult[] = [];
    
    // Upload images sequentially to avoid overwhelming the server
    for (const file of files) {
      try {
        const response = await reviewMediaService.uploadImage(
          reviewId,
          file,
          token,
          isTour
        );
        
        results.push({
          success: true,
          imageUrl: response.image_url,
          filename: file.name,
        });
      } catch (error) {
        const errorMessage = error instanceof Error 
          ? error.message 
          : 'Error desconocido al subir la imagen';
        
        results.push({
          success: false,
          filename: file.name,
          error: errorMessage,
        });
      }
    }
    
    return results;
  },

  /**
   * Get all images for a review
   * GET /api/v1/reviews/{review_id}/images
   * 
   * @param reviewId - Review ID
   * @returns Promise with array of review images
   */
  getImages: async (
    reviewId: number
  ): Promise<ReviewImageOut[]> => {
    const endpoint = `/reviews/${reviewId}/images`;
    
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
    } catch {
      // Response body is not JSON
    }
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener imágenes'
      );
      throw new Error(msg);
    }
    
    return responseData as ReviewImageOut[];
  },

  /**
   * Delete a review image
   * DELETE /api/v1/reviews/{review_id}/images/{image_id}
   * 
   * @param reviewId - Review ID
   * @param imageId - Image ID to delete
   * @param token - Auth token (required)
   * @returns Promise<void>
   */
  deleteImage: async (
    reviewId: number,
    imageId: number,
    token: string
  ): Promise<void> => {
    const endpoint = `/reviews/${reviewId}/images/${imageId}`;
    
    const res = await safeFetch(
      buildApiUrl(endpoint),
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
      } catch {
        // Response body is not JSON
      }
      
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al eliminar imagen'
      );
      throw new Error(msg);
    }
  },
};
