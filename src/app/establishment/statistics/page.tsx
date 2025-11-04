'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Users,
  Calendar,
  DollarSign,
  Star,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

// Datos de ejemplo - reemplazar con llamada a API
const stats = {
  overview: {
    totalRevenue: 12500.0, // 🏷️ MAQUETADO
    revenueChange: 12.5, // 🏷️ MAQUETADO
    totalBookings: 145, // 🏷️ MAQUETADO
    bookingsChange: 8.3, // 🏷️ MAQUETADO
    averageRating: 4.7, // 🏷️ MAQUETADO
    ratingChange: 0.2, // 🏷️ MAQUETADO
    totalCustomers: 98, // 🏷️ MAQUETADO
    customersChange: -2.1, // 🏷️ MAQUETADO
  },
  topActivities: [ // 🏷️ MAQUETADO
    { name: 'City Tour Guiado', bookings: 45, revenue: 3600, rating: 4.8 },
    { name: 'Degustación de Vinos', bookings: 38, revenue: 4560, rating: 4.9 },
    { name: 'Tour Gastronómico', bookings: 32, revenue: 2880, rating: 4.6 },
    {
      name: 'Senderismo en la Montaña',
      bookings: 30,
      revenue: 1800,
      rating: 4.7,
    },
  ],
  monthlyRevenue: [ // 🏷️ MAQUETADO
    { month: 'Ene', revenue: 8200 },
    { month: 'Feb', revenue: 9100 },
    { month: 'Mar', revenue: 10500 },
    { month: 'Abr', revenue: 11200 },
    { month: 'May', revenue: 10800 },
    { month: 'Jun', revenue: 12500 },
  ],
};

function StatCard({
  title,
  value,
  change,
  icon: Icon,
  prefix = '',
  suffix = '',
}: {
  title: string;
  value: number | string;
  change: number;
  icon: React.ElementType;
  prefix?: string;
  suffix?: string;
}) {
  const isPositive = change >= 0;

  return (
    <Card className="relative">
      <div className="absolute top-3 right-3">
        {renderMockBadge()}
      </div>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">
          {prefix}
          {typeof value === 'number' ? value.toLocaleString('es-ES') : value}
          {suffix}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
          {isPositive ? (
            <ArrowUpRight className="h-3 w-3 text-green-500" />
          ) : (
            <ArrowDownRight className="h-3 w-3 text-red-500" />
          )}
          <span className={isPositive ? 'text-green-500' : 'text-red-500'}>
            {Math.abs(change)}%
          </span>
          <span>vs mes anterior</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function EstablishmentStatisticsPage() {
  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> todavía muestran datos de ejemplo hasta conectar la API.
        </div>
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Estadísticas
          </h1>
          <p className="text-muted-foreground">
            Analiza el rendimiento de tus actividades
          </p>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">Vista General</TabsTrigger>
            <TabsTrigger value="activities">Actividades</TabsTrigger>
            <TabsTrigger value="revenue">Ingresos</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Key Metrics */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Ingresos Totales"
                value={stats.overview.totalRevenue}
                change={stats.overview.revenueChange}
                icon={DollarSign}
                prefix="$"
              />
              <StatCard
                title="Reservas Totales"
                value={stats.overview.totalBookings}
                change={stats.overview.bookingsChange}
                icon={Calendar}
              />
              <StatCard
                title="Valoración Media"
                value={stats.overview.averageRating}
                change={stats.overview.ratingChange}
                icon={Star}
              />
              <StatCard
                title="Clientes Únicos"
                value={stats.overview.totalCustomers}
                change={stats.overview.customersChange}
                icon={Users}
              />
            </div>

            {/* Revenue Chart */}
            <Card className="relative">
              <div className="absolute top-4 right-4 z-10">
                {renderMockBadge()}
              </div>
              <CardHeader>
                <CardTitle>Ingresos Mensuales</CardTitle>
                <CardDescription>Últimos 6 meses</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex items-end justify-around gap-2">
                  {stats.monthlyRevenue.map((data) => {
                    const maxRevenue = Math.max(
                      ...stats.monthlyRevenue.map((d) => d.revenue)
                    );
                    const height = (data.revenue / maxRevenue) * 100;

                    return (
                      <div
                        key={data.month}
                        className="flex flex-col items-center flex-1 gap-2"
                      >
                        <div className="text-sm font-medium">
                          ${(data.revenue / 1000).toFixed(1)}k
                        </div>
                        <div
                          className="w-full bg-primary rounded-t-md transition-all hover:opacity-80 cursor-pointer"
                          style={{ height: `${height}%` }}
                        />
                        <div className="text-xs text-muted-foreground">
                          {data.month}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activities" className="space-y-6">
            <Card className="relative">
              <div className="absolute top-4 right-4 z-10">
                {renderMockBadge()}
              </div>
              <CardHeader>
                <CardTitle>Actividades Más Populares</CardTitle>
                <CardDescription>
                  Ordenadas por número de reservas
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats.topActivities.map((activity, index) => (
                    <div
                      key={activity.name}
                      className="flex items-center gap-4"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold">
                        {index + 1}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">{activity.name}</p>
                          <div className="flex items-center gap-1 text-sm">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            <span>{activity.rating}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>{activity.bookings} reservas</span>
                          <span>•</span>
                          <span>
                            ${activity.revenue.toLocaleString('es-ES')} ingresos
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="revenue" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="relative">
                <div className="absolute top-4 right-4 z-10">
                  {renderMockBadge()}
                </div>
                <CardHeader>
                  <CardTitle>Ingresos por Actividad</CardTitle>
                  <CardDescription>Distribución del mes actual</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {stats.topActivities.map((activity) => {
                    const totalRevenue = stats.topActivities.reduce(
                      (sum, a) => sum + a.revenue,
                      0
                    );
                    const percentage = (activity.revenue / totalRevenue) * 100;

                    return (
                      <div key={activity.name} className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">{activity.name}</span>
                          <span className="text-muted-foreground">
                            ${activity.revenue.toLocaleString('es-ES')}
                          </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <div className="text-xs text-muted-foreground text-right">
                          {percentage.toFixed(1)}%
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="relative">
                <div className="absolute top-4 right-4 z-10">
                  {renderMockBadge()}
                </div>
                <CardHeader>
                  <CardTitle>Resumen Financiero</CardTitle>
                  <CardDescription>Mes actual</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b">
                    <span className="text-sm text-muted-foreground">
                      Ingresos Brutos
                    </span>
                    <span className="font-bold">
                      ${stats.overview.totalRevenue.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b">
                    <span className="text-sm text-muted-foreground">
                      Comisión Plataforma (10%)
                    </span>
                    <span className="font-medium text-red-500">
                      -${(stats.overview.totalRevenue * 0.1).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b">
                    <span className="text-sm text-muted-foreground">
                      Impuestos (21%)
                    </span>
                    <span className="font-medium text-red-500">
                      -${(stats.overview.totalRevenue * 0.21).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="font-semibold">Ingresos Netos</span>
                    <span className="text-2xl font-bold text-green-600">
                      ${(stats.overview.totalRevenue * 0.69).toFixed(2)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </RouteGuard>
  );
}
