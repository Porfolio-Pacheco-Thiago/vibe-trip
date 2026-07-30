'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Star, MessageSquare, Filter, X, ShieldCheck, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import ReviewCard from './review-card';
import ReviewInput from './review-input';
import type { Review, ReviewListResponse, ReviewFilterOptions, ReviewSummary, ReviewCreate } from '@/types/review';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import { reviewService } from '@/services/reviewService';
import { reviewMediaService } from '@/services/reviewMediaService';
import { getErrorMessage } from '@/lib/error-handler';

interface ReviewListProps {
  entityId: number; // Restaurant or tour ID
  isTour?: boolean;
  showDeleteButton?: boolean;
  isEstablishmentOwner?: boolean; // Whether current user owns the establishment
  establishmentOwnerId?: number; // ID of the establishment owner
}

type SortOption = 'newest' | 'oldest' | 'highest_rating' | 'lowest_rating' | 'most_liked';

export default function ReviewList({
  entityId,
  isTour = false,
  showDeleteButton = false,
  isEstablishmentOwner = false,
  establishmentOwnerId,
}: ReviewListProps) {
  const { token, user, isLoggedIn, refreshUserProfile } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedRating, setSelectedRating] = useState<number | undefined>(undefined);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalReviews, setTotalReviews] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 10;

  // Fetch summary from summary endpoint (calculate-on-read)
  useEffect(() => {
    const fetchSummary = async () => {
      setIsLoadingSummary(true);
      try {
        const summaryData = isTour
          ? await reviewService.getTourReviewsSummary(entityId)
          : await reviewService.getRestaurantReviewsSummary(entityId);
        
        if (summaryData) {
          setSummary(summaryData);
          // Update total reviews count from summary (this is the accurate total)
          setTotalReviews(summaryData.total_reviews_count || 0);
        } else {
          // Endpoint not available - will calculate from reviews instead
          // Set summary to null so component knows to calculate from reviews
          setSummary(null);
        }
      } catch (err) {
        // Should not happen now since service returns null instead of throwing
        // But keep as safety net
        console.warn('Unexpected error fetching review summary:', err);
        setSummary(null);
      } finally {
        setIsLoadingSummary(false);
      }
    };

    fetchSummary();
  }, [entityId, isTour]);

  // Track if this is initial load (to show full loading state) vs pagination (keep reviews visible)
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Fetch reviews - resets to page 1 when filters change
  useEffect(() => {
    const fetchReviews = async () => {
      setIsLoading(true);
      setIsInitialLoad(true);
      setError(null);
      setPage(1);
      setHasMore(true);

      try {
        const filters: ReviewFilterOptions = {
          sort_by: sortBy,
          page: 1,
          page_size: PAGE_SIZE,
        };
        if (selectedRating !== undefined) {
          filters.min_rating = selectedRating;
        }

        const response = isTour
          ? await reviewService.getTourReviews(entityId, filters, token || undefined)
          : await reviewService.getRestaurantReviews(entityId, filters, token || undefined);

        setReviews(response.reviews);
        // Never override totalReviews if summary has already loaded (it has the accurate count)
        // Only set it from response if summary hasn't loaded yet AND we have a valid total
        if (!summary && response.total && response.total > response.reviews.length) {
          setTotalReviews(response.total);
        }
        // Don't set hasMore here - let the useEffect handle it based on actual totalReviews
        // Update ref to track current filters
        prevFiltersRef.current = { sortBy, selectedRating, entityId, isTour };
      } catch (err) {
        const message = getErrorMessage(err);
        setError(message);
        toast({
          title: 'Error',
          description: message,
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
        setIsInitialLoad(false);
      }
    };

    fetchReviews();
  }, [entityId, isTour, sortBy, selectedRating, token]);

  // Track if we're changing filters (to avoid double fetch)
  const prevFiltersRef = useRef({ sortBy, selectedRating, entityId, isTour });
  
  // Load more reviews when page changes (append instead of replace)
  useEffect(() => {
    // Skip if page is 1 (handled by the filter effect above)
    if (page === 1) return;
    
    // Skip if filters changed (handled by the filter effect above)
    const filtersChanged = 
      prevFiltersRef.current.sortBy !== sortBy ||
      prevFiltersRef.current.selectedRating !== selectedRating ||
      prevFiltersRef.current.entityId !== entityId ||
      prevFiltersRef.current.isTour !== isTour;
    
    if (filtersChanged) {
      prevFiltersRef.current = { sortBy, selectedRating, entityId, isTour };
      return;
    }

    const loadMoreReviews = async () => {
      setIsLoading(true);
      setIsInitialLoad(false); // This is loading more, not initial load
      setError(null);

      try {
        const filters: ReviewFilterOptions = {
          sort_by: sortBy,
          page: page,
          page_size: PAGE_SIZE,
        };
        if (selectedRating !== undefined) {
          filters.min_rating = selectedRating;
        }

        const response = isTour
          ? await reviewService.getTourReviews(entityId, filters, token || undefined)
          : await reviewService.getRestaurantReviews(entityId, filters, token || undefined);

        // Append new reviews to existing ones
        // hasMore will be updated by the useEffect that watches reviews.length and totalReviews
        setReviews(prevReviews => [...prevReviews, ...response.reviews]);
      } catch (err) {
        const message = getErrorMessage(err);
        setError(message);
        toast({
          title: 'Error',
          description: message,
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadMoreReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, sortBy, selectedRating, entityId, isTour, token]);

  // Calculate total pages (ensure at least 1 page even if no reviews)
  const totalPages = Math.max(1, Math.ceil(totalReviews / PAGE_SIZE));

  // Update hasMore when reviews or totalReviews change
  useEffect(() => {
    // Use summary total if available, otherwise use totalReviews state
    const actualTotal = summary?.total_reviews_count ?? totalReviews;
    
    if (actualTotal > 0 && reviews.length > 0) {
      // Show button if we have fewer reviews than the total
      setHasMore(reviews.length < actualTotal);
    } else if (actualTotal === 0 && summary && summary.total_reviews_count > 0) {
      // If totalReviews is 0 but summary has a count, update it
      setTotalReviews(summary.total_reviews_count);
      setHasMore(reviews.length < summary.total_reviews_count);
    } else if (reviews.length === 0) {
      // If no reviews loaded yet, assume there might be more (will be updated when reviews load)
      setHasMore(true);
    }
  }, [reviews.length, totalReviews, summary]);

  // Navigation handlers - load more reviews
  const handleLoadMore = () => {
    if (hasMore && !isLoading) {
      setPage(prevPage => prevPage + 1);
    }
  };

  // Use summary from summary endpoint (calculate-on-read)
  // Fallback to calculated values if summary is not yet loaded
  const displaySummary = useMemo(() => {
    if (summary) {
      // Calculate total average rating (weighted average of verified and unverified)
      const totalAverage = (summary.verified_average_rating !== null && summary.verified_reviews_count > 0) || 
                          (summary.unverified_average_rating !== null && summary.unverified_reviews_count > 0)
        ? ((summary.verified_average_rating ?? 0) * summary.verified_reviews_count + 
           (summary.unverified_average_rating ?? 0) * summary.unverified_reviews_count) / 
          summary.total_reviews_count
        : 0;
      
      return {
        total_reviews: summary.total_reviews_count,
        average_rating: totalAverage,
        verified_average_rating: summary.verified_average_rating ?? null,
        verified_reviews_count: summary.verified_reviews_count,
        unverified_reviews_count: summary.unverified_reviews_count,
      };
    }
    
    // Fallback: calculate from current page of reviews while summary loads
    const total = reviews.length;
    if (total === 0) {
      return {
        total_reviews: 0,
        average_rating: 0,
        verified_average_rating: null,
        verified_reviews_count: 0,
        unverified_reviews_count: 0,
      };
    }

    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    const average = sum / total;
    
    const verified = reviews.filter((r) => r.is_verified);
    const verifiedAvg = verified.length > 0
      ? verified.reduce((sum, r) => sum + r.rating, 0) / verified.length
      : null;

    return {
      total_reviews: total,
      average_rating: Math.round(average * 10) / 10,
      verified_average_rating: verifiedAvg ? Math.round(verifiedAvg * 10) / 10 : null,
      verified_reviews_count: verified.length,
      unverified_reviews_count: reviews.length - verified.length,
    };
  }, [summary, reviews]);

  // Calculate verified/non-verified statistics from summary
  const verifiedStats = useMemo(() => {
    if (summary) {
      return {
        verified: {
          count: summary.verified_reviews_count,
          average: summary.verified_average_rating ?? 0,
        },
        nonVerified: {
          count: summary.unverified_reviews_count,
          average: summary.unverified_average_rating ?? 0,
        },
      };
    }
    
    // Fallback: calculate from current page
    const verified = reviews.filter((r) => r.is_verified);
    const nonVerified = reviews.filter((r) => !r.is_verified);

    const verifiedAvg = verified.length > 0
      ? verified.reduce((sum, r) => sum + r.rating, 0) / verified.length
      : 0;

    const nonVerifiedAvg = nonVerified.length > 0
      ? nonVerified.reduce((sum, r) => sum + r.rating, 0) / nonVerified.length
      : 0;

    return {
      verified: {
        count: verified.length,
        average: Math.round(verifiedAvg * 10) / 10,
      },
      nonVerified: {
        count: nonVerified.length,
        average: Math.round(nonVerifiedAvg * 10) / 10,
      },
    };
  }, [summary, reviews]);

  // Filter and sort reviews (client-side filtering is now handled by API, but keep for compatibility)
  const filteredAndSortedReviews = useMemo(() => {
    let filtered = [...reviews];

    // Filter by exact rating (already filtered by API, but keep for client-side consistency)
    if (selectedRating !== undefined) {
      filtered = filtered.filter((r) => r.rating === selectedRating);
    }

    // Sort (already sorted by API, but keep for client-side consistency)
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case 'oldest':
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case 'highest_rating':
          return b.rating - a.rating;
        case 'lowest_rating':
          return a.rating - b.rating;
        case 'most_liked':
          return b.likes_count - a.likes_count;
        default:
          return 0;
      }
    });

    return filtered;
  }, [reviews, sortBy, selectedRating]);

  const handleLike = async (reviewId: number) => {
    if (!isLoggedIn || !token) {
      throw new Error('Debes iniciar sesión para dar like a una reseña');
    }

    // Note: UI is already updated optimistically in ReviewCard
    // This function makes the API call in the background for eventual consistency
    
    try {
      // Call API - this will eventually sync with the server
      // The UI is already updated optimistically, so this ensures eventual consistency
      const updatedReview = await reviewService.likeReview(entityId, reviewId, isTour, token);
      
      // Update local state with server response to ensure eventual consistency
      // This syncs any server-side changes (e.g., if like count differs)
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                user_liked: updatedReview.user_liked,
                likes_count: updatedReview.likes_count,
                like_id: updatedReview.like_id,
              }
            : r
        )
      );
    } catch (error) {
      // Error will be handled by ReviewCard which will revert the optimistic update
      throw error;
    }
  };

  const handleUnlike = async (reviewId: number, likeId: number) => {
    if (!isLoggedIn || !token) {
      throw new Error('Debes iniciar sesión para quitar el like');
    }

    // Note: UI is already updated optimistically in ReviewCard
    // This function makes the API call in the background for eventual consistency

    try {
      // Call API - this will eventually sync with the server
      // The UI is already updated optimistically, so this ensures eventual consistency
      const updatedReview = await reviewService.unlikeReview(entityId, reviewId, likeId, isTour, token);
      
      // Update local state with server response to ensure eventual consistency
      // This syncs any server-side changes (e.g., if like count differs)
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                user_liked: updatedReview.user_liked,
                likes_count: updatedReview.likes_count,
                like_id: updatedReview.like_id,
              }
            : r
        )
      );
    } catch (error) {
      // Error will be handled by ReviewCard which will revert the optimistic update
      throw error;
    }
  };

  const handleDelete = async (reviewId: number) => {
    if (!isLoggedIn || !token) {
      return;
    }

    try {
      // TODO: Call API when ready
      // await reviewService.deleteReview(entityId, reviewId, isTour, token);
      
      // Update local state - summary will be recalculated automatically via useMemo
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (error) {
      throw error; // Let ReviewCard handle the error
    }
  };

  const handleResponse = async (reviewId: number, responseText: string) => {
    if (!isLoggedIn || !token) {
      toast({
        title: 'Error',
        description: 'Debes iniciar sesión para responder reseñas',
        variant: 'destructive',
      });
      throw new Error('Usuario no autenticado');
    }

    try {
      const response = await reviewService.postReviewResponse(
        reviewId,
        { text: responseText },
        token
      );

      // Update local state with new response
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, response }
            : r
        )
      );
    } catch (err) {
      const message = getErrorMessage(err);
      toast({
        title: 'Error al publicar respuesta',
        description: message,
        variant: 'destructive',
      });
      throw err; // Re-throw to keep dialog open
    }
  };

  const handleReviewSubmit = async (reviewData: {
    rating: number;
    title: string;
    description: string;
    images: File[];
    reservation_id?: number;
  }) => {
    if (!isLoggedIn || !token || !user) {
      toast({
        title: 'Error',
        description: 'Debes iniciar sesión para dejar una reseña',
        variant: 'destructive',
      });
      throw new Error('Usuario no autenticado');
    }

    // Step 1: Create the review first (this ensures the review text is submitted)
    const reviewCreateData: ReviewCreate = {
      rating: reviewData.rating,
      title: reviewData.title,
      description: reviewData.description,
      ...(isTour ? { tour_id: entityId } : { restaurant_id: entityId }),
      ...(reviewData.reservation_id && { reservation_id: reviewData.reservation_id }),
    };

    const newReview = await reviewService.createReview(
      entityId,
      reviewCreateData,
      isTour,
      token,
      user.name || user.first_name || 'Usuario',
      user.email
    );

    // Step 2: Try to upload photos if there are any
    // This happens AFTER the review is created, so review text is already saved
    if (reviewData.images && reviewData.images.length > 0) {
      try {
        const uploadResult = await reviewMediaService.uploadMultipleImages(
          newReview.id,
          reviewData.images,
          token
        );

        // Update the review with the image URLs from the response
        if (uploadResult.success && uploadResult.imageUrls && uploadResult.imageUrls.length > 0) {
          newReview.image_urls = uploadResult.imageUrls;
          // Show success message with photo count
          toast({
            title: '¡Reseña enviada!',
            description: `Tu reseña se ha publicado correctamente con ${uploadResult.imageUrls.length} foto${uploadResult.imageUrls.length > 1 ? 's' : ''}.`,
          });
        } else {
          toast({
            title: 'Reseña publicada sin fotos',
            description: uploadResult.error || 'Tu reseña se publicó correctamente, pero no se pudieron subir las fotos.',
            variant: 'default',
          });
        }
      } catch (photoError) {
        // Photo upload completely failed, but review was created
        console.error('Error uploading photos:', photoError);
        toast({
          title: 'Reseña publicada sin fotos',
          description: 'Tu reseña se publicó correctamente, pero hubo un error al subir las fotos.',
          variant: 'default',
        });
      }
    }

    // Step 3: Add the review to the list (with or without photos)
    // The backend already sets is_verified correctly based on reservation_id (calculate-on-read)
    setReviews((prev) => [newReview, ...prev]);
    
    // Step 3.5: Actualizar perfil para reflejar puntos de gamificación ganados
    await refreshUserProfile();
    
    // Step 4: Refresh summary from summary endpoint to get accurate counts
    try {
      const summaryData = isTour
        ? await reviewService.getTourReviewsSummary(entityId)
        : await reviewService.getRestaurantReviewsSummary(entityId);
      
      if (summaryData) {
        setSummary(summaryData);
      }
      // If null, summary endpoint not available - will calculate from reviews
    } catch (err) {
      // Should not happen now since service returns null instead of throwing
      console.warn('Unexpected error refreshing summary after review creation:', err);
    }
  };

  const clearFilters = () => {
    setSelectedRating(undefined);
  };

  const hasActiveFilters = selectedRating !== undefined;

  // Render star rating display
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => {
      const starValue = i + 1;
      const isFilled = starValue <= rating;
      return (
        <Star
          key={i}
          className={`w-4 h-4 ${
            isFilled
              ? 'fill-yellow-400 text-yellow-400'
              : 'fill-gray-200 text-gray-200 dark:fill-gray-700 dark:text-gray-700'
          }`}
        />
      );
    });
  };

  // Summary is always calculated from reviews, so it's always available

  return (
    <section className="space-y-6 animate-fadeIn">
      {/* Review Input Section - Only shows for logged-in tourists */}
      <ReviewInput 
        entityId={entityId}
        isTour={isTour}
        onReviewSubmit={handleReviewSubmit}
      />
      
      {/* Divider line */}
      <hr className="border-gray-300 dark:border-gray-600" />

      {/* Header with Average Rating */}
      <Card className="bg-gradient-to-br from-primary/5 via-background to-secondary/5 border-primary/20">
        <CardHeader>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1">
              <CardTitle className="text-2xl font-bold mb-2 flex items-center gap-2">
                <MessageSquare className="w-6 h-6 text-primary" />
                Reseñas
              </CardTitle>
              {isLoading ? (
                <div className="flex items-center gap-2 mt-2">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  <span className="text-muted-foreground">Cargando reseñas...</span>
                </div>
              ) : error ? (
                <div className="mt-2">
                  <p className="text-destructive mb-2">{error}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setError(null);
                      setIsLoading(true);
                      // Trigger refetch via useEffect
                      setPage(1);
                    }}
                  >
                    Reintentar
                  </Button>
                </div>
              ) : displaySummary.total_reviews > 0 ? (
                <div className="space-y-4 mt-2">
                  {/* Main Statistics - VERIFIED RATING (Most Prominent) */}
                  {verifiedStats.verified.count > 0 && (
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-3 bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-950/20 dark:to-orange-950/20 px-6 py-4 rounded-2xl border-2 border-yellow-400/30">
                        <Star className="w-12 h-12 fill-yellow-400 text-yellow-400 drop-shadow-md" />
                        <div>
                          <span className="text-5xl font-black text-foreground block leading-none">
                            {verifiedStats.verified.average.toFixed(1)}
                          </span>
                          <span className="text-xs font-semibold text-yellow-700 dark:text-yellow-400 uppercase tracking-wide mt-1 block">
                            ✓ Verificadas
                          </span>
                        </div>
                      </div>
                      <span className="text-base text-muted-foreground font-medium">
                        {verifiedStats.verified.count} {verifiedStats.verified.count === 1 ? 'reseña verificada' : 'reseñas verificadas'}
                      </span>
                      {isLoadingSummary && (
                        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                      )}
                    </div>
                  )}
                  
                  {/* Secondary Statistics - Non-Verified (Smaller, Less Prominent) */}
                  {verifiedStats.nonVerified.count > 0 && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground pl-2">
                      {verifiedStats.nonVerified.average > 0 && (
                        <div className="flex items-center gap-1.5 opacity-70">
                          <Star className="w-4 h-4 fill-gray-400 text-gray-400" />
                          <span className="font-semibold">
                            {verifiedStats.nonVerified.average.toFixed(1)}
                          </span>
                          <span className="text-xs">
                            ({verifiedStats.nonVerified.count} no verificada{verifiedStats.nonVerified.count > 1 ? 's' : ''})
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {/* If NO verified reviews, show unverified as main (but still less prominent than verified style) */}
                  {verifiedStats.verified.count === 0 && verifiedStats.nonVerified.count > 0 && (
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800/50 px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700">
                        <Star className="w-8 h-8 fill-gray-400 text-gray-400" />
                        <div>
                          <span className="text-3xl font-bold text-foreground block leading-none">
                            {verifiedStats.nonVerified.average.toFixed(1)}
                          </span>
                          <span className="text-xs text-muted-foreground uppercase tracking-wide mt-0.5 block">
                            No verificadas
                          </span>
                        </div>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {verifiedStats.nonVerified.count} {verifiedStats.nonVerified.count === 1 ? 'reseña' : 'reseñas'}
                      </span>
                    </div>
                  )}
                  
                  {/* Subtle message if summary endpoint unavailable but reviews are shown */}
                  {!isLoadingSummary && !summary && reviews.length > 0 && (
                    <p className="text-xs text-muted-foreground italic mt-1">
                      Mostrando reseñas disponibles
                    </p>
                  )}

                  {/* Total count info */}
                  {displaySummary.total_reviews > 0 && verifiedStats.verified.count > 0 && (
                    <div className="text-xs text-muted-foreground pl-2 italic">
                      Total: {displaySummary.total_reviews} {displaySummary.total_reviews === 1 ? 'reseña' : 'reseñas'}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground mt-2">Aún no hay reseñas</p>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Filters and Sort */}
      {displaySummary.total_reviews > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">Filtrar por:</span>
                
                {/* Rating Filter */}
                <Select
                  value={selectedRating?.toString() || 'all'}
                  onValueChange={(value) => {
                    if (value === 'all') {
                      setSelectedRating(undefined);
                    } else {
                      setSelectedRating(Number(value));
                    }
                  }}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Calificación" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="5">5 estrellas</SelectItem>
                    <SelectItem value="4">4 estrellas</SelectItem>
                    <SelectItem value="3">3 estrellas</SelectItem>
                    <SelectItem value="2">2 estrellas</SelectItem>
                    <SelectItem value="1">1 estrella</SelectItem>
                  </SelectContent>
                </Select>

                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="gap-2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                    Limpiar filtros
                  </Button>
                )}
              </div>

              {/* Sort */}
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">Ordenar por:</span>
                <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortOption)}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Más recientes</SelectItem>
                    <SelectItem value="oldest">Más antiguas</SelectItem>
                    <SelectItem value="highest_rating">Mayor calificación</SelectItem>
                    <SelectItem value="lowest_rating">Menor calificación</SelectItem>
                    <SelectItem value="most_liked">Más útiles</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reviews List */}
      <div data-reviews-section>
      {isLoading && isInitialLoad ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Cargando reseñas...</p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-destructive mb-4">{error}</p>
            <Button
              variant="outline"
              onClick={() => {
                setError(null);
                setIsLoading(true);
                setPage(1);
              }}
            >
              Reintentar
            </Button>
          </CardContent>
        </Card>
      ) : filteredAndSortedReviews.length > 0 ? (
        <div className="space-y-4 relative">
          {/* Show subtle loading overlay during pagination */}
          {isLoading && !isInitialLoad && (
            <div className="absolute inset-0 bg-background/50 backdrop-blur-sm z-10 flex items-center justify-center rounded-lg">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {filteredAndSortedReviews.map((review, index) => (
            <div
              key={review.id}
              className="animate-fadeIn"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <ReviewCard
                review={review}
                onLike={handleLike}
                onUnlike={handleUnlike}
                onDelete={handleDelete}
                onResponse={handleResponse}
                isTour={isTour}
                entityId={entityId}
                showDeleteButton={showDeleteButton}
                isEstablishmentOwner={isEstablishmentOwner}
                establishmentOwnerId={establishmentOwnerId}
              />
            </div>
          ))}

          {/* Load More Button */}
          {hasMore && (
            <div className="flex justify-center pt-6 border-t border-gray-200 dark:border-gray-700">
              <Button
                variant="outline"
                size="lg"
                onClick={handleLoadMore}
                disabled={isLoading}
                className="gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Cargando más reseñas...</span>
                  </>
                ) : (
                  <>
                    <ChevronRight className="w-5 h-5" />
                    <span>Cargar más reseñas</span>
                  </>
                )}
              </Button>
            </div>
          )}
          
          {/* Show count when all reviews are loaded */}
          {!hasMore && reviews.length > 0 && (
            <div className="text-center pt-6 border-t border-gray-200 dark:border-gray-700">
              <p className="text-sm text-muted-foreground">
                Mostrando {reviews.length} de {totalReviews} reseñas
              </p>
            </div>
          )}
        </div>
      ) : displaySummary.total_reviews === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Aún no hay reseñas
            </h3>
            <p className="text-muted-foreground">
              Sé el primero en compartir tu experiencia
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Filter className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No se encontraron reseñas
            </h3>
            <p className="text-muted-foreground mb-4">
              Intenta ajustar los filtros para ver más resultados
            </p>
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            )}
          </CardContent>
        </Card>
      )}
      </div>
    </section>
  );
}

