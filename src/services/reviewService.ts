// Review service for VibeTrip
// Handles API calls for reviews (currently using mock data, will be replaced with real API calls)

import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';
import type { Review, ReviewListResponse, ReviewFilterOptions, ReviewCreate } from '@/types/review';

// Helper for safe fetch
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

/**
 * Review service - handles all review-related API operations
 * 
 * TODO: Replace mock data with actual API calls when endpoints are ready:
 * - GET /restaurants/{restaurant_id}/reviews
 * - GET /tours/{tour_id}/reviews
 * - GET /restaurants/{restaurant_id}/reviews/{review_id}
 * - GET /tours/{tour_id}/reviews/{review_id}
 * - POST /restaurants/{restaurant_id}/reviews/{review_id}/like
 * - DELETE /restaurants/{restaurant_id}/reviews/{review_id}/like
 * - DELETE /restaurants/{restaurant_id}/reviews/{review_id}
 * - DELETE /tours/{tour_id}/reviews/{review_id}
 */
export const reviewService = {
  /**
   * Get reviews for a restaurant
   * @param restaurantId - Restaurant ID
   * @param filters - Optional filter and sort options
   * @param token - Optional auth token
   * @returns Promise with reviews and summary
   */
  getRestaurantReviews: async (
    restaurantId: number,
    filters?: ReviewFilterOptions,
    token?: string
  ): Promise<ReviewListResponse> => {
    // TODO: Replace with actual API call
    // const params = new URLSearchParams();
    // if (filters?.min_rating) params.append('min_rating', filters.min_rating.toString());
    // if (filters?.max_rating) params.append('max_rating', filters.max_rating.toString());
    // if (filters?.sort_by) params.append('sort_by', filters.sort_by);
    // 
    // const url = buildApiUrl(`/restaurants/${restaurantId}/reviews?${params.toString()}`);
    // const headers: HeadersInit = { 'Content-Type': 'application/json' };
    // if (token) headers['Authorization'] = `Bearer ${token}`;
    // 
    // const res = await safeFetch(url, { headers });
    // if (!res.ok) {
    //   const errorData = await res.json();
    //   throw new Error(extractErrorMessageFromResponse(errorData, 'Failed to fetch reviews'));
    // }
    // return res.json();
    
    // Mock implementation for now
    throw new Error('Mock data should be used via getMockRestaurantReviews');
  },

  /**
   * Get reviews for a tour
   * @param tourId - Tour ID
   * @param filters - Optional filter and sort options
   * @param token - Optional auth token
   * @returns Promise with reviews and summary
   */
  getTourReviews: async (
    tourId: number,
    filters?: ReviewFilterOptions,
    token?: string
  ): Promise<ReviewListResponse> => {
    // TODO: Replace with actual API call
    // Similar to getRestaurantReviews but for tours
    throw new Error('Mock data should be used via getMockTourReviews');
  },

  /**
   * Get a single review by ID
   * @param restaurantId - Restaurant ID (or tour ID)
   * @param reviewId - Review ID
   * @param isTour - Whether this is a tour review
   * @param token - Optional auth token
   * @returns Promise with review
   */
  getReview: async (
    restaurantId: number,
    reviewId: number,
    isTour: boolean = false,
    token?: string
  ): Promise<Review> => {
    // TODO: Replace with actual API call
    // const endpoint = isTour 
    //   ? `/tours/${restaurantId}/reviews/${reviewId}`
    //   : `/restaurants/${restaurantId}/reviews/${reviewId}`;
    // const url = buildApiUrl(endpoint);
    // const headers: HeadersInit = { 'Content-Type': 'application/json' };
    // if (token) headers['Authorization'] = `Bearer ${token}`;
    // 
    // const res = await safeFetch(url, { headers });
    // if (!res.ok) {
    //   const errorData = await res.json();
    //   throw new Error(extractErrorMessageFromResponse(errorData, 'Failed to fetch review'));
    // }
    // return res.json();
    
    throw new Error('Mock data should be used via getMockReview');
  },

  /**
   * Like a review
   * @param restaurantId - Restaurant ID (or tour ID)
   * @param reviewId - Review ID
   * @param isTour - Whether this is a tour review
   * @param token - Auth token (required)
   * @returns Promise with updated review
   * 
   * Note: This is called in the background after optimistic UI update.
   * The UI updates immediately, then this syncs with the server (eventual consistency).
   */
  likeReview: async (
    restaurantId: number,
    reviewId: number,
    isTour: boolean = false,
    token: string
  ): Promise<Review> => {
    const endpoint = isTour 
      ? `/tours/${restaurantId}/reviews/${reviewId}/like`
      : `/restaurants/${restaurantId}/reviews/${reviewId}/like`;
    const url = buildApiUrl(endpoint);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
    
    try {
      const res = await safeFetch(url, { method: 'POST', headers });
      
      // Handle 404 - endpoint not ready yet (development mode)
      if (res.status === 404) {
        // Return a mock response since API isn't ready yet
        // The optimistic update already happened, so we just need to return something valid
        throw new Error('El endpoint de likes aún no está disponible. Tu like se guardó localmente.');
      }
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errorMessage = extractErrorMessageFromResponse(errorData, 'No se pudo dar like a la reseña');
        throw new Error(errorMessage);
      }
      
      return res.json();
    } catch (error) {
      // Re-throw with better message if it's not already an Error
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('No se pudo conectar con el servidor. Tu like se guardó localmente.');
    }
  },

  /**
   * Unlike a review
   * @param restaurantId - Restaurant ID (or tour ID)
   * @param reviewId - Review ID
   * @param likeId - Like ID to remove
   * @param isTour - Whether this is a tour review
   * @param token - Auth token (required)
   * @returns Promise with updated review
   * 
   * Note: This is called in the background after optimistic UI update.
   * The UI updates immediately, then this syncs with the server (eventual consistency).
   */
  unlikeReview: async (
    restaurantId: number,
    reviewId: number,
    likeId: number,
    isTour: boolean = false,
    token: string
  ): Promise<Review> => {
    const endpoint = isTour 
      ? `/tours/${restaurantId}/reviews/${reviewId}/like/${likeId}`
      : `/restaurants/${restaurantId}/reviews/${reviewId}/like/${likeId}`;
    const url = buildApiUrl(endpoint);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
    
    try {
      const res = await safeFetch(url, { method: 'DELETE', headers });
      
      // Handle 404 - endpoint not ready yet (development mode)
      if (res.status === 404) {
        // Return a mock response since API isn't ready yet
        // The optimistic update already happened, so we just need to return something valid
        throw new Error('El endpoint de likes aún no está disponible. Tu acción se guardó localmente.');
      }
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errorMessage = extractErrorMessageFromResponse(errorData, 'No se pudo quitar el like de la reseña');
        throw new Error(errorMessage);
      }
      
      return res.json();
    } catch (error) {
      // Re-throw with better message if it's not already an Error
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('No se pudo conectar con el servidor. Tu acción se guardó localmente.');
    }
  },

  /**
   * Delete a review
   * @param restaurantId - Restaurant ID (or tour ID)
   * @param reviewId - Review ID
   * @param isTour - Whether this is a tour review
   * @param token - Auth token (required)
   * @returns Promise<void>
   */
  deleteReview: async (
    restaurantId: number,
    reviewId: number,
    isTour: boolean = false,
    token: string
  ): Promise<void> => {
    // TODO: Replace with actual API call
    // const endpoint = isTour 
    //   ? `/tours/${restaurantId}/reviews/${reviewId}`
    //   : `/restaurants/${restaurantId}/reviews/${reviewId}`;
    // const url = buildApiUrl(endpoint);
    // const headers: HeadersInit = {
    //   'Content-Type': 'application/json',
    //   'Authorization': `Bearer ${token}`
    // };
    // 
    // const res = await safeFetch(url, { method: 'DELETE', headers });
    // if (!res.ok) {
    //   const errorData = await res.json();
    //   throw new Error(extractErrorMessageFromResponse(errorData, 'Failed to delete review'));
    // }
    
    throw new Error('Not implemented yet');
  },

  /**
   * Create a new review
   * @param activityId - Restaurant or Tour ID
   * @param data - Review data (rating, title, description)
   * @param isTour - Whether this is a tour review
   * @param token - Auth token (required)
   * @param userEmail - User's email for the review
   * @param userName - User's display name for the review
   * @returns Promise with created review
   * 
   * Backend validation rules (will be enforced by the API):
   * - Title: minimum 5 characters, maximum 200 characters
   * - Description: minimum 10 words, maximum 500 words
   * - Rating: must be between 1 and 5
   */
  createReview: async (
    activityId: number,
    data: ReviewCreate,
    isTour: boolean = false,
    token: string,
    userId: string,
    userName?: string,
    userEmail?: string
  ): Promise<Review> => {
    // TODO: Uncomment when backend endpoint is ready
    // const endpoint = isTour 
    //   ? `/tours/${activityId}/reviews`
    //   : `/restaurants/${activityId}/reviews`;
    // const url = buildApiUrl(endpoint);
    // const headers: HeadersInit = {
    //   'Content-Type': 'application/json',
    //   'Authorization': `Bearer ${token}`
    // };
    // 
    // const body = JSON.stringify({
    //   rating: data.rating,
    //   title: data.title,
    //   description: data.description,
    //   ...(isTour ? { tour_id: activityId } : { restaurant_id: activityId }),
    //   user_id: userId
    // });
    // 
    // const res = await safeFetch(url, { 
    //   method: 'POST', 
    //   headers,
    //   body 
    // });
    // 
    // if (!res.ok) {
    //   const errorData = await res.json().catch(() => ({}));
    //   const errorMessage = extractErrorMessageFromResponse(errorData, 'No se pudo crear la reseña');
    //   throw new Error(errorMessage);
    // }
    // 
    // // Backend will validate:
    // // - Title length: min 5 chars, max 200 chars
    // // - Description word count: min 10 words, max 500 words
    // // - Rating: between 1 and 5
    // // If validation fails, backend returns error with specific message
    // 
    // return res.json();

    // MOCK IMPLEMENTATION - Returns successful review creation
    // This will be replaced with the actual API call above once backend is ready
    const mockReview: Review = {
      id: Math.floor(Math.random() * 1000000), // Generate random ID
      ...(isTour ? { tour_id: activityId } : { restaurant_id: activityId }),
      user_id: parseInt(userId, 10),
      user_name: userName,
      user_email: userEmail,
      rating: data.rating,
      title: data.title,
      description: data.description,
      created_at: new Date().toISOString(),
      likes_count: 0,
      user_liked: false,
    };

    return mockReview;
  },
};

