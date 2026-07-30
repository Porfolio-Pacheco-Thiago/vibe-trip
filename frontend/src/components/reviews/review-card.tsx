'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Star, ThumbsUp, Trash2, ShieldCheck, ChevronLeft, ChevronRight, MessageSquareReply } from 'lucide-react';
import type { Review } from '@/types/review';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '@/contexts/auth-context';
import { toast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { buildImageUrl } from '@/lib/api-config';
import ReviewResponseDialog from './review-response-dialog';

interface ReviewCardProps {
  review: Review;
  onLike?: (reviewId: number) => Promise<void>;
  onUnlike?: (reviewId: number, likeId: number) => Promise<void>;
  onDelete?: (reviewId: number) => Promise<void>;
  onResponse?: (reviewId: number, responseText: string) => Promise<void>;
  isTour?: boolean;
  entityId: number; // Restaurant or tour ID
  showDeleteButton?: boolean;
  isEstablishmentOwner?: boolean; // Whether current user owns the establishment
  establishmentOwnerId?: number; // ID of the establishment owner
}

const MAX_DESCRIPTION_LENGTH = 300; // Characters to show before truncating
const MAX_TITLE_LENGTH = 200; // Max title length (from requirements)

export default function ReviewCard({
  review,
  onLike,
  onUnlike,
  onDelete,
  onResponse,
  isTour = false,
  entityId,
  showDeleteButton = false,
  isEstablishmentOwner = false,
  establishmentOwnerId,
}: ReviewCardProps) {
  const { user, isLoggedIn } = useAuth();
  const router = useRouter();
  const [isLiked, setIsLiked] = useState(review.user_liked);
  const [likesCount, setLikesCount] = useState(review.likes_count);
  const [likeId, setLikeId] = useState(review.like_id);
  const [isLiking, setIsLiking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [showResponseDialog, setShowResponseDialog] = useState(false);

  // Check if current user is the review owner
  // Note: In real implementation, this should compare user IDs from the API
  // For now, we'll use a simple check - this will need proper user ID comparison when API is integrated
  const isReviewOwner = user?.email === review.user_email || false; // Temporary: compare by email
  const canDelete = showDeleteButton && isReviewOwner;

  // Check if current user can respond (must be establishment owner and no response exists yet)
  const canRespond = isEstablishmentOwner && !review.response && user?.role === 'company';
  
  // Owners (company users) cannot like reviews - they can only see the count
  const isOwner = user?.role === 'company';
  
  // Format dates
  const reviewDate = new Date(review.created_at);
  const timeAgo = formatDistanceToNow(reviewDate, { addSuffix: true, locale: es });

  const responseDate = review.response ? new Date(review.response.published_at) : null;
  const responseTimeAgo = responseDate ? formatDistanceToNow(responseDate, { addSuffix: true, locale: es }) : null;

  // Truncate title if needed (shouldn't happen with API, but safety check)
  const displayTitle = review.title.length > MAX_TITLE_LENGTH
    ? review.title.substring(0, MAX_TITLE_LENGTH - 3) + '...'
    : review.title;

  // Truncate description
  const shouldTruncate = review.description.length > MAX_DESCRIPTION_LENGTH;
  const displayDescription = showFullDescription || !shouldTruncate
    ? review.description
    : review.description.substring(0, MAX_DESCRIPTION_LENGTH) + '...';

  // Get images array (support both new images format and legacy image_urls)
  const reviewImages = review.images && review.images.length > 0
    ? review.images
    : (review.image_urls && review.image_urls.length > 0
      ? review.image_urls.map((url, idx) => ({
          id: idx,
          review_id: review.id,
          image_url: url,
          uploaded_at: review.created_at,
        }))
      : []);

  const handleImageClick = (index: number) => {
    setSelectedImageIndex(index);
  };

  const handleCloseLightbox = () => {
    setSelectedImageIndex(null);
  };

  const handlePreviousImage = () => {
    if (selectedImageIndex !== null && selectedImageIndex > 0) {
      setSelectedImageIndex(selectedImageIndex - 1);
    }
  };

  const handleNextImage = () => {
    if (selectedImageIndex !== null && selectedImageIndex < reviewImages.length - 1) {
      setSelectedImageIndex(selectedImageIndex + 1);
    }
  };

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

  const handleResponseSubmit = async (text: string) => {
    if (!onResponse) return;

    try {
      await onResponse(review.id, text);
      
      toast({
        title: 'Respuesta publicada',
        description: 'Tu respuesta ha sido publicada correctamente',
        variant: 'default',
      });
    } catch (error) {
      toast({
        title: 'Error al publicar respuesta',
        description: error instanceof Error ? error.message : 'No se pudo publicar la respuesta',
        variant: 'destructive',
      });
      throw error; // Re-throw to keep dialog open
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

              {/* Verification Badge */}
              {review.is_verified && (
                <Badge 
                  variant="outline" 
                  className="gap-1 bg-primary/10 text-primary border-primary/20"
                  title="Reseña verificada - De una reserva confirmada"
                >
                  <ShieldCheck className="w-3 h-3" />
                  Verificada
                </Badge>
              )}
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

        {/* Review Images Gallery */}
        {reviewImages.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mt-4">
            {reviewImages.map((img, idx) => (
              <div
                key={img.id || idx}
                className="relative aspect-square rounded-lg overflow-hidden cursor-pointer hover:opacity-90 transition-opacity bg-muted"
                onClick={() => handleImageClick(idx)}
              >
                <Image
                  src={buildImageUrl(img.image_url)}
                  alt={`Review image ${idx + 1}`}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
                />
              </div>
            ))}
          </div>
        )}

        {/* Like Button */}
        <div className="flex items-center gap-2 pt-2 border-t border-border">
          <Button
            variant={isLiked ? 'default' : 'outline'}
            size="sm"
            onClick={handleLikeToggle}
            disabled={isLiking || isOwner}
            className={`gap-2 transition-all duration-200 ${
              isOwner
                ? 'cursor-not-allowed opacity-60'
                : isLiked
                ? 'bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer active:scale-95'
                : 'hover:bg-accent cursor-pointer active:scale-95'
            } ${isLiking ? 'opacity-70 cursor-wait' : ''}`}
            title={isOwner ? 'Los propietarios no pueden dar like a las reseñas' : undefined}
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

          {/* Response Button - Only for establishment owners when no response exists */}
          {canRespond && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowResponseDialog(true)}
              className="gap-2 ml-auto"
            >
              <MessageSquareReply className="w-4 h-4" />
              Responder
            </Button>
          )}
        </div>

        {/* Owner Response Display */}
        {review.response && (
          <div className="mt-4">
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquareReply className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="font-semibold text-sm text-foreground">Respuesta del propietario</span>
                </div>
                {responseTimeAgo && (
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {responseTimeAgo}
                  </span>
                )}
              </div>
              <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed pl-6">
                {review.response.text}
              </p>
            </div>
          </div>
        )}
      </CardContent>

      {/* Response Dialog */}
      <ReviewResponseDialog
        open={showResponseDialog}
        onOpenChange={setShowResponseDialog}
        onSubmit={handleResponseSubmit}
        reviewTitle={review.title}
      />

      {/* Image Lightbox Modal */}
      <Dialog open={selectedImageIndex !== null} onOpenChange={(open) => !open && handleCloseLightbox()}>
        <DialogContent className="max-w-4xl w-full p-0 bg-black/95">
          <DialogHeader className="sr-only">
            <DialogTitle>Imagen de reseña</DialogTitle>
          </DialogHeader>
          {selectedImageIndex !== null && reviewImages[selectedImageIndex] && (
            <div className="relative w-full aspect-video bg-black">
              <Image
                src={buildImageUrl(reviewImages[selectedImageIndex].image_url)}
                alt={`Review image ${selectedImageIndex + 1}`}
                fill
                className="object-contain"
                sizes="100vw"
              />
              
              {/* Navigation buttons */}
              {reviewImages.length > 1 && (
                <>
                  {selectedImageIndex > 0 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handlePreviousImage}
                      className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </Button>
                  )}
                  {selectedImageIndex < reviewImages.length - 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleNextImage}
                      className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </Button>
                  )}
                  
                  {/* Image counter */}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/50 text-white px-3 py-1 rounded-full text-sm">
                    {selectedImageIndex + 1} / {reviewImages.length}
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

