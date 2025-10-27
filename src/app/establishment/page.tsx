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
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function EstablishmentDashboard() {
  const { user, isLoggedIn, loading, logout } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Verificar autenticación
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
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Excelente desempeño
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
                <Link href="/establishment/activities" className="block">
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
                <CardTitle>Actividades</CardTitle>
                <CardDescription>Tus actividades más recientes</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { name: 'City Tour Guiado', bookings: 45, rating: 4.8 },
                    { name: 'Degustación de Vinos', bookings: 38, rating: 4.9 },
                    { name: 'Tour Gastronómico', bookings: 32, rating: 4.6 },
                  ].map((activity, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {activity.name}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {activity.bookings} reservaciones
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-yellow-500">
                        <Star className="w-4 h-4 fill-current" />
                        <span className="font-semibold">{activity.rating}</span>
                      </div>
                    </div>
                  ))}
                </div>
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
