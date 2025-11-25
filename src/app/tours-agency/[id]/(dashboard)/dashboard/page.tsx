'use client';

import { useAuth } from '@/contexts/auth-context';
import { useParams } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  Calendar,
  Star,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { establishmentService, type TourOut } from '@/services/establishmentService';
import { reservationService } from '@/services/reservationService';
import { reviewService } from '@/services/reviewService';

export default function ToursAgencyDashboard() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, isLoggedIn, token } = useAuth();
  const [tours, setTours] = useState<TourOut[]>([]);
  const [toursLoading, setToursLoading] = useState(true);
  const [toursError, setToursError] = useState<string | null>(null);
  const [ownershipVerified, setOwnershipVerified] = useState(false);
  const [allReservations, setAllReservations] = useState<any[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Check if user is a company
  const isCompanyUser = user?.role === 'company';

  // Verify ownership
  useEffect(() => {
    const verifyOwnership = async () => {
      if (!isLoggedIn || !token || !establishmentId) {
        return;
      }

      try {
        // Get current user (owner)
        const currentUser = await establishmentService.getCurrentUser(token);
        if (!currentUser?.id) {
          setToursError('No se pudo identificar el usuario.');
          setOwnershipVerified(false);
          return;
        }

        // Get all tours agencies owned by this user
        const ownedAgencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
        
        // Verify that the agency belongs to this owner
        const ownsAgency = ownedAgencies.some(agency => agency.id === establishmentId);
        
        if (!ownsAgency) {
          setToursError('No tienes permiso para acceder a esta agencia. Solo el propietario puede ver su dashboard.');
          setOwnershipVerified(false);
        } else {
          setOwnershipVerified(true);
        }
      } catch (err) {
        console.error('Error verifying ownership:', err);
        setToursError('Error al verificar permisos.');
        setOwnershipVerified(false);
      }
    };

    verifyOwnership();
  }, [isLoggedIn, token, establishmentId]);

  // Fetch tours when component mounts (for tours agencies)
  useEffect(() => {
    const fetchTours = async () => {
      if (!isLoggedIn || !establishmentId || !ownershipVerified) {
        return;
      }

      try {
        setToursLoading(true);
        setToursError(null);
        
        // Fetch tours for this tours agency
        const toursData = await establishmentService.getAgencyTours(establishmentId);
        setTours(toursData);
      } catch (error) {
        console.error('Error fetching tours:', error);
        setToursError(error instanceof Error ? error.message : 'Error al cargar tours');
      } finally {
        setToursLoading(false);
      }
    };

    if (isLoggedIn && establishmentId && ownershipVerified) {
      fetchTours();
    }
  }, [isLoggedIn, establishmentId, ownershipVerified]);

  // Fetch all reservations for all tours
  useEffect(() => {
    const fetchAllReservations = async () => {
      if (!token || !tours.length || !ownershipVerified) {
        return;
      }

      try {
        setReservationsLoading(true);
        const reservationsPromises = tours.map(tour =>
          reservationService.getTourReservations(tour.id, token).catch(() => [])
        );
        const allReservationsData = await Promise.all(reservationsPromises);
        setAllReservations(allReservationsData.flat());
      } catch (error) {
        console.error('Error fetching reservations:', error);
      } finally {
        setReservationsLoading(false);
      }
    };

    if (token && tours.length && ownershipVerified) {
      fetchAllReservations();
    }
  }, [token, tours, ownershipVerified]);

  // Fetch average rating from all tours
  useEffect(() => {
    const fetchAverageRating = async () => {
      if (!token || !tours.length || !ownershipVerified) {
        return;
      }

      try {
        setReviewsLoading(true);
        const ratingsPromises = tours.map(tour =>
          reviewService.getTourReviews(tour.id, undefined, token)
            .then(response => response.summary?.average_rating || 0)
            .catch(() => 0)
        );
        const ratings = await Promise.all(ratingsPromises);
        const validRatings = ratings.filter(r => r > 0);
        const avg = validRatings.length > 0
          ? validRatings.reduce((sum, r) => sum + r, 0) / validRatings.length
          : 0;
        setAverageRating(avg);
      } catch (error) {
        console.error('Error fetching reviews:', error);
        setAverageRating(0);
      } finally {
        setReviewsLoading(false);
      }
    };

    if (token && tours.length && ownershipVerified) {
      fetchAverageRating();
    }
  }, [token, tours, ownershipVerified]);

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

  // Calculate real stats from API data
  const dashboardStats = useMemo(() => {
    const now = new Date();
    
    // Total bookings (all reservations)
    const totalBookings = allReservations.length;
    
    // Pending reservations (confirmed and future)
    const pendingReservations = allReservations.filter((res) => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return res.status === 'confirmed' && resDate >= now;
    }).length;

    return {
      totalRevenue: 12500.0, // Mock data - no revenue/payment API endpoint available yet
      totalBookings,
      averageRating,
      pendingReservations,
    };
  }, [allReservations, averageRating]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Alerta de error al cargar tours */}
      {toursError && (
        <div className="mb-6">
          <div className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-800 dark:text-red-200">
            {toursError}
          </div>
        </div>
      )}

      {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Revenue Card */}
          <Card className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Ingresos Totales
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-lg">
                  <DollarSign className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className="text-3xl font-bold text-gray-900 dark:text-white">
                  ${dashboardStats.totalRevenue.toLocaleString('es-AR')} USD
                </div>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Este mes
              </p>
            </CardContent>
          </Card>

          {/* Bookings Card */}
          <Card className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Reservaciones
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className="text-3xl font-bold text-gray-900 dark:text-white">
                  {reservationsLoading ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    dashboardStats.totalBookings
                  )}
                </div>
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-2">
                {reservationsLoading ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  `${dashboardStats.pendingReservations} pendientes`
                )}
              </div>
            </CardContent>
          </Card>

          {/* Rating Card */}
          <Card className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Calificación Promedio
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg">
                  <Star className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2">
                <div className="text-3xl font-bold text-gray-900 dark:text-white">
                  {reviewsLoading ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    dashboardStats.averageRating.toFixed(1)
                  )}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">
                  / 5.0
                </div>
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-2">
                {reviewsLoading ? (
                  <span className="text-muted-foreground">Cargando...</span>
                ) : dashboardStats.averageRating >= 4.5 ? (
                  'Excelente desempeño'
                ) : dashboardStats.averageRating >= 4.0 ? (
                  'Buen desempeño'
                ) : dashboardStats.averageRating >= 3.0 ? (
                  'Desempeño regular'
                ) : dashboardStats.averageRating > 0 ? (
                  'Necesita mejorar'
                ) : (
                  'Sin calificaciones aún'
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Actions and Info Grid */}
        <div className="grid grid-cols-1 gap-8">
          {/* Recent Activity */}
          <div>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Tours</CardTitle>
                    <CardDescription>Tours de la agencia</CardDescription>
                  </div>
                  {isCompanyUser && (
                    <Link href={`/tour/create?agencyId=${establishmentId}`}>
                      <Button className="gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600">
                        <Plus className="w-4 h-4" />
                        Crear Tour
                      </Button>
                    </Link>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {toursLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                      >
                        <div className="flex-1">
                          <Skeleton className="h-4 w-3/4 mb-2 bg-gray-200 dark:bg-gray-600" />
                          <Skeleton className="h-3 w-1/2 bg-gray-200 dark:bg-gray-600" />
                        </div>
                        <Skeleton className="h-4 w-8 bg-gray-200 dark:bg-gray-600" />
                      </div>
                    ))}
                  </div>
                ) : tours.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="mb-4">
                      <div className="mx-auto w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                        <Plus className="w-6 h-6 text-gray-400" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Aún no hay tours
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        {isCompanyUser 
                          ? 'Crea tu primer tour para comenzar a recibir reservas'
                          : 'Esta agencia aún no tiene tours publicados'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {tours.slice(0, 3).map((tour) => (
                      <Link
                        key={tour.id}
                        href={`/tours-agency/${establishmentId}/tours`}
                        className="block"
                      >
                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer">
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {tour.title}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {(tour as any).duration || 'Duración no especificada'} • ${tour.price?.toLocaleString() || 'Precio no disponible'}
                            </p>
                          </div>
                          {(tour as any).review_score && (
                            <div className="flex items-center gap-1 text-yellow-500">
                              <Star className="w-4 h-4 fill-current" />
                              <span className="font-semibold">{(tour as any).review_score.toFixed(1)}</span>
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                <Link href={`/tours-agency/${establishmentId}/tours`} className="block mt-4">
                  <Button variant="outline" className="w-full">
                    Ver todos los tours
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
  );
}
