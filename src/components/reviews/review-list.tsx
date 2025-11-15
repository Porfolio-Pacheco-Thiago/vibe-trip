'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Star, MessageSquare, Filter, X } from 'lucide-react';
import ReviewCard from './review-card';
import ReviewInput from './review-input';
import type { Review, ReviewListResponse, ReviewFilterOptions } from '@/types/review';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import { reviewService } from '@/services/reviewService';
import { reviewMediaService } from '@/services/reviewMediaService';

interface ReviewListProps {
  entityId: number; // Restaurant or tour ID
  isTour?: boolean;
  initialData?: ReviewListResponse; // Mock data for now
  showDeleteButton?: boolean;
}

type SortOption = 'newest' | 'oldest' | 'highest_rating' | 'lowest_rating' | 'most_liked';

export default function ReviewList({
  entityId,
  isTour = false,
  initialData,
  showDeleteButton = false,
}: ReviewListProps) {
  const { token, user, isLoggedIn } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedRating, setSelectedRating] = useState<number | undefined>(undefined);
  const [reviews, setReviews] = useState<Review[]>(initialData?.reviews || []);

  // Calculate summary from reviews (always derived from data, never hardcoded)
  const summary = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return {
        total_reviews: 0,
        average_rating: 0,
        rating_distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      };
    }

    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    const average = sum / total;

    const distribution: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((review) => {
      distribution[review.rating] = (distribution[review.rating] || 0) + 1;
    });

    return {
      total_reviews: total,
      average_rating: Math.round(average * 10) / 10, // Round to 1 decimal
      rating_distribution: distribution,
    };
  }, [reviews]);

  // Filter and sort reviews
  const filteredAndSortedReviews = useMemo(() => {
    let filtered = [...reviews];

    // Filter by exact rating
    if (selectedRating !== undefined) {
      filtered = filtered.filter((r) => r.rating === selectedRating);
    }

    // Sort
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

  const handleReviewSubmit = async (reviewData: {
    rating: number;
    title: string;
    description: string;
    images: File[];
  }) => {
    if (!isLoggedIn || !token || !user) {
      toast({
        title: 'Error',
        description: 'Debes iniciar sesión para dejar una reseña',
        variant: 'destructive',
      });
      return;
    }

    try {
      // Step 1: Create the review first (this ensures the review text is submitted)
      const newReview = await reviewService.createReview(
        entityId,
        reviewData,
        isTour,
        token,
        user.email || '0', // Use email as userId since User type doesn't have id
        user.name || user.first_name || 'Usuario',
        user.email
      );

      // Step 2: Try to upload photos if there are any
      // This happens AFTER the review is created, so review text is already saved
      if (reviewData.images && reviewData.images.length > 0) {
        try {
          const uploadResults = await reviewMediaService.uploadMultipleImages(
            newReview.id,
            reviewData.images,
            token,
            isTour
          );

          // Check if any uploads succeeded
          const successfulUploads = uploadResults.filter(r => r.success);
          const failedUploads = uploadResults.filter(r => !r.success);

          // Update the review with successful image URLs
          if (successfulUploads.length > 0) {
            newReview.image_urls = successfulUploads.map(r => r.imageUrl!);
          }

          // Show appropriate messages based on upload results
          if (failedUploads.length > 0 && successfulUploads.length > 0) {
            // Partial failure
            toast({
              title: 'Reseña publicada con advertencias',
              description: `Tu reseña se publicó correctamente, pero ${failedUploads.length} de ${reviewData.images.length} foto(s) no se pudieron subir: ${failedUploads.map(f => f.filename).join(', ')}`,
              variant: 'default',
            });
          } else if (failedUploads.length === reviewData.images.length) {
            // All photos failed
            toast({
              title: 'Reseña publicada sin fotos',
              description: 'Tu reseña se publicó correctamente, pero no se pudieron subir las fotos. Podés intentar agregarlas más tarde.',
              variant: 'default',
            });
          }
          // If all succeeded, the success message will be shown by ReviewInput
        } catch (photoError) {
          // Photo upload completely failed, but review was created
          console.error('Error uploading photos:', photoError);
          toast({
            title: 'Reseña publicada sin fotos',
            description: 'Tu reseña se publicó correctamente, pero hubo un error al subir las fotos. Podés intentar agregarlas más tarde.',
            variant: 'default',
          });
        }
      }

      // Step 3: Add the review to the list (with or without photos)
      setReviews((prev) => [newReview, ...prev]);

      // Success toast is shown by ReviewInput component (if no photo issues)
    } catch (error) {
      // This error is for review creation failure only
      // Error toast is shown by ReviewInput component
      throw error;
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
            <div>
              <CardTitle className="text-2xl font-bold mb-2 flex items-center gap-2">
                <MessageSquare className="w-6 h-6 text-primary" />
                Reseñas
              </CardTitle>
              {summary.total_reviews > 0 ? (
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1">
                    {renderStars(Math.round(summary.average_rating))}
                    <span className="ml-2 text-xl font-bold text-foreground">
                      {summary.average_rating.toFixed(1)}
                    </span>
                  </div>
                  <span className="text-muted-foreground">
                    ({summary.total_reviews} {summary.total_reviews === 1 ? 'reseña' : 'reseñas'})
                  </span>
                </div>
              ) : (
                <p className="text-muted-foreground mt-2">Aún no hay reseñas</p>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Filters and Sort */}
      {summary.total_reviews > 0 && (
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
      {filteredAndSortedReviews.length > 0 ? (
        <div className="space-y-4">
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
                isTour={isTour}
                entityId={entityId}
                showDeleteButton={showDeleteButton}
              />
            </div>
          ))}
        </div>
      ) : summary.total_reviews === 0 ? (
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
    </section>
  );
}

