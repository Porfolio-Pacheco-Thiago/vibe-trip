'use client';

import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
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

export default function RestaurantDashboard() {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user } = useAuth();

  // Check if user is a company
  const isCompanyUser = user?.role === 'company';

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
      </div>
  );
}
