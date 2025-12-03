// Review service for VibeTrip
// Handles API calls for reviews (currently using mock data, will be replaced with real API calls)

import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';
import type { Review, ReviewListResponse, ReviewFilterOptions, ReviewCreate, ReviewImageOut, ReviewResponseCreate, ReviewResponse, ReviewSummary } from '@/types/review';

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
    const params = new URLSearchParams();

    // Pagination
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.page_size) params.append('per_page', filters.page_size.toString());

    // Sorting - map frontend sort options to backend format
    if (filters?.sort_by) {
      switch (filters.sort_by) {
        case 'newest':
          params.append('sort_by', 'created_at');
          params.append('order', 'desc');
          break;
        case 'oldest':
          params.append('sort_by', 'created_at');
          params.append('order', 'asc');
          break;
        case 'highest_rating':
          params.append('sort_by', 'rating');
          params.append('order', 'desc');
          break;
        case 'lowest_rating':
          params.append('sort_by', 'rating');
          params.append('order', 'asc');
          break;
        case 'most_liked':
          params.append('sort_by', 'likes');
          params.append('order', 'desc');
          break;
      }
    }

    // Rating filter - use min_rating when filtering by exact rating
    if (filters?.min_rating !== undefined) {
      params.append('min_rating', filters.min_rating.toString());
    }

    // Date range filters
    if (filters?.from_date) {
      params.append('from_date', filters.from_date);
    }
    if (filters?.to_date) {
      params.append('to_date', filters.to_date);
    }

    const url = buildApiUrl(`/restaurants/${restaurantId}/reviews?${params.toString()}`);
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await safeFetch(url, { headers });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessageFromResponse(errorData, 'No se pudieron cargar las reseñas'));
    }

    // Backend may return array of reviews or paginated response
    const data = await res.json();

    // Handle different response formats
    let backendReviews: any[] = [];
    let total = 0;

    if (Array.isArray(data)) {
      // Simple array response
      backendReviews = data;
      total = data.length;
    } else if (data.reviews && Array.isArray(data.reviews)) {
      // Paginated response with reviews array
      backendReviews = data.reviews;
      total = data.total || data.reviews.length;
    } else {
      // Fallback: try to extract reviews from response
      backendReviews = [];
      total = 0;
    }

    // Map backend reviews to frontend Review type
    // Note: is_verified is now calculated on-read by the backend based on reservation dates
    const reviews: Review[] = backendReviews.map((backendReview: any) => ({
      id: backendReview.id,
      restaurant_id: backendReview.restaurant_id,
      user_id: backendReview.tourist_id,
      user_name: backendReview.user_name || null,
      user_email: undefined, // Not provided by backend
      rating: backendReview.rating,
      title: backendReview.title,
      description: backendReview.description,
      images: backendReview.images || [],
      // Backend now calculates is_verified on-read based on reservation date
      // Use the is_verified field directly from backend response
      is_verified: backendReview.is_verified ?? false,
      created_at: backendReview.created_at,
      updated_at: backendReview.updated_at || null,
      likes_count: backendReview.likes_count || backendReview.likes || 0,
      user_liked: backendReview.user_liked || false,
      like_id: backendReview.like_id || null,
      response: backendReview.response ? {
        id: backendReview.response.id,
        review_id: backendReview.response.review_id,
        owner_id: backendReview.response.owner_id,
        text: backendReview.response.text,
        published_at: backendReview.response.published_at,
      } : undefined,
    }));

    // Summary should be fetched from summary endpoint, not calculated here
    // For backward compatibility, calculate a basic summary from current page of reviews
    // But the actual summary should come from getRestaurantReviewsSummary()
    const total_reviews = reviews.length;
    const average_rating = total_reviews > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / total_reviews
      : 0;

    const rating_distribution: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((review) => {
      rating_distribution[review.rating] = (rating_distribution[review.rating] || 0) + 1;
    });

    // Calculate verified/unverified counts from current page
    const verified = reviews.filter(r => r.is_verified);
    const unverified = reviews.filter(r => !r.is_verified);
    const verified_avg = verified.length > 0
      ? verified.reduce((sum, r) => sum + r.rating, 0) / verified.length
      : null;

    // Calculate unverified average
    const unverified_avg = unverified.length > 0
      ? unverified.reduce((sum, r) => sum + r.rating, 0) / unverified.length
      : null;

    // Calculate total average (weighted)
    const total_avg = total_reviews > 0
      ? ((verified_avg ?? 0) * verified.length + (unverified_avg ?? 0) * unverified.length) / total_reviews
      : 0;

    return {
      reviews,
      summary: {
        // Backend summary fields (will be overridden by summary endpoint)
        verified_average_rating: verified_avg,
        unverified_average_rating: unverified_avg,
        verified_reviews_count: verified.length,
        unverified_reviews_count: unverified.length,
        total_reviews_count: total_reviews,
        // Legacy fields for backward compatibility
        total_reviews,
        average_rating: Math.round(total_avg * 10) / 10,
        rating_distribution,
      },
      total,
      page: filters?.page || 1,
      page_size: filters?.page_size || reviews.length,
    };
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
    const params = new URLSearchParams();

    // Pagination
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.page_size) params.append('per_page', filters.page_size.toString());

    // Sorting - map frontend sort options to backend format
    if (filters?.sort_by) {
      switch (filters.sort_by) {
        case 'newest':
          params.append('sort_by', 'created_at');
          params.append('order', 'desc');
          break;
        case 'oldest':
          params.append('sort_by', 'created_at');
          params.append('order', 'asc');
          break;
        case 'highest_rating':
          params.append('sort_by', 'rating');
          params.append('order', 'desc');
          break;
        case 'lowest_rating':
          params.append('sort_by', 'rating');
          params.append('order', 'asc');
          break;
        case 'most_liked':
          params.append('sort_by', 'likes');
          params.append('order', 'desc');
          break;
      }
    }

    // Rating filter - use min_rating when filtering by exact rating
    if (filters?.min_rating !== undefined) {
      params.append('min_rating', filters.min_rating.toString());
    }

    // Date range filters
    if (filters?.from_date) {
      params.append('from_date', filters.from_date);
    }
    if (filters?.to_date) {
      params.append('to_date', filters.to_date);
    }

    const url = buildApiUrl(`/tours/${tourId}/reviews?${params.toString()}`);
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await safeFetch(url, { headers });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(extractErrorMessageFromResponse(errorData, 'No se pudieron cargar las reseñas'));
    }

    // Backend may return array of reviews or paginated response
    const data = await res.json();

    // Handle different response formats
    let backendReviews: any[] = [];
    let total = 0;

    if (Array.isArray(data)) {
      // Simple array response
      backendReviews = data;
      total = data.length;
    } else if (data.reviews && Array.isArray(data.reviews)) {
      // Paginated response with reviews array
      backendReviews = data.reviews;
      total = data.total || data.reviews.length;
    } else {
      // Fallback: try to extract reviews from response
      backendReviews = [];
      total = 0;
    }

    // Map backend reviews to frontend Review type
    // Note: is_verified is now calculated on-read by the backend based on reservation dates
    const reviews: Review[] = backendReviews.map((backendReview: any) => ({
      id: backendReview.id,
      tour_id: backendReview.tour_id,
      user_id: backendReview.tourist_id,
      user_name: backendReview.user_name || null,
      user_email: undefined, // Not provided by backend
      rating: backendReview.rating,
      title: backendReview.title,
      description: backendReview.description,
      images: backendReview.images || [],
      // Backend now calculates is_verified on-read based on reservation date
      // Use the is_verified field directly from backend response
      is_verified: backendReview.is_verified ?? false,
      created_at: backendReview.created_at,
      updated_at: backendReview.updated_at || null,
      likes_count: backendReview.likes_count || backendReview.likes || 0,
      user_liked: backendReview.user_liked || false,
      like_id: backendReview.like_id || null,
      response: backendReview.response ? {
        id: backendReview.response.id,
        review_id: backendReview.response.review_id,
        owner_id: backendReview.response.owner_id,
        text: backendReview.response.text,
        published_at: backendReview.response.published_at,
      } : undefined,
    }));

    // Summary should be fetched from summary endpoint, not calculated here
    // For backward compatibility, calculate a basic summary from current page of reviews
    // But the actual summary should come from getTourReviewsSummary()
    const total_reviews = reviews.length;
    const average_rating = total_reviews > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / total_reviews
      : 0;

    const rating_distribution: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((review) => {
      rating_distribution[review.rating] = (rating_distribution[review.rating] || 0) + 1;
    });

    // Calculate verified/unverified counts from current page
    const verified = reviews.filter(r => r.is_verified);
    const unverified = reviews.filter(r => !r.is_verified);
    const verified_avg = verified.length > 0
      ? verified.reduce((sum, r) => sum + r.rating, 0) / verified.length
      : null;

    // Calculate unverified average
    const unverified_avg = unverified.length > 0
      ? unverified.reduce((sum, r) => sum + r.rating, 0) / unverified.length
      : null;

    // Calculate total average (weighted)
    const total_avg = total_reviews > 0
      ? ((verified_avg ?? 0) * verified.length + (unverified_avg ?? 0) * unverified.length) / total_reviews
      : 0;

    return {
      reviews,
      summary: {
        // Backend summary fields (will be overridden by summary endpoint)
        verified_average_rating: verified_avg,
        unverified_average_rating: unverified_avg,
        verified_reviews_count: verified.length,
        unverified_reviews_count: unverified.length,
        total_reviews_count: total_reviews,
        // Legacy fields for backward compatibility
        total_reviews,
        average_rating: Math.round(total_avg * 10) / 10,
        rating_distribution,
      },
      total,
      page: filters?.page || 1,
      page_size: filters?.page_size || reviews.length,
    };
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
   * @param restaurantId - Restaurant ID (or tour ID) - kept for backward compatibility but not used in endpoint
   * @param reviewId - Review ID
   * @param isTour - Whether this is a tour review - kept for backward compatibility but not used in endpoint
   * @param token - Auth token (required)
   * @returns Promise with updated review
   * 
   * Note: This is called in the background after optimistic UI update.
   * The UI updates immediately, then this syncs with the server (eventual consistency).
   * 
   * Endpoint: POST /api/v1/reviews/{review_id}/like
   */
  likeReview: async (
    restaurantId: number,
    reviewId: number,
    isTour: boolean = false,
    token: string
  ): Promise<Review> => {
    // Endpoint only needs review_id, not restaurant_id or tour_id
    const endpoint = `/reviews/${reviewId}/like`;
    const url = buildApiUrl(endpoint);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    try {
      const res = await safeFetch(url, { method: 'POST', headers });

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
   * @param restaurantId - Restaurant ID (or tour ID) - kept for backward compatibility but not used in endpoint
   * @param reviewId - Review ID
   * @param likeId - Like ID to remove - kept for backward compatibility but not used in endpoint
   * @param isTour - Whether this is a tour review - kept for backward compatibility but not used in endpoint
   * @param token - Auth token (required)
   * @returns Promise with updated review
   * 
   * Note: This is called in the background after optimistic UI update.
   * The UI updates immediately, then this syncs with the server (eventual consistency).
   * 
   * Endpoint: DELETE /api/v1/reviews/{review_id}/like
   */
  unlikeReview: async (
    restaurantId: number,
    reviewId: number,
    likeId: number,
    isTour: boolean = false,
    token: string
  ): Promise<Review> => {
    // Endpoint only needs review_id, not restaurant_id, tour_id, or like_id
    // Backend determines which like to remove based on authenticated user
    const endpoint = `/reviews/${reviewId}/like`;
    const url = buildApiUrl(endpoint);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    try {
      const res = await safeFetch(url, { method: 'DELETE', headers });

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
   * @param data - Review data (rating, title, description, and optional reservation_id)
   * @param isTour - Whether this is a tour review
   * @param token - Auth token (required)
   * @param userId - User ID
   * @param userName - User's display name for the review
   * @param userEmail - User's email for the review
   * @returns Promise with created review
   * 
   * Note: The reservation_id field is optional and should be included when:
   * - A tourist submits a review from their booking card (links review to reservation)
   * When omitted:
   * - Reviews submitted from restaurant/tour detail pages (general reviews)
   * 
   * Expected endpoint: POST /restaurants/{id}/reviews or POST /tours/{id}/reviews
   * Request body: { rating, title, description, restaurant_reservation_id?, tour_reservation_id? }
   * Response: Review object with id, user info, timestamps, etc.
   */
  createReview: async (
    activityId: number,
    data: ReviewCreate,
    isTour: boolean = false,
    token: string,
    userName?: string,
    userEmail?: string
  ): Promise<Review> => {
    const endpoint = isTour
      ? `/tours/${activityId}/reviews`
      : `/restaurants/${activityId}/reviews`;
    const url = buildApiUrl(endpoint);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    // Build request body according to backend schema
    const requestBody = {
      rating: data.rating,
      title: data.title,
      description: data.description,
      // Include reservation_id with the correct field name based on review type
      ...(data.reservation_id && isTour && { tour_reservation_id: data.reservation_id }),
      ...(data.reservation_id && !isTour && { restaurant_reservation_id: data.reservation_id }),
    };

    console.log(`Creating review: endpoint=${endpoint}, isTour=${isTour}, reservation_id=${data.reservation_id}, requestBody=`, requestBody);

    const body = JSON.stringify(requestBody);

    const res = await safeFetch(url, {
      method: 'POST',
      headers,
      body
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const errorMessage = extractErrorMessageFromResponse(errorData, 'No se pudo crear la reseña');
      throw new Error(errorMessage);
    }

    const backendReview = await res.json();
    console.log('Backend review response:', backendReview);

    // Map backend response to frontend Review type
    const review: Review = {
      id: backendReview.id,
      ...(isTour ? { tour_id: backendReview.tour_id } : { restaurant_id: backendReview.restaurant_id }),
      user_id: backendReview.tourist_id,
      user_name: userName,
      user_email: userEmail,
      rating: backendReview.rating,
      title: backendReview.title,
      description: backendReview.description,
      created_at: backendReview.created_at,
      updated_at: backendReview.updated_at,
      likes_count: backendReview.likes_count || backendReview.likes || 0,
      user_liked: backendReview.user_liked || false,
      like_id: backendReview.like_id || null,
      images: backendReview.images || [],
      // Backend now calculates is_verified on-read based on reservation date
      is_verified: backendReview.is_verified ?? false,
    };

    return review;
  },

  /**
   * Check if a review exists for a specific reservation
   * @param reservationId - Reservation ID
   * @param isTour - Whether this is a tour reservation
   * @param token - Auth token (required)
   * @param activityId - Restaurant or Tour ID (optional, for optimization)
   * @returns Promise<boolean> - true if review exists, false otherwise
   * 
   * Note: The backend doesn't have a dedicated endpoint for this check.
   * Instead, we query the reviews and check if any are linked to this reservation.
   * This works because the backend returns reservation_id fields in review responses.
   */
  checkReservationReview: async (
    reservationId: number,
    isTour: boolean = false,
    token: string,
    activityId?: number,
    userId?: number
  ): Promise<boolean> => {
    try {
      // If activityId is not provided, we cannot check without it
      // In this case, return false and let the backend validate on submission
      if (!activityId) {
        console.warn('checkReservationReview called without activityId, cannot verify');
        return false;
      }

      const endpoint = isTour
        ? `/tours/${activityId}/reviews`
        : `/restaurants/${activityId}/reviews`;
      const url = buildApiUrl(endpoint);
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      };

      // Use regular fetch here to handle network errors gracefully
      let res;
      try {
        res = await fetch(url, { headers });
      } catch (networkError) {
        // Network error - server not responding
        console.warn('Network error while checking review, assuming no review exists:', networkError);
        return false; // Assume no review, allow user to try
      }

      if (res.status === 404) {
        return false; // No reviews found, so no review for this reservation
      }

      if (!res.ok) {
        console.error('Error checking reservation review:', res.status, res.statusText);
        return false; // Assume no review on error
      }

      const reviews = await res.json();

      // Handle both array response and paginated response
      let reviewsArray: any[] = [];
      if (Array.isArray(reviews)) {
        reviewsArray = reviews;
      } else if (reviews.reviews && Array.isArray(reviews.reviews)) {
        reviewsArray = reviews.reviews;
      }

      // Check if any review has this reservation_id AND belongs to the current user
      const reservationIdField = isTour ? 'tour_reservation_id' : 'restaurant_reservation_id';
      const hasReview = reviewsArray.some(
        (review: any) => {
          const reviewReservationId = review[reservationIdField];
          const reviewUserId = review.tourist_id; // Backend returns tourist_id in review
          
          // Match reservation ID
          const reservationMatch = reviewReservationId === reservationId;
          
          // If userId is provided, also check that the review belongs to this user
          // This ensures a user can only review once per reservation
          const userMatch = userId ? reviewUserId === userId : true;
          
          const match = reservationMatch && userMatch;
          if (match) {
            console.log(`Found review for reservation ${reservationId} by user ${userId}:`, review.id);
          }
          return match;
        }
      );

      console.log(`checkReservationReview: reservationId=${reservationId}, isTour=${isTour}, activityId=${activityId}, userId=${userId}, hasReview=${hasReview}, totalReviews=${reviewsArray.length}`);
      return hasReview;
    } catch (error) {
      console.error('Error checking reservation review:', error);
      return false; // Assume no review on error to allow submission attempt
    }
  },

  /**
   * Get review summary for a restaurant
   * Uses the calculate-on-read summary endpoint for accurate statistics
   * @param restaurantId - Restaurant ID
   * @returns Promise with review summary statistics, or null if endpoint is unavailable
   */
  getRestaurantReviewsSummary: async (
    restaurantId: number
  ): Promise<ReviewSummary | null> => {
    try {
      const url = buildApiUrl(`/restaurants/${restaurantId}/reviews/summary`);
      const headers: HeadersInit = { 'Content-Type': 'application/json' };

      const res = await safeFetch(url, { headers });
      if (!res.ok) {
        // Endpoint not available (404) or other error - return null gracefully
        // Don't throw to avoid breaking the UI, component will calculate from reviews
        console.warn(`Summary endpoint not available for restaurant ${restaurantId}:`, res.status);
        return null;
      }

      const backendSummary = await res.json();

      // Map backend summary to frontend type
      const verifiedAvg = backendSummary.verified_average_rating ?? null;
      const unverifiedAvg = backendSummary.unverified_average_rating ?? null;
      const verifiedCount = backendSummary.verified_reviews_count ?? 0;
      const unverifiedCount = backendSummary.unverified_reviews_count ?? 0;
      const totalCount = backendSummary.total_reviews_count ?? 0;

      // Calculate total average rating (weighted average)
      const totalAverage = (verifiedAvg !== null && verifiedCount > 0) || (unverifiedAvg !== null && unverifiedCount > 0)
        ? ((verifiedAvg ?? 0) * verifiedCount + (unverifiedAvg ?? 0) * unverifiedCount) / totalCount
        : null;

      return {
        verified_average_rating: verifiedAvg,
        unverified_average_rating: unverifiedAvg,
        verified_reviews_count: verifiedCount,
        unverified_reviews_count: unverifiedCount,
        total_reviews_count: totalCount,
        // Legacy fields for backward compatibility
        total_reviews: totalCount,
        average_rating: totalAverage ?? 0,
        rating_distribution: {}, // Not provided by summary endpoint
      };
    } catch (error) {
      // Network error or other issue - return null gracefully
      console.warn('Error fetching restaurant reviews summary:', error);
      return null;
    }
  },

  /**
   * Get review summary for a tour
   * Uses the calculate-on-read summary endpoint for accurate statistics
   * @param tourId - Tour ID
   * @returns Promise with review summary statistics, or null if endpoint is unavailable
   */
  getTourReviewsSummary: async (
    tourId: number
  ): Promise<ReviewSummary | null> => {
    try {
      const url = buildApiUrl(`/tours/${tourId}/reviews/summary`);
      const headers: HeadersInit = { 'Content-Type': 'application/json' };

      const res = await safeFetch(url, { headers });
      if (!res.ok) {
        // Endpoint not available (404) or other error - return null gracefully
        // Don't throw to avoid breaking the UI, component will calculate from reviews
        console.warn(`Summary endpoint not available for tour ${tourId}:`, res.status);
        return null;
      }

      const backendSummary = await res.json();

      // Map backend summary to frontend type
      const verifiedAvg = backendSummary.verified_average_rating ?? null;
      const unverifiedAvg = backendSummary.unverified_average_rating ?? null;
      const verifiedCount = backendSummary.verified_reviews_count ?? 0;
      const unverifiedCount = backendSummary.unverified_reviews_count ?? 0;
      const totalCount = backendSummary.total_reviews_count ?? 0;

      // Calculate total average rating (weighted average)
      const totalAverage = (verifiedAvg !== null && verifiedCount > 0) || (unverifiedAvg !== null && unverifiedCount > 0)
        ? ((verifiedAvg ?? 0) * verifiedCount + (unverifiedAvg ?? 0) * unverifiedCount) / totalCount
        : null;

      return {
        verified_average_rating: verifiedAvg,
        unverified_average_rating: unverifiedAvg,
        verified_reviews_count: verifiedCount,
        unverified_reviews_count: unverifiedCount,
        total_reviews_count: totalCount,
        // Legacy fields for backward compatibility
        total_reviews: totalCount,
        average_rating: totalAverage ?? 0,
        rating_distribution: {}, // Not provided by summary endpoint
      };
    } catch (error) {
      // Network error or other issue - return null gracefully
      console.warn('Error fetching tour reviews summary:', error);
      return null;
    }
  },

  /**
   * Get review summary for a restaurant with date range filtering
   * Uses optimized summary endpoint when no dates, otherwise fetches and filters client-side
   * @param restaurantId - Restaurant ID
   * @param fromDate - Start date (ISO format: YYYY-MM-DD)
   * @param toDate - End date (ISO format: YYYY-MM-DD)
   * @returns Promise with review summary statistics
   */
  getRestaurantReviewsSummaryByDateRange: async (
    restaurantId: number,
    fromDate?: string,
    toDate?: string
  ): Promise<ReviewSummary | null> => {
    try {
      // If no date filtering, use optimized summary endpoint
      if (!fromDate && !toDate) {
        return await reviewService.getRestaurantReviewsSummary(restaurantId);
      }

      // Fetch reviews with server-side date filtering (API max is 100 per page)
      // We need to paginate to get all reviews
      let allReviews: any[] = [];
      let page = 1;
      let hasMore = true;
      
      while (hasMore) {
        const response = await reviewService.getRestaurantReviews(restaurantId, {
          page: page,
          page_size: 100, // API maximum
          from_date: fromDate,
          to_date: toDate,
        });
        
        allReviews = allReviews.concat(response.reviews);
        
        // Check if there are more pages
        hasMore = response.reviews.length === 100;
        page++;
        
        // Safety limit to avoid infinite loops
        if (page > 50) break; // Max 5000 reviews
      }

      // Server has already filtered by date range
      const reviews = allReviews;

      // Calculate summary from filtered reviews
      const verifiedReviews = reviews.filter(r => r.is_verified);
      const unverifiedReviews = reviews.filter(r => !r.is_verified);

      const verifiedCount = verifiedReviews.length;
      const unverifiedCount = unverifiedReviews.length;
      const totalCount = reviews.length;

      const verifiedAvg = verifiedCount > 0
        ? verifiedReviews.reduce((sum, r) => sum + r.rating, 0) / verifiedCount
        : null;

      const unverifiedAvg = unverifiedCount > 0
        ? unverifiedReviews.reduce((sum, r) => sum + r.rating, 0) / unverifiedCount
        : null;

      const totalAverage = totalCount > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalCount
        : null;

      return {
        verified_average_rating: verifiedAvg,
        unverified_average_rating: unverifiedAvg,
        verified_reviews_count: verifiedCount,
        unverified_reviews_count: unverifiedCount,
        total_reviews_count: totalCount,
        total_reviews: totalCount,
        average_rating: totalAverage ?? 0,
        rating_distribution: {},
      };
    } catch (error) {
      console.warn('Error calculating restaurant reviews summary with date range:', error);
      return null;
    }
  },

  /**
   * Get review summary for a tour with date range filtering
   * Uses optimized summary endpoint when no dates, otherwise fetches and filters client-side
   * @param tourId - Tour ID
   * @param fromDate - Start date (ISO format: YYYY-MM-DD)
   * @param toDate - End date (ISO format: YYYY-MM-DD)
   * @returns Promise with review summary statistics
   */
  getTourReviewsSummaryByDateRange: async (
    tourId: number,
    fromDate?: string,
    toDate?: string
  ): Promise<ReviewSummary | null> => {
    try {
      // If no date filtering, use optimized summary endpoint
      if (!fromDate && !toDate) {
        return await reviewService.getTourReviewsSummary(tourId);
      }

      // Fetch reviews with server-side date filtering (API max is 100 per page)
      // We need to paginate to get all reviews
      let allReviews: any[] = [];
      let page = 1;
      let hasMore = true;
      
      while (hasMore) {
        const response = await reviewService.getTourReviews(tourId, {
          page: page,
          page_size: 100, // API maximum
          from_date: fromDate,
          to_date: toDate,
        });
        
        allReviews = allReviews.concat(response.reviews);
        
        // Check if there are more pages
        hasMore = response.reviews.length === 100;
        page++;
        
        // Safety limit to avoid infinite loops
        if (page > 50) break; // Max 5000 reviews
      }

      // Server has already filtered by date range
      const reviews = allReviews;

      // Calculate summary from filtered reviews
      const verifiedReviews = reviews.filter(r => r.is_verified);
      const unverifiedReviews = reviews.filter(r => !r.is_verified);

      const verifiedCount = verifiedReviews.length;
      const unverifiedCount = unverifiedReviews.length;
      const totalCount = reviews.length;

      const verifiedAvg = verifiedCount > 0
        ? verifiedReviews.reduce((sum, r) => sum + r.rating, 0) / verifiedCount
        : null;

      const unverifiedAvg = unverifiedCount > 0
        ? unverifiedReviews.reduce((sum, r) => sum + r.rating, 0) / unverifiedCount
        : null;

      const totalAverage = totalCount > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalCount
        : null;

      return {
        verified_average_rating: verifiedAvg,
        unverified_average_rating: unverifiedAvg,
        verified_reviews_count: verifiedCount,
        unverified_reviews_count: unverifiedCount,
        total_reviews_count: totalCount,
        total_reviews: totalCount,
        average_rating: totalAverage ?? 0,
        rating_distribution: {},
      };
    } catch (error) {
      console.warn('Error calculating tour reviews summary with date range:', error);
      return null;
    }
  },

  /**
   * Post a response to a review (owner only)
   * @param reviewId - Review ID to respond to
   * @param responseData - Response data
   * @param token - Auth token (required, must be owner)
   * @returns Promise with created review response
   */
  postReviewResponse: async (
    reviewId: number,
    responseData: ReviewResponseCreate,
    token: string
  ): Promise<ReviewResponse> => {
    const url = buildApiUrl(`/reviews/${reviewId}/response`);
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const res = await safeFetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(responseData),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));

      // Handle specific error codes
      if (res.status === 401) {
        throw new Error('Debes iniciar sesión para responder a reseñas');
      } else if (res.status === 403) {
        throw new Error('No tienes permiso para responder a esta reseña. Solo el propietario del establecimiento puede responder.');
      } else if (res.status === 404) {
        throw new Error('Reseña no encontrada');
      } else if (res.status === 409) {
        throw new Error('Esta reseña ya tiene una respuesta');
      } else if (res.status === 400) {
        throw new Error(extractErrorMessageFromResponse(errorData, 'La respuesta no puede estar vacía'));
      }

      throw new Error(extractErrorMessageFromResponse(errorData, 'No se pudo publicar la respuesta'));
    }

    const response = await res.json();
    return {
      id: response.id,
      review_id: response.review_id,
      owner_id: response.owner_id,
      text: response.text,
      published_at: response.published_at,
    };
  },

  /**
   * Get top liked reviews across all establishments
   * @returns Promise with array of top liked reviews
   * 
   * Endpoint: GET /api/v1/reviews/top-liked
   * Response: Array of reviews with title, body, rating, likes, tourist info
   */
  getTopLikedReviews: async (): Promise<Array<{
    title: string;
    body: string;
    rating: number;
    likes: number;
    tourist_first_name: string;
    tourist_last_name: string;
    tourist_email: string;
  }>> => {
    try {
      const url = buildApiUrl('/reviews/top-liked');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };

      const res = await safeFetch(url, { headers });
      if (!res.ok) {
        console.warn('Top liked reviews endpoint not available:', res.status);
        return [];
      }

      const reviews = await res.json();
      return Array.isArray(reviews) ? reviews : [];
    } catch (error) {
      console.warn('Error fetching top liked reviews:', error);
      return [];
    }
  },
};