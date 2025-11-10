'use client';

import { useAuth } from '@/contexts/auth-context';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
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
import { establishmentService, type TourOut } from '@/services/establishmentService';

export default function ToursAgencyDashboard() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, isLoggedIn } = useAuth();
  const [tours, setTours] = useState<TourOut[]>([]);
  const [toursLoading, setToursLoading] = useState(true);
  const [toursError, setToursError] = useState<string | null>(null);

  // Check if user is a company
  const isCompanyUser = user?.role === 'company';

  // Fetch tours when component mounts (for tours agencies)
  useEffect(() => {
    const fetchTours = async () => {
      if (!isLoggedIn || !establishmentId) {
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

    if (isLoggedIn && establishmentId) {
      fetchTours();
    }
  }, [isLoggedIn, establishmentId]);

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

  // Mock data - reemplazar con llamada a API
  const dashboardStats = {
    totalRevenue: 12500.0,
    totalBookings: 145,
    averageRating: 4.7,
    activeActivities: 8,
    pendingReservations: 12,
    upcomingBookings: 24,
  };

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
                  {dashboardStats.totalBookings}
                </div>
                {renderMockBadge()}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-2">
                {dashboardStats.pendingReservations} pendientes {renderMockBadge()}
              </p>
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
                  {dashboardStats.averageRating}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">
                  / 5.0
                </div>
                {renderMockBadge()}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-2">
                Excelente desempeño {renderMockBadge()}
              </p>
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
                    <Link href={`/tours-agency/${establishmentId}/activities`}>
                      <Button className="gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600">
                        <Plus className="w-4 h-4" />
                        Crear Nuevo Tour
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
                    {isCompanyUser && (
                      <Link href={`/tours-agency/${establishmentId}/activities`}>
                        <Button className="gap-2">
                          <Plus className="w-4 h-4" />
                          Crear mi primer tour
                        </Button>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {tours.slice(0, 3).map((tour) => (
                      <div
                        key={tour.id}
                        className="block"
                      >
                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {tour.title}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {tour.duration || 'Duración no especificada'} • ${tour.price?.toLocaleString() || 'Precio no disponible'}
                            </p>
                          </div>
                          {tour.review_score && (
                            <div className="flex items-center gap-1 text-yellow-500">
                              <Star className="w-4 h-4 fill-current" />
                              <span className="font-semibold">{tour.review_score.toFixed(1)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <Link href={`/tours-agency/${establishmentId}/activities`} className="block mt-4">
                  <Button variant="outline" className="w-full">
                    Ver todos los tours
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Upcoming Reservations - Only for company users */}
        {isCompanyUser && (
          <div className="mt-8">
            <Card>
              <CardHeader>
                <CardTitle>Próximas Reservaciones</CardTitle>
                <CardDescription className="flex items-center gap-2 mt-1">
                  {dashboardStats.upcomingBookings} reservaciones próximas
                  {renderMockBadge()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    {
                      date: '28/10/2025',
                      activity: 'City Tour Guiado',
                      guests: 4,
                      status: 'Confirmada',
                    },
                    {
                      date: '29/10/2025',
                      activity: 'Degustación de Vinos',
                      guests: 2,
                      status: 'Pendiente',
                    },
                    {
                      date: '30/10/2025',
                      activity: 'Tour Gastronómico',
                      guests: 6,
                      status: 'Confirmada',
                    },
                  ].map((booking, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {booking.activity}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {booking.date} • {booking.guests} personas
                        </p>
                      </div>
                      <div
                        className={`px-3 py-1 rounded-full text-sm font-medium ${
                          booking.status === 'Confirmada'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                            : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
                        }`}
                      >
                        {booking.status}
                      </div>
                    </div>
                  ))}
                </div>
              <Link href={`/tours-agency/${establishmentId}/reservations`} className="block mt-4">
                <Button variant="outline" className="w-full">
                  Ver todas las reservaciones
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
