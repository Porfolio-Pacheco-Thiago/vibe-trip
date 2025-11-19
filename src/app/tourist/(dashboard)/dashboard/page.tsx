'use client';

import { useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  DollarSign,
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
import { useTouristReservations } from '@/hooks/use-reservations';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function TouristDashboard() {
  const { user } = useAuth();
  const { reservations, loading } = useTouristReservations();

  const renderMockBadge = (label = 'Maquetado') => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </Badge>
  );

  // Calculate real stats from reservations
  const dashboardStats = useMemo(() => {
    const now = new Date();
    
    const upcomingReservations = reservations.filter((res) => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return res.status === 'confirmed' && resDate >= now;
    }).length;

    const totalExperiences = reservations.filter((res) => {
      const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
      return res.status === 'confirmed' && resDate < now;
    }).length;

    return {
      upcomingReservations,
      totalExperiences,
      accumulatedPoints: 450, // Keep mock for now
    };
  }, [reservations]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* Upcoming Reservations Card */}
        <Card className="relative overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Próximas Reservaciones
              </CardTitle>
              <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg">
                <Calendar className="w-5 h-5 text-white" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {loading ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  dashboardStats.upcomingReservations
                )}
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
                {loading ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  dashboardStats.totalExperiences
                )}
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Experiencias completadas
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
                {dashboardStats.accumulatedPoints}
              </div>
              {renderMockBadge()}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Canjeables por beneficios {renderMockBadge()}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
