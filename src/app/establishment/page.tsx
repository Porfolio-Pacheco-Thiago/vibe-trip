'use client';

import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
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
} from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { activityService, type AppActivity } from '@/services/activityService';
import { authService } from '@/services/authService';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CircleAlert } from 'lucide-react';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

export default function EstablishmentDashboard() {
  const { user, isLoggedIn, loading, logout, token } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);

  // Verificar autenticación
  useEffect(() => {
    setMounted(true);
    if (!loading && (!isLoggedIn || user?.role !== 'establishment')) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, user, loading, router]);

  // Fetch activities when component mounts and user is authenticated
  useEffect(() => {
    const fetchActivities = async () => {
      if (!isLoggedIn || user?.role !== 'establishment') {
        return;
      }

      try {
        setActivitiesLoading(true);
        setActivitiesError(null);
        
        // Use token from auth context
        if (!token) {
          throw new Error('No se encontró el token de autenticación');
        }
        
        // Get establishment ID from user profile
        const profile = await authService.getCurrentProfile(token);
        const establishmentId = (profile as any)?.id;
        
        if (!establishmentId) {
          throw new Error('No se pudo obtener el ID del establecimiento');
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

    if (mounted && isLoggedIn && user?.role === 'establishment' && token) {
      fetchActivities();
    }
  }, [mounted, isLoggedIn, user?.role, token]);

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" color="#30CFCF" />
      </div>
    );
  }

  if (!isLoggedIn || user?.role !== 'establishment') {
    return null;
  }

  // Mock data - reemplazar con llamada a API
  const dashboardStats = {
    totalRevenue: 12500.0, // 🏷️ MAQUETADO
    totalBookings: 145, // 🏷️ MAQUETADO
    averageRating: 4.7, // 🏷️ MAQUETADO
    activeActivities: 8, // 🏷️ MAQUETADO
    pendingReservations: 12, // 🏷️ MAQUETADO
    upcomingBookings: 24, // 🏷️ MAQUETADO
  };

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                Panel de Establecimiento
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Bienvenido,{' '}
                <span className="font-semibold">
                  {user?.name || 'Establecimiento'}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/establishment/profile">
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Quick Actions */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Acciones Rápidas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/activity/create" className="block">
                  <Button className="w-full justify-start gap-2 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600">
                    <Plus className="w-4 h-4" />
                    Crear Actividad
                  </Button>
                </Link>
                <Link href="/establishment/reservations" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                  >
                    <Calendar className="w-4 h-4" />
                    Ver Reservaciones
                  </Button>
                </Link>
                <Link href="/establishment/statistics" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                  >
                    <TrendingUp className="w-4 h-4" />
                    Ver Estadísticas
                  </Button>
                </Link>
                <Link href="/establishment/profile" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                  >
                    <Settings className="w-4 h-4" />
                    Mi Perfil
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Actividades</CardTitle>
                    <CardDescription>Tus actividades más recientes</CardDescription>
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
                    <div className="text-center pt-2">
                      <Skeleton className="h-3 w-32 mx-auto bg-gray-200 dark:bg-gray-600" />
                    </div>
                  </div>
                ) : activitiesError ? (
                  <div className="text-center py-8">
                    <div className="mb-4">
                      <div className="mx-auto w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                        <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Error al cargar tus actividades
                      </h3>
                      <p className="text-red-600 dark:text-red-400 mb-4">{activitiesError}</p>
                    </div>
                    <Button 
                      variant="outline" 
                      onClick={() => window.location.reload()}
                      className="gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Reintentar
                    </Button>
                  </div>
                ) : activities.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="mb-4">
                      <div className="mx-auto w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                        <Plus className="w-6 h-6 text-gray-400" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Aún no tienes actividades
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        Crea tu primera actividad para comenzar a recibir reservas
                      </p>
                    </div>
                    <Link href="/activity/create">
                      <Button className="gap-2">
                        <Plus className="w-4 h-4" />
                        Crear mi primera actividad
                      </Button>
                    </Link>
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
                <Link href="/establishment/activities" className="block mt-4">
                  <Button variant="outline" className="w-full">
                    Ver todas las actividades
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Upcoming Bookings */}
        <div className="mt-8">
          <Card>
            <CardHeader>
              <CardTitle>Próximas Reservaciones</CardTitle>
              <CardDescription>
                {dashboardStats.upcomingBookings} reservaciones próximas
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
              <Link href="/establishment/reservations" className="block mt-4">
                <Button variant="outline" className="w-full">
                  Ver todas las reservaciones
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
