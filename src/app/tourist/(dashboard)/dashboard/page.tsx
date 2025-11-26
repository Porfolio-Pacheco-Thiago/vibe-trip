'use client';

import { useMemo, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  Calendar,
  Star,
  Gift,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useTouristReservations } from '@/hooks/use-reservations';

export default function TouristDashboard() {
  const { user, refreshUserProfile } = useAuth();
  const { reservations, loading, error } = useTouristReservations();

  // Refrescar perfil al montar para obtener puntos actualizados
  useEffect(() => {
    refreshUserProfile();
  }, [refreshUserProfile]);

  // Calculate stats from real API data
  const dashboardStats = useMemo(() => {
    if (!reservations || reservations.length === 0) {
      return {
        upcomingReservations: 0,
        completedExperiences: 0,
        accumulatedPoints: user?.gamification_points || 0,
      };
    }

    const now = new Date();
    
    // Upcoming reservations: confirmed reservations with future date/time
    const upcomingReservations = reservations.filter((res) => {
      if (res.status !== 'confirmed') return false;
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return resDate >= now;
    }).length;

    // Completed experiences: confirmed reservations that are in the past
    const completedExperiences = reservations.filter((res) => {
      if (res.status !== 'confirmed') return false;
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return resDate < now;
    }).length;

    return {
      upcomingReservations,
      completedExperiences,
      accumulatedPoints: user?.gamification_points || 0,
    };
  }, [reservations, user?.gamification_points]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-destructive">Error al cargar los datos: {error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* Upcoming Reservations Card */}
        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Próximas Reservas
              </CardTitle>
              <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg">
                <Calendar className="w-5 h-5 text-white" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {dashboardStats.upcomingReservations}
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Experiencias confirmadas
            </p>
          </CardContent>
        </Card>

        {/* Total Experiences Card */}
        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total de Experiencias
              </CardTitle>
              <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
                <Star className="w-5 h-5 text-white" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {dashboardStats.completedExperiences}
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Experiencias completadas: {dashboardStats.completedExperiences}
            </p>
          </CardContent>
        </Card>

        {/* Accumulated Points Card */}
        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Puntos Acumulados
              </CardTitle>
              <div className="p-2 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg">
                <Gift className="w-5 h-5 text-white" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {dashboardStats.accumulatedPoints.toLocaleString()}
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Canjeables por beneficios
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
