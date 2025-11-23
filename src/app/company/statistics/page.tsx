'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Star, 
  Building2, 
  Calendar,
  ArrowRight,
  TrendingDown,
  Percent,
} from 'lucide-react';
import type { DateRange } from 'react-day-picker';

import { RouteGuard } from '@/components/auth/route-guard';
import { ChartCard } from '@/components/statistics/echart-card';
import { MetricCardWithTrend, MetricSkeleton } from '@/components/statistics/metric-card-with-trend';
import { DateRangeFilter, type DateRangePreset } from '@/components/statistics/date-range-filter';
import { exportToCSV } from '@/components/statistics/export-button';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/auth-context';
import {
  reservationService,
  type RestaurantReservationOut,
  type TourReservationOut,
} from '@/services/reservationService';
import { reviewService } from '@/services/reviewService';
import {
  establishmentService,
  type RestaurantOut,
  type ToursAgencyOut,
} from '@/services/establishmentService';
import {
  filterByDateRange,
  calculatePeriodComparison,
  getComparisonPeriod,
  calculateCancellationRate,
  weekdayNamesShort,
} from '@/lib/statistics-utils';

const monthLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const toMonthKey = (dateStr: string) => {
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const toMonthLabel = (monthKey: string) => {
  const [year, month] = monthKey.split('-').map((v) => Number(v));
  if (!year || !month) return monthKey;
  return `${monthLabels[month - 1]} ${year}`;
};

type ReservationType = RestaurantReservationOut | TourReservationOut;

interface EstablishmentData {
  id: number;
  name: string;
  type: 'restaurant' | 'tours_agency';
  reservations: ReservationType[];
  avgRating: number;
  totalReviews: number;
}

export default function CompanyStatisticsPage() {
  const router = useRouter();
  const { token } = useAuth();

  const [establishments, setEstablishments] = useState<EstablishmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [preset, setPreset] = useState<DateRangePreset>('allTime');
  const [typeFilter, setTypeFilter] = useState<'all' | 'restaurant' | 'tours_agency'>('all');

  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;

      try {
        setLoading(true);
        setError(null);

        // Get owner info
        const ownerData = await establishmentService.getCurrentUser(token);

        // Fetch all restaurants and agencies
        const [restaurants, agencies] = await Promise.all([
          establishmentService.getOwnerRestaurants(ownerData.id).catch(() => []),
          establishmentService.getOwnerToursAgencies(ownerData.id).catch(() => []),
        ]);

        // Fetch data for each establishment in parallel
        const restaurantDataPromises = restaurants.map(async (restaurant: RestaurantOut) => {
          const [reservations, reviewsData] = await Promise.all([
            reservationService.getRestaurantReservations(restaurant.id, token).catch(() => []),
            reviewService
              .getRestaurantReviews(restaurant.id, { page_size: 200 }, token)
              .catch(() => null),
          ]);

          return {
            id: restaurant.id,
            name: restaurant.title,
            type: 'restaurant' as const,
            reservations,
            avgRating: reviewsData?.summary?.average_rating || 0,
            totalReviews: reviewsData?.summary?.total_reviews || 0,
          };
        });

        const agencyDataPromises = agencies.map(async (agency: ToursAgencyOut) => {
          const [toursData, reviewsData] = await Promise.all([
            establishmentService.getAgencyTours(agency.id).catch(() => []),
            reviewService
              .getTourReviews(agency.id, { page_size: 200 }, token)
              .catch(() => null),
          ]);

          // Aggregate reservations from all tours
          const allReservations = await Promise.all(
            toursData.map((tour: any) =>
              reservationService.getTourReservations(tour.id, token).catch(() => [])
            )
          );

          return {
            id: agency.id,
            name: agency.title,
            type: 'tours_agency' as const,
            reservations: allReservations.flat(),
            avgRating: reviewsData?.summary?.average_rating || 0,
            totalReviews: reviewsData?.summary?.total_reviews || 0,
          };
        });

        const allEstablishments = await Promise.all([
          ...restaurantDataPromises,
          ...agencyDataPromises,
        ]);

        setEstablishments(allEstablishments);
      } catch (err) {
        console.error('Error loading company statistics:', err);
        setError('Error al cargar las estadísticas');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token]);

  // Filter establishments by type
  const filteredEstablishments = useMemo(() => {
    if (typeFilter === 'all') return establishments;
    return establishments.filter((est) => est.type === typeFilter);
  }, [establishments, typeFilter]);

  // Aggregate all reservations with date filtering
  const allReservations = useMemo(() => {
    return filteredEstablishments.flatMap((est) => est.reservations);
  }, [filteredEstablishments]);

  const reservations = useMemo(() => {
    return filterByDateRange(allReservations, dateRange);
  }, [allReservations, dateRange]);

  // Calculate comparison period data
  const comparisonReservations = useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return [];
    const comparisonPeriod = getComparisonPeriod(dateRange);
    return filterByDateRange(allReservations, comparisonPeriod);
  }, [allReservations, dateRange]);

  // Calculate global metrics
  const totalReservations = reservations.length;
  const confirmedReservations = reservations.filter((r) => r.status === 'confirmed').length;
  const cancelledReservations = reservations.filter((r) => r.status === 'cancelled').length;
  const totalGuests = reservations.reduce((sum, r) => {
    return sum + (r.attendees || 0);
  }, 0);

  const avgRating = filteredEstablishments.length > 0
    ? filteredEstablishments.reduce((sum, est) => sum + est.avgRating, 0) / filteredEstablishments.length
    : 0;

  const cancellationRate = calculateCancellationRate(reservations);

  // Comparison metrics
  const comparisonConfirmed = comparisonReservations.filter((r) => r.status === 'confirmed').length;
  const comparisonGuests = comparisonReservations.reduce((sum, r) => {
    return sum + (r.attendees || 0);
  }, 0);
  const comparisonCancellationRate = calculateCancellationRate(comparisonReservations);

  const reservationsTrend = calculatePeriodComparison(confirmedReservations, comparisonConfirmed);
  const guestsTrend = calculatePeriodComparison(totalGuests, comparisonGuests);
  const cancellationTrend = calculatePeriodComparison(cancellationRate, comparisonCancellationRate);

  // Chart: Reservations by establishment
  const reservationsByEstablishment = useMemo(() => {
    return filteredEstablishments.map((est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      return {
        name: est.name,
        id: est.id,
        type: est.type,
        confirmed: estReservations.filter((r) => r.status === 'confirmed').length,
        cancelled: estReservations.filter((r) => r.status === 'cancelled').length,
      };
    });
  }, [filteredEstablishments, dateRange]);

  const reservationsByEstablishmentOption: EChartsOption = useMemo(() => {
    const data = reservationsByEstablishment.sort((a, b) => b.confirmed - a.confirmed);
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: {
        data: ['Confirmadas', 'Canceladas'],
        bottom: 0,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '15%',
        top: '10%',
        containLabel: true,
      },
      xAxis: {
        type: 'value',
      },
      yAxis: {
        type: 'category',
        data: data.map((d) => d.name),
        axisLabel: {
          overflow: 'truncate',
          width: 100,
        },
      },
      series: [
        {
          name: 'Confirmadas',
          type: 'bar',
          stack: 'total',
          data: data.map((d) => d.confirmed),
          itemStyle: { 
            color: '#10b981',
            borderRadius: [0, 4, 4, 0],
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(16, 185, 129, 0.5)',
            },
          },
          animationDelay: (idx: number) => idx * 50,
        },
        {
          name: 'Canceladas',
          type: 'bar',
          stack: 'total',
          data: data.map((d) => d.cancelled),
          itemStyle: { 
            color: '#ef4444',
            borderRadius: [0, 4, 4, 0],
          },
          animationDelay: (idx: number) => idx * 50 + 100,
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [reservationsByEstablishment]);

  // Chart: Rating by establishment
  const ratingByEstablishmentOption: EChartsOption = useMemo(() => {
    const data = filteredEstablishments
      .filter((est) => est.totalReviews > 0)
      .sort((a, b) => b.avgRating - a.avgRating);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const item = params[0];
          return `${item.name}<br/>⭐ Rating: ${item.value.toFixed(2)}`;
        },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '10%',
        top: '10%',
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        max: 5,
        axisLabel: {
          formatter: (value: number) => `⭐ ${value}`,
        },
      },
      yAxis: {
        type: 'category',
        data: data.map((d) => d.name),
        axisLabel: {
          overflow: 'truncate',
          width: 100,
        },
      },
      series: [
        {
          name: 'Rating',
          type: 'bar',
          data: data.map((d) => d.avgRating),
          itemStyle: {
            color: '#fbbf24',
            borderRadius: [0, 8, 8, 0],
          },
          emphasis: {
            itemStyle: {
              color: '#f59e0b',
              shadowBlur: 10,
              shadowColor: 'rgba(251, 191, 36, 0.5)',
            },
          },
          label: {
            show: true,
            position: 'right',
            formatter: (params: any) => `${params.value.toFixed(2)}`,
          },
          animationDelay: (idx: number) => idx * 100,
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [filteredEstablishments]);

  // Chart: Monthly trend comparison
  const monthlyTrendOption: EChartsOption = useMemo(() => {
    const monthlyData: Record<string, Record<string, number>> = {};

    filteredEstablishments.forEach((est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      estReservations.forEach((res) => {
        if (res.status === 'confirmed') {
          const monthKey = toMonthKey(res.reservation_date);
          if (!monthlyData[monthKey]) monthlyData[monthKey] = {};
          monthlyData[monthKey][est.name] = (monthlyData[monthKey][est.name] || 0) + 1;
        }
      });
    });

    const sortedMonths = Object.keys(monthlyData).sort();
    const establishmentNames = filteredEstablishments.map((e) => e.name);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
      },
      legend: {
        data: establishmentNames,
        bottom: 0,
        type: 'scroll',
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '15%',
        top: '10%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: sortedMonths.map(toMonthLabel),
        boundaryGap: false,
      },
      yAxis: {
        type: 'value',
      },
      series: establishmentNames.map((name, idx) => ({
        name,
        type: 'line',
        smooth: true,
        data: sortedMonths.map((month) => monthlyData[month]?.[name] || 0),
        emphasis: {
          focus: 'series',
        },
        animationDelay: idx * 100,
      })),
      animationEasing: 'cubicOut',
      animationDuration: 1500,
    };
  }, [filteredEstablishments, dateRange]);

  // Chart: Status distribution by establishment
  const statusDistributionOption: EChartsOption = useMemo(() => {
    const data = filteredEstablishments.map((est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      return {
        name: est.name,
        confirmed: estReservations.filter((r) => r.status === 'confirmed').length,
        cancelled: estReservations.filter((r) => r.status === 'cancelled').length,
      };
    });

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          let result = `${params[0].axisValue}<br/>`;
          params.forEach((item: any) => {
            result += `${item.marker} ${item.seriesName}: ${item.value}<br/>`;
          });
          return result;
        },
      },
      legend: {
        data: ['Confirmadas', 'Canceladas'],
        bottom: 0,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '15%',
        top: '10%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.name),
        axisLabel: {
          rotate: 45,
          overflow: 'truncate',
          width: 80,
        },
      },
      yAxis: {
        type: 'value',
      },
      series: [
        {
          name: 'Confirmadas',
          type: 'bar',
          stack: 'status',
          data: data.map((d) => d.confirmed),
          itemStyle: { color: '#10b981', borderRadius: [4, 4, 0, 0] },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(16, 185, 129, 0.5)',
            },
          },
          animationDelay: (idx: number) => idx * 50,
        },
        {
          name: 'Canceladas',
          type: 'bar',
          stack: 'status',
          data: data.map((d) => d.cancelled),
          itemStyle: { color: '#ef4444', borderRadius: [4, 4, 0, 0] },
          animationDelay: (idx: number) => idx * 50 + 100,
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [filteredEstablishments, dateRange]);

  // Export handlers
  const handleExportAllReservations = () => {
    const data = reservations.map((r) => ({
      establecimiento: filteredEstablishments.find((e) =>
        e.reservations.some((res) => res.id === r.id)
      )?.name || 'N/A',
      tipo: 'restaurant_id' in r ? 'Restaurante' : 'Tour',
      fecha: r.reservation_date,
      hora: r.reservation_time,
      estado: r.status,
      huéspedes: r.attendees,
    }));
    exportToCSV(data, 'estadisticas_generales_reservas');
  };

  const handleExportEstablishmentSummary = () => {
    const data = filteredEstablishments.map((est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      return {
        nombre: est.name,
        tipo: est.type === 'restaurant' ? 'Restaurante' : 'Agencia de Tours',
        'reservas confirmadas': estReservations.filter((r) => r.status === 'confirmed').length,
        'reservas canceladas': estReservations.filter((r) => r.status === 'cancelled').length,
        'rating promedio': est.avgRating.toFixed(2),
        'total reseñas': est.totalReviews,
      };
    });
    exportToCSV(data, 'estadisticas_generales_resumen');
  };

  const navigateToEstablishmentStats = (establishment: EstablishmentData) => {
    if (establishment.type === 'restaurant') {
      router.push(`/restaurant/${establishment.id}/statistics`);
    } else {
      router.push(`/tours-agency/${establishment.id}/statistics`);
    }
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto space-y-8 py-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Estadísticas Generales</h1>
            <p className="mt-1 text-muted-foreground">
              Análisis comparativo de todos tus establecimientos
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Select value={typeFilter} onValueChange={(v: any) => setTypeFilter(v)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filtrar por tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="restaurant">Restaurantes</SelectItem>
                <SelectItem value="tours_agency">Agencias de Tours</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DateRangeFilter
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          preset={preset}
          onPresetChange={setPreset}
        />

        {loading ? (
          <MetricSkeleton count={6} />
        ) : error ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-center text-destructive">{error}</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <MetricCardWithTrend
                title="Total Establecimientos"
                value={filteredEstablishments.length.toString()}
                subtitle={
                  typeFilter === 'all'
                    ? `${establishments.filter((e) => e.type === 'restaurant').length} restaurantes, ${establishments.filter((e) => e.type === 'tours_agency').length} agencias`
                    : undefined
                }
                icon={Building2}
              />
              <MetricCardWithTrend
                title="Reservas Confirmadas"
                value={confirmedReservations.toLocaleString()}
                subtitle={`${totalReservations} reservas totales`}
                icon={Calendar}
                trend={
                  dateRange
                    ? {
                        value: reservationsTrend,
                        label: 'vs período anterior',
                        period: 'period',
                      }
                    : undefined
                }
              />
              <MetricCardWithTrend
                title="Huéspedes Totales"
                value={totalGuests.toLocaleString()}
                subtitle="Comensales y pasajeros"
                icon={Users}
                trend={
                  dateRange
                    ? {
                        value: guestsTrend,
                        label: 'vs período anterior',
                        period: 'period',
                      }
                    : undefined
                }
              />
              <MetricCardWithTrend
                title="Rating Promedio"
                value={avgRating.toFixed(2)}
                subtitle="Promedio de todos los establecimientos"
                icon={Star}
              />
              <MetricCardWithTrend
                title="Tasa de Cancelación"
                value={`${cancellationRate.toFixed(1)}%`}
                subtitle={`${cancelledReservations} canceladas`}
                icon={Percent}
                trend={
                  dateRange
                    ? {
                        value: cancellationTrend,
                        label: 'vs período anterior',
                        period: 'period',
                      }
                    : undefined
                }
              />
              <MetricCardWithTrend
                title="Mejor Calificado"
                value={
                  filteredEstablishments.length > 0
                    ? filteredEstablishments.reduce((best, est) =>
                        est.avgRating > best.avgRating ? est : best
                      ).name
                    : 'N/A'
                }
                subtitle={
                  filteredEstablishments.length > 0
                    ? `⭐ ${filteredEstablishments.reduce((best, est) => est.avgRating > best.avgRating ? est : best).avgRating.toFixed(2)}`
                    : undefined
                }
                icon={Star}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Reservas por Establecimiento"
                description="Distribución de estados por cada establecimiento"
                option={reservationsByEstablishmentOption}
                height={400}
                onExportCSV={() => {
                  const data = reservationsByEstablishment.map((est) => ({
                    establecimiento: est.name,
                    tipo: est.type === 'restaurant' ? 'Restaurante' : 'Agencia',
                    confirmadas: est.confirmed,
                    canceladas: est.cancelled,
                  }));
                  exportToCSV(data, 'reservas_por_establecimiento');
                }}
              />

              <ChartCard
                title="Rating por Establecimiento"
                description="Calificación promedio de cada establecimiento"
                option={ratingByEstablishmentOption}
                height={400}
                onExportCSV={() => {
                  const data = filteredEstablishments
                    .filter((est) => est.totalReviews > 0)
                    .map((est) => ({
                      establecimiento: est.name,
                      rating: est.avgRating.toFixed(2),
                      'total reseñas': est.totalReviews,
                    }));
                  exportToCSV(data, 'rating_por_establecimiento');
                }}
              />
            </div>

            <ChartCard
              title="Tendencia Mensual Comparada"
              description="Evolución de reservas confirmadas por establecimiento"
              option={monthlyTrendOption}
              height={450}
            />

            <ChartCard
              title="Distribución de Estados"
              description="Estados de reservas por establecimiento"
              option={statusDistributionOption}
              height={450}
            />

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  Acceso Rápido a Estadísticas
                </CardTitle>
                <CardDescription>
                  Haz clic en un establecimiento para ver sus estadísticas detalladas
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredEstablishments.map((est) => {
                    const estReservations = filterByDateRange(est.reservations, dateRange);
                    const confirmedCount = estReservations.filter(
                      (r) => r.status === 'confirmed'
                    ).length;

                    return (
                      <Card
                        key={est.id}
                        className="group cursor-pointer transition-all hover:shadow-lg"
                        onClick={() => navigateToEstablishmentStats(est)}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-base group-hover:text-primary">
                                {est.name}
                              </CardTitle>
                              <CardDescription className="text-xs">
                                {est.type === 'restaurant' ? 'Restaurante' : 'Agencia de Tours'}
                              </CardDescription>
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Reservas</span>
                            <span className="font-semibold">{confirmedCount}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Rating</span>
                            <span className="font-semibold">
                              ⭐ {est.avgRating > 0 ? est.avgRating.toFixed(2) : 'N/A'}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-wrap gap-3">
              <Button onClick={handleExportAllReservations} variant="outline">
                Exportar Todas las Reservas (CSV)
              </Button>
              <Button onClick={handleExportEstablishmentSummary} variant="outline">
                Exportar Resumen por Establecimiento (CSV)
              </Button>
            </div>
          </>
        )}
      </div>
    </RouteGuard>
  );
}
