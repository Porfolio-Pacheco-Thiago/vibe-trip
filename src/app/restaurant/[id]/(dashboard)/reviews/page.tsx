'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from '@/components/ui/pagination';
import { CircleAlert, Star, ThumbsUp, CheckCircle2, XCircle, MessageSquare } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { reviewService } from '@/services/reviewService';
import { establishmentService } from '@/services/establishmentService';
import { type Review } from '@/types/review';
import { getErrorMessage } from '@/lib/error-handler';
import { ActivityListLoading, EmptyState } from '@/components/activities/shared/activity-loading-states';

type VerificationFilter = 'all' | 'verified' | 'unverified';

const MAX_DESCRIPTION_LENGTH = 200;

function ReviewDescription({ description }: { description: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldTruncate = description.length > MAX_DESCRIPTION_LENGTH;

  if (!shouldTruncate) {
    return <p className="text-foreground mb-4 whitespace-pre-wrap">{description}</p>;
  }

  const displayText = isExpanded 
    ? description 
    : description.slice(0, MAX_DESCRIPTION_LENGTH) + '...';

  return (
    <div className="mb-4">
      <p className="text-foreground whitespace-pre-wrap inline">{displayText}</p>
      {' '}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="text-primary hover:underline font-medium inline-block"
      >
        {isExpanded ? 'Leer menos' : 'Leer más'}
      </button>
    </div>
  );
}

export default function RestaurantReviewsPage() {
  const params = useParams();
  const restaurantId = Number(params.id);
  const { user, isLoggedIn, token } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [filteredReviews, setFilteredReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('all');
  const [ownershipVerified, setOwnershipVerified] = useState(false);
  const reviewsPerPage = 10;

  useEffect(() => {
    const verifyOwnership = async () => {
      if (!isLoggedIn || user?.role !== 'company' || !token || !restaurantId) {
        return;
      }

      try {
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          return;
        }

        const ownedRestaurants = await establishmentService.getOwnerRestaurants(currentUser.id);
        const ownsRestaurant = ownedRestaurants.some(restaurant => restaurant.id === restaurantId);
        
        if (!ownsRestaurant) {
          setError('No tienes permiso para acceder a este restaurante. Solo el propietario puede ver las reseñas.');
          setOwnershipVerified(false);
        } else {
          setOwnershipVerified(true);
        }
      } catch (err) {
        console.error('Error verifying ownership:', err);
        setError('Error al verificar permisos.');
        setOwnershipVerified(false);
      }
    };

    verifyOwnership();
  }, [isLoggedIn, user?.role, token, restaurantId]);

  useEffect(() => {
    const fetchData = async () => {
      if (!restaurantId || !token || !ownershipVerified) {
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const [reviewsResponse, restaurantData] = await Promise.all([
          reviewService.getRestaurantReviews(restaurantId, { sort_by: 'newest' }, token),
          establishmentService.getRestaurant(restaurantId, token),
        ]);

        setReviews(reviewsResponse.reviews);
        setRestaurantName(restaurantData.title || 'Restaurante');
      } catch (err) {
        console.error('Error fetching reviews:', err);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [restaurantId, token, ownershipVerified]);

  useEffect(() => {
    let filtered = [...reviews];

    if (verificationFilter === 'verified') {
      filtered = filtered.filter((r) => r.is_verified);
    } else if (verificationFilter === 'unverified') {
      filtered = filtered.filter((r) => !r.is_verified);
    }

    setFilteredReviews(filtered);
    setCurrentPage(1);
  }, [reviews, verificationFilter]);

  const totalPages = Math.ceil(filteredReviews.length / reviewsPerPage);
  const startIndex = (currentPage - 1) * reviewsPerPage;
  const endIndex = startIndex + reviewsPerPage;
  const currentReviews = filteredReviews.slice(startIndex, endIndex);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-AR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex gap-0.5">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            className={`w-4 h-4 ${
              i < rating
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-gray-300'
            }`}
          />
        ))}
      </div>
    );
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pages: (number | 'ellipsis')[] = [];
    
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, 'ellipsis', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, 'ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages);
      }
    }

    return (
      <Pagination className="mt-8">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
            />
          </PaginationItem>
          
          {pages.map((page, idx) =>
            page === 'ellipsis' ? (
              <PaginationItem key={`ellipsis-${idx}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={page}>
                <PaginationLink
                  onClick={() => setCurrentPage(page)}
                  isActive={currentPage === page}
                  className="cursor-pointer"
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            )
          )}
          
          <PaginationItem>
            <PaginationNext
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    );
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        {error && (
          <div className="mb-6">
            <Alert variant="destructive" appearance="light" close={true} onClose={() => setError(null)}>
              <AlertIcon>
                <CircleAlert />
              </AlertIcon>
              <AlertContent>
                <AlertTitle>Error al cargar reseñas</AlertTitle>
                <p className="text-sm mt-1">{error}</p>
              </AlertContent>
            </Alert>
          </div>
        )}

        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Reseñas de {restaurantName}
          </h1>
          <p className="text-muted-foreground">
            {filteredReviews.length} {filteredReviews.length === 1 ? 'reseña' : 'reseñas'}
          </p>
        </div>

        <div className="mb-6">
          <Card>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-2">
                    Filtrar por verificación
                  </label>
                  <Select
                    value={verificationFilter}
                    onValueChange={(value: string) => setVerificationFilter(value as VerificationFilter)}
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas las reseñas</SelectItem>
                      <SelectItem value="verified">Solo verificadas</SelectItem>
                      <SelectItem value="unverified">Solo no verificadas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    <span>Verificadas: {reviews.filter((r) => r.is_verified).length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-gray-400" />
                    <span>No verificadas: {reviews.filter((r) => !r.is_verified).length}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {loading ? (
          <ActivityListLoading viewMode="list" count={5} />
        ) : currentReviews.length === 0 ? (
          <EmptyState
            title={verificationFilter === 'all' ? 'Aún no hay reseñas' : 'No hay reseñas con este filtro'}
            description={verificationFilter === 'all' ? 'Las reseñas aparecerán aquí cuando los turistas las publiquen' : 'Prueba seleccionando un filtro diferente'}
            icon={<MessageSquare className="w-6 h-6 text-gray-400" />}
          />
        ) : (
          <>
            <div className="space-y-4">
              {currentReviews.map((review) => (
                <Card key={review.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="font-semibold text-foreground">
                            Tourist ID: {review.user_id}
                          </span>
                          {review.is_verified && (
                            <Badge className="bg-green-100 text-green-800 border-green-200">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Verificada
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          {renderStars(review.rating)}
                          <span>{formatDate(review.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    <h3 className="font-semibold text-lg mb-2">{review.title}</h3>
                    <ReviewDescription description={review.description} />

                    <div className="flex items-center gap-4 pt-4 border-t border-border">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <ThumbsUp className="w-4 h-4" />
                        <span>{review.likes_count} {review.likes_count === 1 ? 'like' : 'likes'}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {renderPagination()}
          </>
        )}
      </div>
    </RouteGuard>
  );
}
