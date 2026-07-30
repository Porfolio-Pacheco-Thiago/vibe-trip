'use client';

import { useState, useRef, useEffect } from 'react';
import { MessageSquare, Star, Upload, ImageIcon, X, Loader2, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/auth-context';
import { toast } from '@/hooks/use-toast';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';
import { reservationService, type RestaurantReservationOut, type TourReservationOut } from '@/services/reservationService';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ReviewInputProps {
  entityId: number;
  isTour?: boolean;
  onReviewSubmit?: (review: {
    rating: number;
    title: string;
    description: string;
    images: File[];
    reservation_id?: number;
  }) => Promise<void>;
  skipReservationSelector?: boolean; // If true, skip the initial flow and show form directly
  initialReservationId?: number; // Pre-set reservation ID when called from booking card
}

interface UploadingImage {
  file: File;
  preview: string;
}

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

type Reservation = RestaurantReservationOut | TourReservationOut;

export default function ReviewInput({
  entityId,
  isTour = false,
  onReviewSubmit,
  skipReservationSelector = false,
  initialReservationId,
}: ReviewInputProps) {
  const { user, isLoggedIn, token } = useAuth();
  const photoInputRef = useRef<HTMLInputElement>(null);
  
  // Flow states
  const [showReservationSelector, setShowReservationSelector] = useState(false);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loadingReservations, setLoadingReservations] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [showReviewForm, setShowReviewForm] = useState(skipReservationSelector);
  
  // Form states
  const [rating, setRating] = useState<number>(1);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [images, setImages] = useState<UploadingImage[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<{
    rating?: string;
    title?: string;
    description?: string;
    images?: string;
    submit?: string;
  }>({});

  // Check if user is a tourist
  const isTourist = isLoggedIn && user?.role === 'tourist';

  // Don't render if user is not logged in or not a tourist
  if (!isLoggedIn || !isTourist) {
    return null;
  }

  // Fetch user's reservations when clicking "Write a Review"
  const handleWriteReview = async () => {
    if (!token) {
      toast({
        title: 'Error',
        description: 'Debes iniciar sesión para dejar una reseña',
        variant: 'destructive',
      });
      return;
    }

    setLoadingReservations(true);
    setShowReservationSelector(true);

    try {
      const reservationsData = isTour
        ? await reservationService.getMyTourReservations(entityId, token)
        : await reservationService.getMyRestaurantReservations(entityId, token);

      console.log('[ReviewInput] Fetched reservations:', {
        entityId,
        isTour,
        count: reservationsData.length,
        reservations: reservationsData.map(r => ({
          id: r.id,
          restaurant_id: 'restaurant_id' in r ? r.restaurant_id : undefined,
          tour_id: 'tour_id' in r ? r.tour_id : undefined,
          reservation_date: r.reservation_date,
          reservation_time: r.reservation_time,
          status: r.status,
          verificated: r.verificated,
          review_id: r.review_id,
        }))
      });

      // Filter reservations: only show confirmed reservations that match entityId
      // We'll show all of them but disable non-verified ones
      const availableReservations = reservationsData.filter((r) => {
        const matchesEntity = isTour 
          ? ('tour_id' in r && r.tour_id === entityId)
          : ('restaurant_id' in r && r.restaurant_id === entityId);
        
        return matchesEntity && r.status === 'confirmed';
      });

      if (availableReservations.length !== reservationsData.filter(r => r.status === 'confirmed').length) {
        console.warn('[ReviewInput] Some reservations were filtered out due to entityId mismatch:', {
          entityId,
          total: reservationsData.length,
          filtered: availableReservations.length,
        });
      }

      // Sort by date (most recent first) and auto-select the latest verified reservation
      const sortedReservations = availableReservations.sort((a, b) => {
        const dateA = new Date(`${a.reservation_date}T${a.reservation_time}`);
        const dateB = new Date(`${b.reservation_date}T${b.reservation_time}`);
        return dateB.getTime() - dateA.getTime();
      });

      setReservations(sortedReservations);

      // Don't auto-select reservations - let the user choose which reservation to review
      // This prevents confusion when a verified past reservation is auto-selected but
      // doesn't appear in the "active" filter of the reservations list
      // The user can see all available reservations and choose the one they want to review

      // Don't show error toast - user can still write a review without a reservation
      // Just keep the dialog open so they can choose to write without a reservation
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al cargar las reservas';
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setLoadingReservations(false);
    }
  };

  // Check if reservation is in the past
  const isPastReservation = (reservation: Reservation): boolean => {
    const reservationDateTime = new Date(
      `${reservation.reservation_date}T${reservation.reservation_time}`
    );
    return reservationDateTime < new Date();
  };

  // Check if reservation can be verified (past date AND owner confirmed attendance)
  const canBeVerified = (reservation: Reservation): boolean => {
    return isPastReservation(reservation) && (reservation.verificated === true);
  };

  // Format date for display - use literal value from API without timezone conversion
  const formatDate = (dateString: string): string => {
    // Parse date string (YYYY-MM-DD) as literal values
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day); // month is 0-indexed, creates local date
    
    // Get weekday name
    const weekdays = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const weekday = weekdays[date.getDay()];
    
    // Get month name
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const monthName = months[month - 1];
    
    // Return formatted date using literal values
    return `${weekday}, ${day} ${monthName} ${year}`;
  };

  // Format time for display - use literal value from API
  const formatTime = (timeString: string): string => {
    // Extract hours and minutes from literal time string (HH:MM:SS or HH:MM)
    const timeParts = timeString.split(':');
    const hour = parseInt(timeParts[0], 10);
    const minutes = timeParts[1] || '00';
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  // Handle reservation selection - use review_id from API as source of truth
  const handleSelectReservation = (reservation: Reservation) => {
    // Check if reservation already has a review using review_id from API
    if (reservation.review_id !== null && reservation.review_id !== undefined) {
      toast({
        title: 'Reserva ya reseñada',
        description: 'Esta reserva ya tiene una reseña asociada. No podés crear otra.',
        variant: 'destructive',
      });
      return;
    }

    // All checks passed, allow selection
    setSelectedReservation(reservation);
    setShowReservationSelector(false);
    setShowReviewForm(true);
  };

  const handleStarClick = (star: number) => {
    setRating(star);
    if (errors.rating) {
      setErrors((prev) => ({ ...prev, rating: undefined }));
    }
  };

  const validateImage = (file: File): { valid: boolean; error?: string } => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: `${file.name}: Formato no permitido. Usá JPG, PNG o WebP.`,
      };
    }
    
    if (file.size > MAX_IMAGE_SIZE) {
      return {
        valid: false,
        error: `${file.name}: La imagen excede el tamaño máximo de ${(MAX_IMAGE_SIZE / (1024 * 1024)).toFixed(0)}MB.`,
      };
    }
    
    return { valid: true };
  };

  const handleImageFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setErrors((prev) => ({ ...prev, images: undefined }));
    const fileArray = Array.from(files);
    
    if (images.length + fileArray.length > MAX_IMAGES) {
      setErrors((prev) => ({ 
        ...prev, 
        images: `No podés subir más de ${MAX_IMAGES} imágenes por reseña.` 
      }));
      return;
    }

    const validImages: UploadingImage[] = [];
    const errors: string[] = [];

    fileArray.forEach((file) => {
      const validation = validateImage(file);
      if (!validation.valid) {
        errors.push(validation.error!);
      } else {
        validImages.push({
          file,
          preview: URL.createObjectURL(file),
        });
      }
    });

    if (errors.length > 0) {
      setErrors((prev) => ({ ...prev, images: errors.join('\n') }));
      return;
    }

    setImages((prev) => [...prev, ...validImages]);
  };

  const handleImageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleImageFiles(e.target.files);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isSubmitting) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (isSubmitting) return;

    const files = e.dataTransfer.files;
    handleImageFiles(files);
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const newImages = [...prev];
      URL.revokeObjectURL(newImages[index].preview);
      newImages.splice(index, 1);
      return newImages;
    });
  };

  const handleSubmit = async () => {
    setErrors({});
    
    const newErrors: typeof errors = {};
    
    if (rating === 0) {
      newErrors.rating = 'Por favor seleccioná una calificación';
    }

    if (!title.trim()) {
      newErrors.title = 'Por favor ingresá un título para tu reseña';
    }

    if (!description.trim()) {
      newErrors.description = 'Por favor ingresá tu opinión';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      if (onReviewSubmit) {
        // Use initialReservationId if provided (from booking card), otherwise use selectedReservation
        const reservationId = initialReservationId || selectedReservation?.id;
        console.log('[ReviewInput] Submitting review:', {
          reservationId,
          hasInitialReservationId: !!initialReservationId,
          hasSelectedReservation: !!selectedReservation,
          rating,
          imageCount: images.length
        });

        await onReviewSubmit({
          rating,
          title: title.trim(),
          description: description.trim(),
          images: images.map(img => img.file),
          reservation_id: reservationId,
        });

        console.log('[ReviewInput] Review submitted successfully');
      }

      // Clean up image previews
      images.forEach(img => URL.revokeObjectURL(img.preview));

      // Reset form
      setRating(1);
      setTitle('');
      setDescription('');
      setImages([]);
      setErrors({});
      setSelectedReservation(null);
      setShowReviewForm(false);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'No se pudo enviar la reseña';
      
      setErrors({ submit: errorMessage });
      
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // If review form is not shown, show "Write a Review" button
  if (!showReviewForm) {
    return (
      <>
        <section className="bg-transparent shadow-none border-none">
          <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Dejá tu reseña</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Compartí tu experiencia con otros usuarios
          </p>
          <Button
            onClick={handleWriteReview}
            className={cn(
              "font-semibold shadow-lg transition-all duration-300",
              isTour 
              ? "bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
              : "bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
            )}
          >
            <MessageSquare className="w-4 h-4 mr-2" />
            Escribir reseña
          </Button>
        </section>

        {/* Reservation Selector Dialog */}
        <Dialog open={showReservationSelector} onOpenChange={setShowReservationSelector}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Seleccioná tu visita</DialogTitle>
              <DialogDescription>
                Elegí qué visita querés reseñar, o escribí una reseña sin vincularla a una reserva
              </DialogDescription>
            </DialogHeader>

            {loadingReservations ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : reservations.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  No tenés reservas disponibles para reseñar. Podés escribir una reseña sin vincularla a una reserva.
                </p>
                <div className="flex gap-3 justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setShowReservationSelector(false)}
                  >
                    Cerrar
                  </Button>
                  <Button
                    onClick={() => {
                      setSelectedReservation(null);
                      setShowReservationSelector(false);
                      setShowReviewForm(true);
                    }}
                    className={cn(
                      "font-semibold shadow-lg transition-all duration-300",
                      isTour 
                      ? "bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                      : "bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
                    )}
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Escribir reseña sin reserva
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {reservations.map((reservation) => {
                  const isPast = isPastReservation(reservation);
                  const hasReview = !!reservation.review_id;
                  const isVerified = canBeVerified(reservation);
                  const isPastButNotVerified = isPast && !isVerified;
                  const isFuture = !isPast;
                  
                  // Only verified reservations without reviews are selectable
                  const isSelectable = isVerified && !hasReview;
                  // Verified but already reviewed - show green but dimmed
                  const isVerifiedWithReview = isVerified && hasReview;

                  return (
                    <button
                      key={reservation.id}
                      onClick={() => {
                        if (isSelectable && !isSubmitting) {
                          handleSelectReservation(reservation);
                        }
                      }}
                      disabled={!isSelectable || isSubmitting}
                      className={cn(
                        "w-full text-left p-4 rounded-lg border-2 transition-all",
                        isSelectable
                          ? "bg-green-50 dark:bg-green-900/10 border-green-300 dark:border-green-700 hover:border-green-400 dark:hover:border-green-600 hover:shadow-md cursor-pointer"
                          : isVerifiedWithReview
                          ? "bg-green-50 dark:bg-green-900/10 border-green-300 dark:border-green-700 opacity-50 cursor-not-allowed"
                          : "border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 opacity-60 cursor-not-allowed"
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Calendar className="w-4 h-4 text-gray-500" />
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {formatDate(reservation.reservation_date)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mb-2">
                            <Clock className="w-4 h-4 text-gray-500" />
                            <span className="text-gray-700 dark:text-gray-300">
                              {formatTime(reservation.reservation_time)}
                            </span>
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">
                            {reservation.attendees} {reservation.attendees === 1 ? 'persona' : 'personas'}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {isVerifiedWithReview ? (
                            <span className="px-3 py-1 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-medium opacity-70">
                              Ya reseñada
                            </span>
                          ) : hasReview ? (
                            <span className="px-3 py-1 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 text-xs font-medium">
                              Ya reseñada
                            </span>
                          ) : isSelectable ? (
                            <span className="px-3 py-1 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-medium flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              Verificada
                            </span>
                          ) : isPastButNotVerified ? (
                            <span className="px-3 py-1 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 text-xs font-medium">
                              Pendiente confirmación
                            </span>
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 text-xs font-medium">
                              Visita futura
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {/* Option to write review without reservation */}
                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedReservation(null);
                      setShowReservationSelector(false);
                      setShowReviewForm(true);
                    }}
                    className="w-full"
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Escribir reseña sin vincular a una reserva
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // Show review form (with or without reservation)
  return (
    <section className="bg-transparent shadow-none border-none">
      <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Dejá tu reseña</h2>

      {/* Selected Reservation Info - only show if a reservation is selected */}
      {selectedReservation && (
        <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Reseñando tu visita del:</p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-500" />
              <span className="font-semibold text-gray-900 dark:text-white">
                {formatDate(selectedReservation.reservation_date)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-500" />
              <span className="text-gray-700 dark:text-gray-300">
                {formatTime(selectedReservation.reservation_time)}
              </span>
            </div>
            {canBeVerified(selectedReservation) && (
              <span className="px-2 py-1 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Verificada
              </span>
            )}
            {isPastReservation(selectedReservation) && !canBeVerified(selectedReservation) && (
              <span className="px-2 py-1 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 text-xs font-medium">
                Pendiente confirmación
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedReservation(null);
              setShowReservationSelector(true);
            }}
            className="mt-2 text-xs"
          >
            Cambiar visita
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {/* Star Rating */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            Calificación <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => handleStarClick(star)}
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(0)}
                className="transition-all duration-200 hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 rounded-full p-1"
                disabled={isSubmitting}
              >
                <Star
                  className={`w-8 h-8 transition-all duration-200 ${
                    star <= (hoveredRating || rating)
                      ? 'fill-yellow-400 text-yellow-400 drop-shadow-lg'
                      : 'fill-gray-200 text-gray-300 dark:fill-gray-600 dark:text-gray-600'
                  }`}
                />
              </button>
            ))}
            {rating > 0 && (
              <span className="ml-2 text-sm font-medium text-gray-600 dark:text-gray-400">
                {rating} {rating === 1 ? 'estrella' : 'estrellas'}
              </span>
            )}
          </div>
          {errors.rating && (
            <p className="text-red-500 dark:text-red-400 text-sm">
              {errors.rating}
            </p>
          )}
        </div>

        {/* Title Input */}
        <div className="space-y-2">
          <label htmlFor="review-title" className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            Título <span className="text-red-500">*</span>
          </label>
          <Input
            id="review-title"
            type="text"
            placeholder="Resumí tu experiencia en pocas palabras"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title || errors.submit) {
                setErrors((prev) => ({ ...prev, title: undefined, submit: undefined }));
              }
            }}
            disabled={isSubmitting}
            className="border-gray-300 dark:border-gray-600 focus:border-cyan-500 dark:focus:border-cyan-500 focus:ring-cyan-500"
          />
          {errors.title && (
            <p className="text-red-500 dark:text-red-400 text-sm">
              {errors.title}
            </p>
          )}
        </div>

        {/* Description Textarea */}
        <div className="space-y-2">
          <label htmlFor="review-description" className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            Tu opinión <span className="text-red-500">*</span>
          </label>
          <Textarea
            id="review-description"
            placeholder="Contanos sobre tu experiencia..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description || errors.submit) {
                setErrors((prev) => ({ ...prev, description: undefined, submit: undefined }));
              }
            }}
            disabled={isSubmitting}
            rows={5}
            className="border-gray-300 dark:border-gray-600 focus:border-cyan-500 dark:focus:border-cyan-500 focus:ring-cyan-500 resize-none"
          />
          {errors.description && (
            <p className="text-red-500 dark:text-red-400 text-sm">
              {errors.description}
            </p>
          )}
        </div>

        {/* Image Upload Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300">
              <ImageIcon className="h-4 w-4 text-primary" />
              Fotos (opcional)
              <span className="text-xs text-muted-foreground font-normal">
                ({images.length}/{MAX_IMAGES})
              </span>
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => photoInputRef.current?.click()}
              disabled={isSubmitting || images.length >= MAX_IMAGES}
              className="gap-2 border-gray-300 dark:border-gray-600 hover:border-cyan-500 dark:hover:border-cyan-500"
            >
              <Upload className="h-4 w-4 text-primary" />
              Subir fotos
            </Button>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(',')}
            multiple
            onChange={handleImageInputChange}
            className="hidden"
            disabled={isSubmitting}
          />

          {images.length === 0 && (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                "flex flex-col items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200 ease-in-out py-8 px-4 cursor-pointer",
                isDragging
                  ? "border-cyan-500 dark:border-cyan-500 bg-cyan-500/10 scale-[1.02]"
                  : "border-gray-300 dark:border-gray-600 hover:border-cyan-500 dark:hover:border-cyan-500",
                isSubmitting && "opacity-50 cursor-not-allowed"
              )}
              onClick={() => !isSubmitting && photoInputRef.current?.click()}
            >
              <ImageIcon className={cn(
                "mb-2 h-10 w-10 transition-colors duration-200",
                isDragging ? "text-cyan-500" : "text-muted-foreground"
              )} />
              <p className="mb-1 text-sm font-medium text-foreground">
                {isDragging ? "Suelta las imágenes aquí" : "Agregá fotos a tu reseña"}
              </p>
              <p className="text-xs text-muted-foreground text-center">
                Arrastrá imágenes o hace clic para seleccionarlas
              </p>
            </div>
          )}

          {images.length > 0 && (
            <div 
              className="relative"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {isDragging && !isSubmitting && images.length < MAX_IMAGES && (
                <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm animate-in fade-in duration-200">
                  <div className="flex flex-col items-center gap-2 text-center">
                    <ImageIcon className="h-10 w-10 text-primary" />
                    <p className="text-sm font-medium text-primary">
                      Suelta para agregar más imágenes
                    </p>
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {images.map((image, index) => (
                  <div
                    key={index}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600 bg-muted"
                  >
                    <img
                      src={image.preview}
                      alt={`Preview ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                    
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      disabled={isSubmitting}
                      className="absolute right-1 top-1 rounded-full bg-black/60 backdrop-blur-sm p-1.5 text-white opacity-0 group-hover:opacity-100 hover:bg-black/80 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Eliminar imagen"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {errors.images && (
            <p className="text-red-500 dark:text-red-400 text-sm whitespace-pre-line">
              {errors.images}
            </p>
          )}
        </div>

        {errors.submit && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-red-600 dark:text-red-400 text-sm">
              {errors.submit}
            </p>
          </div>
        )}

        {/* Submit Button */}
        <div className='w-1/2 mx-auto p-4'>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={cn(
              "w-full font-semibold shadow-lg transition-all duration-300",
              isTour 
              ? "bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 py-6"
              : "bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white py-6"
            )}
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Enviando...</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4" />
                <span>Publicar reseña</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}
