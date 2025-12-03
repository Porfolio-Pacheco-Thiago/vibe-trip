'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Calendar,
  Clock,
  Compass,
  Users,
  Utensils,
  Trash2,
  MessageSquare,
  AlertCircle,
  Code,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react';
import { establishmentService } from '@/services/establishmentService';
import { tourService } from '@/services/tourService';
import { reviewService } from '@/services/reviewService';
import { reservationService } from '@/services/reservationService';
import { authService } from '@/services/authService';
import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import ReviewInput from '@/components/reviews/review-input';
import VerifyReservationModal from '@/components/booking/verify-reservation-modal';
import type { ReviewCreate } from '@/types/review';
import type { ReservationStatus } from '@/services/reservationService';

export interface Reservation {
  id?: number; // Reservation ID from backend (for owner view)
  reservation_id?: number; // Reservation ID from backend (for tourist view)
  user_id?: number;
  tourist_id?: number;
  restaurant_id?: number;
  tour_id?: number;
  reservation_date: string;
  reservation_time: string;
  attendees: number;
  type?: 'restaurant' | 'tour';
  status?: ReservationStatus;
  cancelled_at?: string;
  first_name?: string;
  last_name?: string;
  reservation_code?: string; // 4-letter reservation code
  verification_code?: string; // 4-letter verification code (for owner view)
  verificated?: boolean; // Whether reservation has been verified (owner view only)
  review_id?: number | null; // ID of the review linked to this reservation (null if no review exists)
}

export default function ReservationCard({
  reservation,
  isTourist = false,
  token,
  onCancel,
  onVerifySuccess,
}: {
  reservation: Reservation;
  isTourist?: boolean;
  token?: string;
  onCancel?: (reservation: Reservation) => Promise<void>;
  onVerifySuccess?: () => void;
}) {
  const { user, refreshUserProfile } = useAuth();
  const [isCancelling, setIsCancelling] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [title, setTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [hasReview, setHasReview] = useState(false);
  const [checkingReview, setCheckingReview] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [showReservationCode, setShowReservationCode] = useState(false);
  const [verificationCode, setVerificationCode] = useState<string | null>(null);
  const [loadingCode, setLoadingCode] = useState(false);
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);

  // Helper to get reservation ID (supports both formats)
  const getReservationId = () => reservation.reservation_id || reservation.id;

  // Fetch user ID for review checking
  useEffect(() => {
    async function fetchUserId() {
      if (!token || !user || user.role !== 'tourist') {
        setUserId(null);
        return;
      }

      try {
        const profile = await authService.getCurrentProfile(token);
        if (profile && typeof profile === 'object') {
          const profileData = profile as Record<string, unknown>;
          const id = profileData.id as number;
          setUserId(id);
        }
      } catch (err) {
        console.error('Error fetching user ID:', err);
        setUserId(null);
      }
    }

    fetchUserId();
  }, [token, user]);

  const reservationDate = new Date(`${reservation.reservation_date}T${reservation.reservation_time}`);
  const isPastReservation = reservationDate < new Date(); // Check if reservation is in the past
  const isCancelledReservation = reservation.status === 'cancelled'; // Check if reservation is cancelled

  const handleCancelClick = () => {
    if (!onCancel || isCancelling) return;
    setShowCancelDialog(true);
  };

  const handleConfirmCancel = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!onCancel || isCancelling) {
      console.warn('Cannot cancel: onCancel missing or already cancelling', { onCancel: !!onCancel, isCancelling });
      return;
    }
    
    console.log('Starting cancellation...', { reservationId: reservation.id || reservation.reservation_id });
    setIsCancelling(true);
    try {
      await onCancel(reservation);
      console.log('Cancellation successful');
      setShowCancelDialog(false);
      setIsCancelling(false);
    } catch (error) {
      console.error('Cancellation error:', error);
      // Error handling is done in parent component
      // Keep dialog open so user can see the error and try again
      setIsCancelling(false);
    }
  };

  const handleReviewSubmit = async (reviewData: {
    rating: number;
    title: string;
    description: string;
    images: File[];
    reservation_id?: number;
  }) => {
    if (!token || !user) {
      toast({
        title: 'Error',
        description: 'Debes iniciar sesión para dejar una reseña',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmittingReview(true);

    try {
      const isTour = !!reservation.tour_id;
      const entityId = isTour ? reservation.tour_id : reservation.restaurant_id;

      if (!entityId) {
        throw new Error('No se pudo identificar el establecimiento');
      }

      // Use reservation_id from reviewData if provided (from ReviewInput), otherwise get from reservation
      const reservationId = reviewData.reservation_id || getReservationId();
      console.log('[handleReviewSubmit] Starting review submission:', {
        reservationId,
        entityId,
        isTour,
        hasReservationIdInData: !!reviewData.reservation_id,
        rating: reviewData.rating,
        title: reviewData.title
      });

      if (!reservationId) {
        throw new Error('No se pudo identificar la reserva');
      }
      
      const reviewCreateData: ReviewCreate = {
        rating: reviewData.rating,
        title: reviewData.title,
        description: reviewData.description,
        ...(isTour ? { tour_id: entityId } : { restaurant_id: entityId }),
        reservation_id: reservationId, // Link to reservation
      };

      console.log('Review data being sent:', {
        ...reviewCreateData,
        reservation_id: reservationId,
      });

      const createdReview = await reviewService.createReview(
        entityId,
        reviewCreateData,
        isTour,
        token,
        `${user.first_name} ${user.last_name}`.trim() || user.name,
        user.email
      );

      console.log('[handleReviewSubmit] Review created successfully:', {
        reviewId: createdReview.id,
        reservationId: reservationId,
        is_verified: createdReview.is_verified,
      });

      // Actualizar perfil para reflejar puntos de gamificación ganados
      await refreshUserProfile();

      toast({
        title: '¡Reseña enviada!',
        description: 'Tu reseña se ha publicado correctamente',
      });

      // Update state to reflect that review has been submitted
      setHasReview(true);
      setShowReviewDialog(false);
      console.log('[handleReviewSubmit] UI state updated: hasReview=true, dialog closed');
    } catch (error) {
      console.error('[handleReviewSubmit] Error submitting review:', error);
      const errorMessage = error instanceof Error ? error.message : 'No se pudo enviar la reseña';
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleVerify = async (code: string) => {
    if (!token) {
      throw new Error('No hay token de autenticación disponible');
    }

    const reservationId = getReservationId();
    if (!reservationId) {
      throw new Error('ID de reserva no disponible');
    }

    const isTour = !!reservation.tour_id;
    const establishmentId = isTour ? reservation.tour_id : reservation.restaurant_id;

    if (!establishmentId) {
      throw new Error('No se pudo identificar el establecimiento');
    }

    setIsVerifying(true);
    try {
      if (isTour) {
        await reservationService.verifyTourReservation(
          establishmentId,
          reservationId,
          code,
          token
        );
      } else {
        await reservationService.verifyRestaurantReservation(
          establishmentId,
          reservationId,
          code,
          token
        );
      }

      toast({
        title: 'Reserva verificada',
        description: 'La asistencia del cliente ha sido verificada exitosamente',
      });

      // Call parent callback if provided
      if (onVerifySuccess) {
        onVerifySuccess();
      }
    } catch (error) {
      throw error;
    } finally {
      setIsVerifying(false);
    }
  };
  
  useEffect(() => {
    async function fetchEntityTitle() {
      if (!isTourist) {
        setLoading(false);
        return;
      }

      if (!token) {
        setError('Token no disponible');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        if (reservation.restaurant_id) {
          const restaurant = await establishmentService.getRestaurant(
            reservation.restaurant_id,
            token
          );
          setTitle(restaurant.title);
        } else if (reservation.tour_id) {
          const tour = await tourService.getTourById(reservation.tour_id);
          setTitle(tour.title);
        } else {
          setError('Tipo de reserva desconocido');
        }
      } catch (err) {
        console.error('Error fetching entity title:', err);
        setError('Error al cargar información');
      } finally {
        setLoading(false);
      }
    }

    fetchEntityTitle();
  }, [reservation.restaurant_id, reservation.tour_id, isTourist, token]);

  // Check if review already exists for this reservation
  useEffect(() => {
    async function checkReview() {
      const reservationId = getReservationId();

      // Only check for tourists with a valid reservation ID
      if (!isTourist || !reservationId || !token || !user || user.role !== 'tourist') {
        setCheckingReview(false);
        setHasReview(false);
        return;
      }

      // Only check for past, verified reservations that are not cancelled
      if (!isPastReservation || isCancelledReservation || !reservation.verificated) {
        setCheckingReview(false);
        setHasReview(false);
        return;
      }

      setCheckingReview(true);
      try {
        const isTour = !!reservation.tour_id;
        const activityId = isTour ? reservation.tour_id : reservation.restaurant_id;
        
        if (!activityId) {
          console.warn('No activity ID found for reservation');
          setHasReview(false);
          setCheckingReview(false);
          return;
        }
        
        console.log(`Checking review for reservation ${reservationId}, activityId=${activityId}, isTour=${isTour}, userId=${userId}`);
        const reviewExists = await reviewService.checkReservationReview(
          reservationId,
          isTour,
          token,
          activityId,
          userId || undefined
        );
        console.log(`Review check result for reservation ${reservationId}: ${reviewExists}`);
        setHasReview(reviewExists);
      } catch (err) {
        console.error('Error checking review:', err);
        // On error, assume no review (allow user to try)
        // Don't show error to user, just default to allowing review attempt
        setHasReview(false);
      } finally {
        setCheckingReview(false);
      }
    }

    checkReview();
  }, [reservation.reservation_id, reservation.id, reservation.tour_id, reservation.restaurant_id, isTourist, token, user, isPastReservation, isCancelledReservation, userId]);

  // Fetch verification code for tourist view when code section is expanded
  useEffect(() => {
    async function fetchVerificationCode() {
      const reservationId = getReservationId();
      
      if (!isTourist || !showReservationCode || !reservationId || !token || verificationCode !== null || loadingCode) {
        return;
      }

      setLoadingCode(true);
      try {
        const isTour = !!reservation.tour_id;
        let response;
        
        if (isTour) {
          response = await reservationService.getTourReservationCode(reservationId, token);
        } else {
          response = await reservationService.getRestaurantReservationCode(reservationId, token);
        }
        
        setVerificationCode(response.verification_code);
      } catch (err) {
        console.error('Error fetching verification code:', err);
        setVerificationCode('ERROR');
      } finally {
        setLoadingCode(false);
      }
    }

    fetchVerificationCode();
  }, [showReservationCode, isTourist, reservation.tour_id, token, verificationCode, loadingCode, getReservationId]);
  
  // Determine the detail page URL
  const detailUrl = reservation.restaurant_id || reservation.type === 'restaurant'
    ? `/restaurant/${reservation.restaurant_id}`
    : reservation.tour_id
    ? `/tour/${reservation.tour_id}`
    : null;
  
  // Determine if it's a restaurant or tour (for tourist view styling)
  const isRestaurant = reservation.restaurant_id || reservation.type === 'restaurant';
  const isTour = reservation.tour_id || reservation.type === 'tour';
  
  return (
    <Card>
      {isTourist ? (
        <>
          {detailUrl ? (
            <Link href={detailUrl} className="block">
              <CardHeader className="flex flex-row items-start gap-2 px-6 cursor-pointer">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {isRestaurant ? (
                      <Utensils className="h-5 w-5 text-primary shrink-0" />
                    ) : (
                      <Compass className="h-5 w-5 text-primary shrink-0" />
                    )}
                    <div className="text-lg font-semibold leading-none min-w-0 flex-1">
                      {loading ? (
                        <LoadingSpinner size="sm" />
                      ) : error ? (
                        <div className="text-destructive text-sm truncate">{error}</div>
                      ) : (
                        <div className="truncate" title={title}>{title}</div>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 shrink-0"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowReservationCode(!showReservationCode);
                      }}
                      title="Ver código de reserva"
                    >
                      <Code className="h-4 w-4" />
                    </Button>
                    {isCancelledReservation && (
                      <Badge variant="destructive" className="ml-2 shrink-0">
                        Cancelada
                      </Badge>
                    )}
                  </div>
                  {showReservationCode && (
                    <div className="mt-2 p-2 bg-muted rounded-md border">
                      <div className="flex items-center gap-2 text-sm">
                        <Code className="h-4 w-4 text-muted-foreground" />
                        {loadingCode ? (
                          <LoadingSpinner size="sm" />
                        ) : verificationCode ? (
                          <span className="font-mono font-semibold text-lg tracking-wider">
                            {verificationCode}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Cargando código...</span>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {isRestaurant ? 'Restaurante' : 'Tour'} • ID: {getReservationId()}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-2 cursor-pointer">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleDateString('es-ES', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>
                    {reservation.attendees}{' '}
                    {reservation.attendees === 1
                      ? 'asistente'
                      : 'asistentes'}
                  </span>
                </div>
              </CardContent>
            </Link>
          ) : (
            <>
              <CardHeader className="flex flex-row items-start gap-2 px-6">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {isRestaurant ? (
                      <Utensils className="h-5 w-5 text-primary shrink-0" />
                    ) : (
                      <Compass className="h-5 w-5 text-primary shrink-0" />
                    )}
                    <div className="text-lg font-semibold leading-none min-w-0 flex-1">
                      {loading ? (
                        <LoadingSpinner size="sm" />
                      ) : error ? (
                        <div className="text-destructive text-sm truncate">{error}</div>
                      ) : (
                        <div className="truncate" title={title}>{title}</div>
                      )}
                    </div>
                    {isCancelledReservation && (
                      <Badge variant="destructive" className="ml-2 shrink-0">
                        Cancelada
                      </Badge>
                    )}
                  </div>
                  {showReservationCode && (
                    <div className="mt-2 p-2 bg-muted rounded-md border">
                      <div className="flex items-center gap-2 text-sm">
                        <Code className="h-4 w-4 text-muted-foreground" />
                        {loadingCode ? (
                          <LoadingSpinner size="sm" />
                        ) : verificationCode ? (
                          <span className="font-mono font-semibold text-lg tracking-wider">
                            {verificationCode}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Cargando código...</span>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {isRestaurant ? 'Restaurante' : 'Tour'} • ID: {getReservationId()}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleDateString('es-ES', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>
                    {reservation.attendees}{' '}
                    {reservation.attendees === 1
                      ? 'asistente'
                      : 'asistentes'}
                  </span>
                </div>
              </CardContent>
            </>
          )}
        </>
      ) : (
        <>
          {detailUrl ? (
            <Link href={detailUrl} className="block">
              <CardHeader className="cursor-pointer">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 flex-1">
                    <CardTitle className="text-lg">
                      {reservation.first_name && reservation.last_name
                        ? `${reservation.first_name} ${reservation.last_name}`
                        : `Reserva de usuario con id: #${reservation.user_id || reservation.tourist_id}`}
                    </CardTitle>
                    {isCancelledReservation && (
                      <Badge variant="destructive" className="mt-1">
                        Cancelada
                      </Badge>
                    )}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  ID: {getReservationId()}
                </p>
              </CardHeader>

              <CardContent className="space-y-2 cursor-pointer">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleDateString('es-ES', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>
                    {reservation.attendees}{' '}
                    {reservation.attendees === 1
                      ? 'asistente'
                      : 'asistentes'}
                  </span>
                </div>
              </CardContent>
            </Link>
          ) : (
            <>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 flex-1">
                    <CardTitle className="text-lg">
                      {reservation.first_name && reservation.last_name
                        ? `${reservation.first_name} ${reservation.last_name}`
                        : `Reserva de usuario con id: #${reservation.user_id || reservation.tourist_id}`}
                    </CardTitle>
                    {isCancelledReservation && (
                      <Badge variant="destructive" className="mt-1">
                        Cancelada
                      </Badge>
                    )}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  ID: {getReservationId()}
                </p>
              </CardHeader>

              <CardContent className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleDateString('es-ES', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>
                    {reservationDate.toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>
                    {reservation.attendees}{' '}
                    {reservation.attendees === 1
                      ? 'asistente'
                      : 'asistentes'}
                  </span>
                </div>
              </CardContent>
            </>
          )}
        </>
      )}

      {/* Action buttons - outside the clickable link area */}
      <CardContent className="space-y-2">
        {/* Verify Button - only show for owners with past, confirmed reservations */}
        {!isTourist && !isCancelledReservation && isPastReservation && !reservation.verificated && (
          <div className="pt-2 border-t">
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-2 text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
              onClick={() => setShowVerifyDialog(true)}
              disabled={isVerifying}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isVerifying ? 'Verificando...' : 'Verificar Asistencia'}
            </Button>
          </div>
        )}

        {/* Verified Badge - show if already verified (for both owners and tourists) */}
        {reservation.verificated && (
          <div className="pt-2 border-t">
            <div className="flex items-center justify-center gap-2 text-sm text-green-600 dark:text-green-400 py-2">
              <CheckCircle2 className="h-4 w-4" />
              <span className="font-medium">Asistencia Verificada</span>
            </div>
          </div>
        )}

        {/* Cancel Button - only show if onCancel is provided and reservation is not cancelled */}
        {/* Owners can cancel past reservations, but tourists cannot */}
        {/* Cannot cancel if a review already exists for this reservation */}
        {onCancel && !isCancelledReservation && (
          <div className={!isTourist && (reservation.verificated || (isPastReservation && !reservation.verificated)) ? 'pt-2' : 'pt-2 border-t'}>
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-2 text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleCancelClick}
              disabled={isCancelling || (isTourist && isPastReservation) || (reservation.review_id !== null && reservation.review_id !== undefined)}
              title={
                reservation.review_id !== null && reservation.review_id !== undefined
                  ? 'No se puede cancelar una reserva que ya tiene una reseña'
                  : isTourist && isPastReservation
                  ? 'No se pueden cancelar reservas pasadas'
                  : ''
              }
            >
              <Trash2 className="h-4 w-4" />
              {isCancelling ? 'Cancelando...' : 'Cancelar reserva'}
            </Button>
          </div>
        )}

        {/* Leave Review Button - only show for tourists with past reservations */}
        {isTourist && user?.role === 'tourist' && token && getReservationId() && isPastReservation && !isCancelledReservation && (
          <div className={onCancel ? 'pt-2' : 'pt-2 border-t'}>
            {checkingReview ? (
              <Button
                size="sm"
                variant="outline"
                className="w-full gap-2"
                disabled
              >
                <LoadingSpinner size="sm" />
                Verificando...
              </Button>
            ) : (reservation.review_id !== null && reservation.review_id !== undefined) || hasReview ? (
              // First priority: Check if review already exists
              <Button
                size="sm"
                variant="outline"
                className="w-full gap-2 cursor-not-allowed opacity-60"
                disabled
                title="Ya existe una reseña para esta reserva"
              >
                <MessageSquare className="h-4 w-4" />
                Reseña ya creada
              </Button>
            ) : !reservation.verificated ? (
              // Second priority: Check if reservation is verified
              <Button
                size="sm"
                variant="outline"
                className="w-full gap-2 cursor-not-allowed opacity-60"
                disabled
                title="El establecimiento debe verificar tu asistencia antes de que puedas dejar una reseña"
              >
                <MessageSquare className="h-4 w-4" />
                Pendiente de verificación
              </Button>
            ) : (
              // Third: Verified and no review - allow review creation
              <Button
                size="sm"
                variant="outline"
                className="w-full gap-2 text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                onClick={() => setShowReviewDialog(true)}
              >
                <MessageSquare className="h-4 w-4" />
                Dejar reseña
              </Button>
            )}
          </div>
        )}
      </CardContent>

      {/* Cancellation Confirmation Dialog */}
      <Dialog 
        open={showCancelDialog} 
        onOpenChange={(open) => {
          if (!isCancelling) {
            setShowCancelDialog(open);
          }
        }}
      >
        <DialogContent 
          onPointerDownOutside={(e) => {
            if (isCancelling) {
              e.preventDefault();
            }
          }}
          onInteractOutside={(e) => {
            if (isCancelling) {
              e.preventDefault();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Confirmar cancelación</DialogTitle>
            <DialogDescription>
              ¿Estás seguro que deseas cancelar esta reserva? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>
                {reservationDate.toLocaleDateString('es-ES', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>
                {reservationDate.toLocaleTimeString('es-ES', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span>
                {reservation.attendees}{' '}
                {reservation.attendees === 1 ? 'asistente' : 'asistentes'}
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCancelDialog(false)}
              disabled={isCancelling}
            >
              Mantener reserva
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isCancelling}
              type="button"
              className="cursor-pointer"
            >
              {isCancelling ? (
                <span className="flex items-center gap-2">
                  <LoadingSpinner size="sm" />
                  Cancelando...
                </span>
              ) : (
                'Confirmar cancelación'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="sr-only">
              Dejar reseña
            </DialogTitle>
            <DialogDescription>
              Comparte tu experiencia sobre {title || 'esta actividad'}
            </DialogDescription>
          </DialogHeader>
          
          {reservation.restaurant_id || reservation.tour_id ? (
            <ReviewInput
              entityId={reservation.tour_id || reservation.restaurant_id || 0}
              isTour={!!reservation.tour_id}
              skipReservationSelector={true}
              initialReservationId={getReservationId()}
              onReviewSubmit={handleReviewSubmit}
            />
          ) : (
            <p className="text-muted-foreground">
              No se pudo cargar el formulario de reseña.
            </p>
          )}
        </DialogContent>
      </Dialog>

      {/* Verify Reservation Dialog */}
      {!isTourist && (
        <VerifyReservationModal
          open={showVerifyDialog}
          onOpenChange={setShowVerifyDialog}
          reservationId={getReservationId() || 0}
          establishmentId={(reservation.tour_id || reservation.restaurant_id) || 0}
          reservationType={reservation.tour_id ? 'tour' : 'restaurant'}
          onVerify={handleVerify}
          onVerifySuccess={() => {
            if (onVerifySuccess) {
              onVerifySuccess();
            }
          }}
        />
      )}
    </Card>
  );
}
