// Review Media Service for VibeTripFront
// Handles photo uploads for reviews

import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';
import type { Review } from '@/types/review';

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
  original_filename: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface PhotoUploadResult {
  success: boolean;
  imageUrls?: string[];
  filenames: string[];
  error?: string;
}

export const reviewMediaService = {
  /**
   * Upload multiple photos for a review in a single batch request
   * POST /api/v1/reviews/{review_id}/images
   * 
   * Backend accepts multiple files in one request using the 'files' parameter (plural).
   * Returns the complete updated Review object with all images.
   * 
   * @param reviewId - Review ID
   * @param files - Array of image files to upload
   * @param token - Auth token (required)
   * @returns Promise with the updated review object
   */
  uploadMultipleImages: async (
    reviewId: number,
    files: File[],
    token: string,
  ): Promise<PhotoUploadResult> => {
    if (files.length === 0) {
      return {
        success: true,
        imageUrls: [],
        filenames: [],
      };
    }

    const formData = new FormData();
    
    // Backend expects 'files' (plural) parameter with multiple files
    files.forEach((file) => {
      formData.append('files', file);
    });
    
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
        res.statusText || 'Error al subir imágenes'
      );
      throw new Error(msg);
    }
    
    // Backend returns the complete Review object (ReviewOut) with 'images' array
    // We need to extract image URLs from the images array
    const backendReview = responseData as any;
    const imageUrls = backendReview.images?.map((img: ReviewImageOut) => img.image_url) || [];
    
    return {
      success: true,
      imageUrls: imageUrls,
      filenames: files.map(f => f.name),
    };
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
