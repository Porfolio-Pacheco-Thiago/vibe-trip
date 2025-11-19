'use client';

import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  Calendar,
  Star,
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
import { useRestaurantReservations } from '@/hooks/use-reservations';
import { reviewService } from '@/services/reviewService';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function RestaurantDashboard() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, token } = useAuth();

  // Check if user is a company
  const isCompanyUser = user?.role === 'company';

  // Get real reservation data
  const { reservations, loading: reservationsLoading } = useRestaurantReservations(establishmentId);
  
  // State for reviews
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [averageRating, setAverageRating] = useState<number>(0);

  // Fetch reviews to calculate average rating
  useEffect(() => {
    async function fetchReviews() {
      if (!token || !establishmentId) {
        setReviewsLoading(false);
        return;
      }

      try {
        setReviewsLoading(true);
        const response = await reviewService.getRestaurantReviews(establishmentId, undefined, token);
        setAverageRating(response.summary.average_rating);
      } catch (error) {
        console.error('Error fetching reviews:', error);
        setAverageRating(0);
      } finally {
        setReviewsLoading(false);
      }
    }

    fetchReviews();
  }, [establishmentId, token]);

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

  // Calculate real stats from reservations
  const dashboardStats = useMemo(() => {
    const now = new Date();
    
    // Total bookings (all reservations)
    const totalBookings = reservations.length;
    
    // Pending reservations (confirmed and future)
    const pendingReservations = reservations.filter((res) => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return res.status === 'confirmed' && resDate >= now;
    }).length;

    return {
      totalRevenue: 12500.0, // Keep mock for now - revenue calculation would need payment data
      totalBookings,
      averageRating,
      activeActivities: 8, // Keep mock for now
      pendingReservations,
      upcomingBookings: 24, // Keep mock for now
    };
  }, [reservations, averageRating]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
              {renderMockBadge()}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Este mes {renderMockBadge()}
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
      </div>
  );
}
