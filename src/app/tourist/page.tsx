'use client';

import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  BookOpen,
  Gift,
  Settings,
  LogOut,
  Search,
  ArrowRight,
  MapPin,
  Star,
  Users,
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
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

export default function TouristDashboard() {
  const { user, isLoggedIn, loading, logout } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Verificar autenticación
  useEffect(() => {
    setMounted(true);
    if (!loading && (!isLoggedIn || user?.role !== 'tourist')) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, user, loading, router]);

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  const handleSearch = () => {
    if (searchQuery.trim()) {
      router.push(`/activity?search=${encodeURIComponent(searchQuery)}`);
    } else {
      router.push('/activity');
    }
  };

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" color="#30CFCF" />
      </div>
    );
  }

  if (!isLoggedIn || user?.role !== 'tourist') {
    return null;
  }

  // Mock data - reemplazar con llamada a API 🏷️ MAQUETADO
  const touristStats = { // 🏷️ MAQUETADO
    upcomingBookings: 3,
    totalBookings: 12,
    benefitsAvailable: 5,
    points: 1250,
  };

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                  Mi Dashboard
                </h1>
                {renderMockBadge()}
              </div>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Bienvenido,{' '}
                <span className="font-semibold">{user?.name || 'Viajero'}</span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/tourist/profile">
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
        {/* Search Section */}
        <Card className="mb-8 bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 border-cyan-200 dark:border-cyan-800">
          <CardHeader>
            <CardTitle className="text-2xl">
              Descubrí nuevas experiencias
            </CardTitle>
            <CardDescription>
              Explorá actividades increíbles en tu ciudad
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <Input
                  placeholder="Buscar experiencias..."
                  className="pl-10 py-6 text-base"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <Button
                onClick={handleSearch}
                className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white px-8"
              >
                Buscar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Upcoming Bookings */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Próximas Reservaciones
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg">
                  <Compass className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {touristStats.upcomingBookings}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Próximos 30 días
              </p>
            </CardContent>
          </Card>

          {/* Total Bookings */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Total de Experiencias
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-lg">
                  <BookOpen className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {touristStats.totalBookings}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Todas las reservaciones
              </p>
            </CardContent>
          </Card>

          {/* Available Benefits */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Beneficios Disponibles
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg">
                  <Gift className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {touristStats.benefitsAvailable}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Por reclamar
              </p>
            </CardContent>
          </Card>

          {/* Points */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  Puntos Acumulados
                </CardTitle>
                <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
                  <Star className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {touristStats.points}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Canjeables por descuentos
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Actions Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Quick Links */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Acceso Rápido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/activity" className="block">
                  <Button className="w-full justify-start gap-2 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600">
                    <Compass className="w-4 h-4" />
                    Explorar Actividades
                  </Button>
                </Link>
                <Link href="/tourist/bookings" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                  >
                    <BookOpen className="w-4 h-4" />
                    Mis Reservaciones
                  </Button>
                </Link>
                <Link href="/tourist/benefits" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                  >
                    <Gift className="w-4 h-4" />
                    Mis Beneficios
                  </Button>
                </Link>
                <Link href="/tourist/profile" className="block">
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

          {/* Upcoming Bookings Preview */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Próximas Experiencias</CardTitle>
                    <CardDescription>
                      Tus reservaciones confirmadas
                    </CardDescription>
                  </div>
                  <Link href="/tourist/bookings">
                    <Button variant="ghost" size="sm">
                      Ver todas <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[ // 🏷️ MAQUETADO - Reservas de ejemplo
                    {
                      date: '28/10/2025',
                      activity: 'City Tour Guiado',
                      establishment: 'VibeTrip Tours',
                      guests: 4,
                      price: 450,
                      location: 'Centro de la ciudad',
                    },
                    {
                      date: '05/11/2025',
                      activity: 'Degustación de Vinos',
                      establishment: 'Wine Experience',
                      guests: 2,
                      price: 320,
                      location: 'Bodega del Sur',
                    },
                  ].map((booking, idx) => (
                    <div
                      key={idx}
                      className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-semibold text-gray-900 dark:text-white">
                            {booking.activity}
                          </h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {booking.establishment}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-cyan-600 dark:text-cyan-400">
                            ${booking.price}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          {booking.location}
                        </div>
                        <div className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {booking.guests} personas
                        </div>
                        <div className="flex items-center gap-1 font-medium text-gray-700 dark:text-gray-300">
                          {booking.date}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Featured Benefits */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Beneficios Exclusivos</CardTitle>
                <CardDescription>
                  Ofertas especiales para miembros
                </CardDescription>
              </div>
              <Link href="/tourist/benefits">
                <Button variant="ghost" size="sm">
                  Ver todos <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  title: 'Descuento del 15%',
                  description: 'En tu próxima experiencia',
                },
                {
                  title: 'Entrada Doble',
                  description: 'Lleva a un amigo gratis',
                },
                {
                  title: 'Upgrade VIP',
                  description: 'Acceso prioritario a eventos',
                },
              ].map((benefit, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border border-purple-200 dark:border-purple-800 rounded-lg"
                >
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                    {benefit.title}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {benefit.description}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
