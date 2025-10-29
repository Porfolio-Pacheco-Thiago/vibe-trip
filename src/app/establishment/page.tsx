'use client';

import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, DollarSign, Star, Settings, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function EstablishmentDashboard() {
  const { user, isLoggedIn, loading, logout } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Verificar autenticacion
  useEffect(() => {
    setMounted(true);
    if (!loading && (!isLoggedIn || user?.role !== 'establishment')) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, user, loading, router]);

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-cyan-500"></div>
      </div>
    );
  }

  if (!isLoggedIn || user?.role !== 'establishment') {
    return null;
  }

  // Mock data - reemplazar con llamada a API
  // Nota: estos valores son de ejemplo (maquetado). Se reemplazaran por datos reales
  // cuando se implementen las llamadas al backend.
  const dashboardStats = {
    totalRevenue: 12500.0,
    totalBookings: 145,
    averageRating: 4.7,
    // Para establecimientos solo una actividad
    activeActivities: 1,
    pendingReservations: 12,
    upcomingBookings: 24,
  };

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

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
                Cerrar sesion
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Stats */}
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> todavia muestran datos de ejemplo hasta conectar la API.
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Revenue Card */}
          <Card className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Ingresos totales
                  </CardTitle>
                  {renderMockBadge()}
                </div>
                <div className="p-2 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-lg text-white">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                ${dashboardStats.totalRevenue.toLocaleString('es-AR')}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Este mes
              </p>
            </CardContent>
          </Card>

          {/* Bookings Card */}
          <Card className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Reservaciones
                  </CardTitle>
                  {renderMockBadge()}
                </div>
                <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg text-white">
                  <Calendar className="w-5 h-5" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {dashboardStats.totalBookings}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {dashboardStats.pendingReservations} pendientes
              </p>
            </CardContent>
          </Card>

          {/* Rating Card */}
          <Card className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Calificacion promedio
                  </CardTitle>
                  {renderMockBadge()}
                </div>
                <div className="p-2 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg text-white">
                  <Star className="w-5 h-5" />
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
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Excelente desempeno
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Actions and Info Grid (Quick Actions removed: using larger content area) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Activity */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Actividad principal</CardTitle>
                    <CardDescription>
                      Resumen de la experiencia publicada para tu establecimiento.
                    </CardDescription>
                  </div>
                  {renderMockBadge()}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Mock: solo una actividad por establecimiento. Reemplazar con llamada a API */}
                {(() => {
                  const activity = { name: 'City Tour Guiado', bookings: 45, rating: 4.8 };
                  return (
                    <div className="rounded-lg border border-dashed border-muted-foreground/40 bg-muted/40 p-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-lg font-semibold text-foreground">{activity.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Asociada a tu establecimiento - datos de ejemplo
                          </p>
                        </div>
                        <div className="flex flex-col items-start gap-3 sm:items-end">
                          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                            <Star className="h-4 w-4 fill-current text-yellow-500" />
                            <span className="text-foreground">{activity.rating}</span>
                            <span className="text-muted-foreground">/ 5.0</span>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {activity.bookings} reservaciones
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <Link href="/establishment/activities" className="block">
                  <Button variant="outline" className="w-full">
                    Ver mi actividad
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
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>Proximas reservaciones</CardTitle>
                  <CardDescription>
                    {dashboardStats.upcomingBookings} reservaciones proximas.
                  </CardDescription>
                </div>
                {renderMockBadge()}
              </div>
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
                    activity: 'Degustacion de Vinos',
                    guests: 2,
                    status: 'Pendiente',
                  },
                  {
                    date: '30/10/2025',
                    activity: 'Tour Gastronomico',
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
                        {booking.date} - {booking.guests} personas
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
