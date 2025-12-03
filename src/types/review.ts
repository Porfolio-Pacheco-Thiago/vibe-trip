// Review types for VibeTrip
// These types define the structure of review data from the API

/**
 * Review like - represents a user's like on a review
 */
export interface ReviewLike {
  id: number;
  user_id: number;
  review_id: number;
  created_at: string;
}

/**
 * Review image - represents an image attached to a review
 */
export interface ReviewImageOut {
  id: number;
  review_id: number;
  image_url: string;
  uploaded_at: string;
}

/**
 * Review response - represents an owner's response to a review
 */
export interface ReviewResponse {
  id: number;
  review_id: number;
  owner_id: number;
  text: string;
  published_at: string; // ISO date string
}

/**
 * Review - represents a single review for a restaurant or tour
 */
export interface Review {
  id: number;
  restaurant_id?: number; // For restaurant reviews
  tour_id?: number; // For tour reviews
  user_id: number;
  user_name?: string; // User's display name
  user_email?: string; // User's email (optional, for display)
  rating: number; // 1-5 stars
  title: string; // Max 200 characters
  description: string; // Review text content
  images?: ReviewImageOut[]; // Array of review images (replaces image_urls)
  image_urls?: string[]; // Deprecated: Use images array instead. Kept for backward compatibility
  is_verified: boolean; // TRUE if review is linked to a reservation
  created_at: string; // ISO date string
  updated_at?: string; // ISO date string
  likes_count: number; // Total number of likes
  user_liked: boolean; // Whether the current user has liked this review
  like_id?: number; // ID of the current user's like (if exists)
  response?: ReviewResponse; // Owner's response to this review (if exists)
}

/**
 * Review summary - aggregated statistics for reviews
 * Matches backend ReviewSummary schema from calculate-on-read implementation
 */
export interface ReviewSummary {
  verified_average_rating: number | null; // Average rating from verified reviews only (this is the official rating)
  unverified_average_rating: number | null; // Average rating from unverified reviews only (for reference)
  verified_reviews_count: number; // Total number of verified reviews
  unverified_reviews_count: number; // Total number of unverified reviews
  total_reviews_count: number; // Total number of all reviews

  // Legacy fields for backward compatibility (calculated from above)
  total_reviews?: number; // Alias for total_reviews_count
  average_rating?: number; // Calculated: weighted average of verified and unverified ratings
  rating_distribution?: {
    [key: number]: number; // e.g., { 5: 10, 4: 5, 3: 2, 2: 1, 1: 0 }
  };
}

/**
 * Review list response from API
 */
export interface ReviewListResponse {
  reviews: Review[];
  summary: ReviewSummary;
  total: number;
  page?: number;
  page_size?: number;
}

/**
 * Review create request
 */
export interface ReviewCreate {
  restaurant_id?: number;
  tour_id?: number;
  rating: number;
  title: string;
  description: string;
  reservation_id?: number; // Optional: Links review to a specific reservation
}

/**
 * Review filter options
 */
export interface ReviewFilterOptions {
  min_rating?: number; // Filter by minimum rating (1-5)
  max_rating?: number; // Filter by maximum rating (1-5)
  sort_by?: 'newest' | 'oldest' | 'highest_rating' | 'lowest_rating' | 'most_liked';
  page?: number; // Page number for pagination (1-based)
  page_size?: number; // Number of reviews per page
  from_date?: string; // Filter reviews from this date (ISO format: YYYY-MM-DD)
  to_date?: string; // Filter reviews until this date (ISO format: YYYY-MM-DD)
}

/**
 * Review response create request
 */
export interface ReviewResponseCreate {
  text: string; // Response text content (min 1 character)
}

/**
 * Establishment info in top reviews
 */
export interface TopReviewEstablishment {
  id: number;
  owner_id: number;
  title: string;
}

/**
 * Top liked review - includes establishment information
 * Used in the homepage to show top reviews with links to establishments
 */
export interface TopLikedReview {
  title: string;
  body: string;
  likes: number;
  rating: number;
  tourist_first_name: string;
  tourist_last_name: string;
  tourist_email: string;
  restaurant: TopReviewEstablishment | null;
  tour: TopReviewEstablishment | null;
}
