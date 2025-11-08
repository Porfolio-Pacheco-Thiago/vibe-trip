'use client';

import { useAuth } from '@/contexts/auth-context';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Calendar,
  DollarSign,
  Star,
  Settings,
  LogOut,
  Plus,
  ArrowLeft,
} from 'lucide-react';
import { PageLoading } from '@/components/shared/loading-wrappers';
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
import { activityService, type AppActivity } from '@/services/activityService';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CircleAlert } from 'lucide-react';

export default function EstablishmentDashboard() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, isLoggedIn, loading, logout, token } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);

  // Check if user is a company (establishment role)
  const isCompanyUser = user?.role === 'establishment';

  // Verificar autenticación
  useEffect(() => {
    setMounted(true);
    if (!loading && !isLoggedIn) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, loading, router]);

  // Fetch activities when component mounts
  useEffect(() => {
    const fetchActivities = async () => {
      if (!isLoggedIn || !establishmentId) {
        return;
      }

      try {
        setActivitiesLoading(true);
        setActivitiesError(null);
        
        // Use token from auth context
        if (!token) {
          throw new Error('No se encontró el token de autenticación');
        }
        
        const activitiesData = await activityService.fetchEstablishmentAppActivities(establishmentId, token);
        setActivities(activitiesData);
      } catch (error) {
        console.error('Error fetching activities:', error);
        setActivitiesError(error instanceof Error ? error.message : 'Error al cargar actividades');
      } finally {
        setActivitiesLoading(false);
      }
    };

    if (mounted && isLoggedIn && token && establishmentId) {
      fetchActivities();
    }
  }, [mounted, isLoggedIn, token, establishmentId]);

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

  if (!mounted || loading) {
    return <PageLoading />;
  }

  if (!isLoggedIn) {
    return null;
  }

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
    <main className="min-h-screen bg-background">
      {/* Header - Only show user menu for company users */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {!isCompanyUser && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.back()}
                  className="gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Volver
                </Button>
              )}
              <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                  Panel de Establecimiento
                </h1>
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  {isCompanyUser ? (
                    <>
                      Bienvenido,{' '}
                      <span className="font-semibold">
                        {user?.name || 'Establecimiento'}
                      </span>
                    </>
                  ) : (
                    <>Vista del establecimiento</>
                  )}
                </p>
              </div>
            </div>
            {isCompanyUser && (
              <div className="flex items-center gap-3">
                <Link href={`/establishment/${establishmentId}/profile`}>
                  <Button variant="outline" size="icon">
                    <Settings className="w-5 h-5" />
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={handleLogout}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Cerrar sesión
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Alerta de error al cargar actividades */}
        {activitiesError && (
          <div className="mb-6">
            <Alert variant="destructive" appearance="light" close={true} onClose={() => setActivitiesError(null)}>
              <AlertIcon>
                <CircleAlert />
              </AlertIcon>
              <AlertTitle>{activitiesError}</AlertTitle>
            </Alert>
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
                    <CardTitle>Actividades</CardTitle>
                    <CardDescription>Actividades del establecimiento</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {activitiesLoading ? (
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
                ) : activities.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="mb-4">
                      <div className="mx-auto w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                        <Plus className="w-6 h-6 text-gray-400" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Aún no hay actividades
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        {isCompanyUser 
                          ? 'Crea tu primera actividad para comenzar a recibir reservas'
                          : 'Este establecimiento aún no tiene actividades publicadas'}
                      </p>
                    </div>
                    {isCompanyUser && (
                      <Link href="/activity/create">
                        <Button className="gap-2">
                          <Plus className="w-4 h-4" />
                          Crear mi primera actividad
                        </Button>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activities.slice(0, 3).map((activity) => (
                      <Link
                        key={activity.id}
                        href={`/activity/${activity.id}`}
                        className="block"
                      >
                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer">
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {activity.name}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {activity.reviews} reseñas • ${activity.price.toLocaleString()} USD
                            </p>
                          </div>
                          <div className="flex items-center gap-1 text-yellow-500">
                            <Star className="w-4 h-4 fill-current" />
                            <span className="font-semibold">{activity.rating}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                <Link href={`/establishment/${establishmentId}/activities`} className="block mt-4">
                  <Button variant="outline" className="w-full">
                    Ver todas las actividades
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
                <Link href={`/establishment/${establishmentId}/reservations`} className="block mt-4">
                  <Button variant="outline" className="w-full">
                    Ver todas las reservaciones
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}
