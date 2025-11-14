'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, ThumbsUp, Trash2, MoreVertical } from 'lucide-react';
import type { Review } from '@/types/review';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '@/contexts/auth-context';
import { toast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

interface ReviewCardProps {
  review: Review;
  onLike?: (reviewId: number) => Promise<void>;
  onUnlike?: (reviewId: number, likeId: number) => Promise<void>;
  onDelete?: (reviewId: number) => Promise<void>;
  isTour?: boolean;
  entityId: number; // Restaurant or tour ID
  showDeleteButton?: boolean;
}

const MAX_DESCRIPTION_LENGTH = 300; // Characters to show before truncating
const MAX_TITLE_LENGTH = 200; // Max title length (from requirements)

export default function ReviewCard({
  review,
  onLike,
  onUnlike,
  onDelete,
  isTour = false,
  entityId,
  showDeleteButton = false,
}: ReviewCardProps) {
  const { user, isLoggedIn } = useAuth();
  const router = useRouter();
  const [isLiked, setIsLiked] = useState(review.user_liked);
  const [likesCount, setLikesCount] = useState(review.likes_count);
  const [likeId, setLikeId] = useState(review.like_id);
  const [isLiking, setIsLiking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);

  // Check if current user is the review owner
  // Note: In real implementation, this should compare user IDs from the API
  // For now, we'll use a simple check - this will need proper user ID comparison when API is integrated
  const isOwner = user?.email === review.user_email || false; // Temporary: compare by email
  const canDelete = showDeleteButton && isOwner;

  // Format date
  const reviewDate = new Date(review.created_at);
  const timeAgo = formatDistanceToNow(reviewDate, { addSuffix: true, locale: es });

  // Truncate title if needed (shouldn't happen with API, but safety check)
  const displayTitle = review.title.length > MAX_TITLE_LENGTH
    ? review.title.substring(0, MAX_TITLE_LENGTH - 3) + '...'
    : review.title;

  // Truncate description
  const shouldTruncate = review.description.length > MAX_DESCRIPTION_LENGTH;
  const displayDescription = showFullDescription || !shouldTruncate
    ? review.description
    : review.description.substring(0, MAX_DESCRIPTION_LENGTH) + '...';

  const handleLikeToggle = async () => {
    if (!isLoggedIn) {
      // Redirect to login with current page as next parameter
      const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';
      router.push(`/auth/login?next=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (isLiking) return;

    // Store previous state for potential revert
    const previousLiked = isLiked;
    const previousLikesCount = likesCount;
    const previousLikeId = likeId;

    // OPTIMISTIC UPDATE: Update UI immediately (eventual consistency)
    if (isLiked && likeId) {
      // Unlike - optimistic update
      setIsLiked(false);
      setLikesCount((prev) => Math.max(0, prev - 1));
      setLikeId(undefined);
    } else {
      // Like - optimistic update
      setIsLiked(true);
      setLikesCount((prev) => prev + 1);
      setLikeId(review.id + 10000); // Temporary like ID (will be replaced by API response)
    }

    setIsLiking(true);

    // Make API call in background (eventual consistency)
    try {
      if (previousLiked && previousLikeId) {
        // Unlike
        if (onUnlike) {
          await onUnlike(review.id, previousLikeId);
        }
      } else {
        // Like
        if (onLike) {
          await onLike(review.id);
        }
      }
      // Success - state already updated optimistically, no need to change
    } catch (error) {
      // Check if it's a "not available yet" error - don't revert in this case
      const errorMessage = error instanceof Error ? error.message : '';
      const isNotAvailableError = errorMessage.includes('aún no está disponible') || errorMessage.includes('guardó localmente');
      
      if (!isNotAvailableError) {
        // REVERT on real error - restore previous state
        setIsLiked(previousLiked);
        setLikesCount(previousLikesCount);
        setLikeId(previousLikeId);
      }

      // Show appropriate message
      if (isNotAvailableError) {
        // Friendly message for development mode
        toast({
          title: 'Like guardado',
          description: 'Tu like se guardó correctamente. La sincronización con el servidor estará disponible próximamente.',
          variant: 'default',
        });
      } else {
        // Error message for real failures
        toast({
          title: 'Error al actualizar el like',
          description: errorMessage || 'No se pudo actualizar el like. Por favor, intenta nuevamente más tarde.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsLiking(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;

    if (!confirm('¿Estás seguro de que deseas eliminar esta reseña? Esta acción no se puede deshacer.')) {
      return;
    }

    try {
      setIsDeleting(true);
      await onDelete(review.id);
      toast({
        title: 'Reseña eliminada',
        description: 'Tu reseña ha sido eliminada correctamente',
        variant: 'default',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'No se pudo eliminar la reseña',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Generate star rating display
  const renderStars = () => {
    return Array.from({ length: 5 }, (_, i) => {
      const starValue = i + 1;
      const isFilled = starValue <= review.rating;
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

  return (
    <Card className="group hover:shadow-lg transition-all duration-300 animate-fadeIn">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            {/* Title with overflow handling */}
            <h3 className="font-semibold text-lg text-foreground mb-2 line-clamp-2 wrap-break-word">
              {displayTitle}
            </h3>
            
            {/* Rating and User Info */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1">
                {renderStars()}
                <span className="ml-1 text-sm font-medium text-foreground">
                  {review.rating}
                </span>
              </div>
              
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="font-medium">{review.user_name || 'Usuario'}</span>
                <span>•</span>
                <span>{timeAgo}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {canDelete && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleDelete}
                disabled={isDeleting}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                title="Eliminar reseña"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Description */}
        <div className="text-muted-foreground leading-relaxed">
          <p className="whitespace-pre-wrap wrap-break-word">{displayDescription}</p>
          {shouldTruncate && (
            <Button
              variant="link"
              size="sm"
              onClick={() => setShowFullDescription(!showFullDescription)}
              className="p-0 h-auto mt-2 text-primary"
            >
              {showFullDescription ? 'Mostrar menos' : 'Mostrar más'}
            </Button>
          )}
        </div>

        {/* Like Button */}
        <div className="flex items-center gap-2 pt-2 border-t border-border">
          <Button
            variant={isLiked ? 'default' : 'outline'}
            size="sm"
            onClick={handleLikeToggle}
            disabled={isLiking}
            className={`gap-2 transition-all duration-200 cursor-pointer active:scale-95 ${
              isLiked
                ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                : 'hover:bg-accent'
            } ${isLiking ? 'opacity-70 cursor-wait' : ''}`}
          >
            <ThumbsUp
              className={`w-4 h-4 transition-transform duration-200 ${
                isLiked ? 'fill-current' : ''
              } ${isLiking ? 'animate-pulse' : ''}`}
            />
            <span>{likesCount}</span>
            {isLiking && (
              <span className="ml-1 text-xs opacity-70 animate-pulse">...</span>
            )}
          </Button>
          
          {!isLoggedIn && (
            <span className="text-xs text-muted-foreground">
              Haz clic para iniciar sesión
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

