'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { Calendar, TrendingUp, Users, Star, Percent, Clock, DollarSign, Gauge } from 'lucide-react';
import type { DateRange } from 'react-day-picker';

import { RouteGuard } from '@/components/auth/route-guard';
import { ChartCard } from '@/components/statistics/echart-card';
import { MetricCardWithTrend, MetricSkeleton } from '@/components/statistics/metric-card-with-trend';
import { DateRangeFilter, type DateRangePreset } from '@/components/statistics/date-range-filter';
import { exportToCSV } from '@/components/statistics/export-button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import {
  reservationService,
  type TourReservationOut,
} from '@/services/reservationService';
import { reviewService } from '@/services/reviewService';
import { tourService, type TourOut } from '@/services/tourService';
import type { ReviewSummary, Review } from '@/types/review';
import {
  filterByDateRange,
  calculatePeriodComparison,
  getComparisonPeriod,
  findPeakHour,
  findPeakDay,
  calculateCancellationRate,
  groupByPeriod,
  weekdayNames,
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

const safeParseHour = (time?: string) => {
  if (!time) return 0;
  const hour = Number(time.split(':')[0]);
  return Number.isNaN(hour) ? 0 : hour;
};

export default function TourStatisticsPage() {
  const params = useParams();
  const tourId = Number(params.id);
  const { token } = useAuth();

  const [allReservations, setAllReservations] = useState<TourReservationOut[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [reviews, setReviews] = useState<ReviewSummary | null>(null);
  const [tour, setTour] = useState<TourOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Date range filter state
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [preset, setPreset] = useState<DateRangePreset>('allTime');

  useEffect(() => {
    const fetchData = async () => {
      if (!token || !tourId) return;

      try {
        setLoading(true);
        setError(null);

        const [reservationsResponse, reviewSummary, tourInfo] = await Promise.all([
          reservationService.getTourReservations(tourId, token).catch(() => []),
          reviewService.getTourReviewsSummary(tourId).catch(() => null),
          tourService.getTourById(tourId).catch(() => null),
        ]);

        // Fetch all individual reviews for date filtering
        const allReviewsList: Review[] = [];
        try {
          let page = 1;
          const pageSize = 100; // API maximum
          let hasMore = true;

          while (hasMore) {
            const reviewsResponse = await reviewService.getTourReviews(
              tourId,
              { page, page_size: pageSize },
              token
            ).catch(() => null);

            if (reviewsResponse?.reviews && reviewsResponse.reviews.length > 0) {
              allReviewsList.push(...reviewsResponse.reviews);
              
              const total = reviewsResponse.total || 0;
              hasMore = reviewsResponse.reviews.length === pageSize && allReviewsList.length < total;
              page++;
            } else {
              hasMore = false;
            }
          }
        } catch (err) {
          console.warn(`Error loading reviews for tour ${tourId}:`, err);
        }

        setAllReservations(reservationsResponse);
        setAllReviews(allReviewsList);
        setReviews(reviewSummary ?? null);
        setTour(tourInfo);
      } catch (err) {
        console.error('Error loading tour stats', err);
        setError(
          err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [tourId, token]);

  // Filter reservations by date range
  const reservations = useMemo(
    () => filterByDateRange(allReservations, dateRange),
    [allReservations, dateRange]
  );

  // Filter reviews by date range (using created_at field)
  const filteredReviews = useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return allReviews;
    
    // Create end of day for 'to' date to include full day
    const endOfDay = new Date(dateRange.to);
    endOfDay.setHours(23, 59, 59, 999);
    
    return allReviews.filter((review) => {
      if (!review.created_at) return false;
      const reviewDate = new Date(review.created_at);
      return reviewDate >= dateRange.from! && reviewDate <= endOfDay;
    });
  }, [allReviews, dateRange]);

  // Calculate dynamic rating metrics from filtered reviews
  const verifiedAverageRating = useMemo(() => {
    const verifiedReviews = filteredReviews.filter(review => review.is_verified);
    if (verifiedReviews.length === 0) return null;
    const sum = verifiedReviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / verifiedReviews.length;
  }, [filteredReviews]);

  const unverifiedAverageRating = useMemo(() => {
    const unverifiedReviews = filteredReviews.filter(review => !review.is_verified);
    if (unverifiedReviews.length === 0) return null;
    const sum = unverifiedReviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / unverifiedReviews.length;
  }, [filteredReviews]);

  const verifiedReviewsCount = useMemo(() => 
    filteredReviews.filter(review => review.is_verified).length,
    [filteredReviews]
  );

  const unverifiedReviewsCount = useMemo(() => 
    filteredReviews.filter(review => !review.is_verified).length,
    [filteredReviews]
  );

  // Get comparison period data
  const comparisonReservations = useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return [];
    const comparisonPeriod = getComparisonPeriod(dateRange);
    return filterByDateRange(allReservations, comparisonPeriod);
  }, [allReservations, dateRange]);

  // Current period metrics
  const confirmed = useMemo(
    () => reservations.filter((res) => res.status === 'confirmed'),
    [reservations]
  );
  const cancelled = useMemo(
    () => reservations.filter((res) => res.status === 'cancelled'),
    [reservations]
  );

  const totalAttendees = useMemo(
    () => reservations.reduce((sum, res) => sum + (res.attendees || 0), 0),
    [reservations]
  );

  const averageParty = reservations.length
    ? totalAttendees / reservations.length
    : 0;

  // Comparison period metrics
  const comparisonConfirmed = useMemo(
    () => comparisonReservations.filter((res) => res.status === 'confirmed').length,
    [comparisonReservations]
  );
  const comparisonAttendees = useMemo(
    () => comparisonReservations.reduce((sum, res) => sum + (res.attendees || 0), 0),
    [comparisonReservations]
  );

  // Period-over-period trends
  const reservationsTrend = useMemo(
    () => calculatePeriodComparison(reservations.length, comparisonReservations.length),
    [reservations.length, comparisonReservations.length]
  );
  const attendeesTrend = useMemo(
    () => calculatePeriodComparison(totalAttendees, comparisonAttendees),
    [totalAttendees, comparisonAttendees]
  );

  // Advanced metrics
  const peakHour = useMemo(() => findPeakHour(reservations), [reservations]);
  const peakDay = useMemo(() => findPeakDay(reservations), [reservations]);
  const cancellationRate = useMemo(
    () => calculateCancellationRate(reservations),
    [reservations]
  );
  const prevCancellationRate = useMemo(
    () => calculateCancellationRate(comparisonReservations),
    [comparisonReservations]
  );

  // Tour-specific metrics
  const totalRevenue = useMemo(() => {
    if (!tour?.price) return 0;
    return confirmed.reduce((sum, res) => sum + (res.attendees || 0) * (tour.price || 0), 0);
  }, [confirmed, tour?.price]);

  const capacityUtilization = useMemo(() => {
    if (!tour?.capacity) return 0;
    const totalCapacity = confirmed.length * tour.capacity;
    return totalCapacity > 0 ? (totalAttendees / totalCapacity) * 100 : 0;
  }, [confirmed.length, tour?.capacity, totalAttendees]);

  const dayOfWeekOption = useMemo<EChartsOption | undefined>(() => {
    if (!reservations.length) return undefined;
    const counts = Array(7).fill(0);
    reservations.forEach((res) => {
      const dayIndex = new Date(`${res.reservation_date}T${res.reservation_time || '00:00:00'}`).getDay();
      counts[dayIndex] += 1;
    });
    return {
      color: ['#10b981'],
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, bottom: 24, top: 32 },
      xAxis: { type: 'category', data: weekdayNamesShort },
      yAxis: { type: 'value', name: 'Reservas' },
      series: [
        {
          type: 'bar',
          data: counts,
          label: { show: true, position: 'top' },
          animationDelay: (idx) => idx * 100,
        },
      ],
      animationEasing: 'elasticOut',
      animationDelayUpdate: (idx) => idx * 50,
    };
  }, [reservations]);

  const bookingHeatmap = useMemo(() => {
    const counter: Record<number, Record<number, number>> = {};
    reservations.forEach((res) => {
      const dayIndex = new Date(`${res.reservation_date}T${res.reservation_time || '00:00:00'}`).getDay();
      const hour = safeParseHour(res.reservation_time);
      if (!counter[dayIndex]) counter[dayIndex] = {};
      counter[dayIndex][hour] = (counter[dayIndex][hour] || 0) + (res.attendees || 1);
    });

    const data: [number, number, number][] = [];
    for (let day = 0; day < 7; day += 1) {
      for (let hour = 0; hour < 24; hour += 1) {
        data.push([hour, day, counter[day]?.[hour] || 0]);
      }
    }
    return data;
  }, [reservations]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { confirmed: number; cancelled: number; total: number }
    >();

    reservations.forEach((res) => {
      const key = toMonthKey(res.reservation_date);
      if (!map.has(key)) {
        map.set(key, { confirmed: 0, cancelled: 0, total: 0 });
      }
      const bucket = map.get(key)!;
      bucket.total += 1;
      if (res.status === 'cancelled') {
        bucket.cancelled += 1;
      } else {
        bucket.confirmed += 1;
      }
    });

    const labels = Array.from(map.keys()).sort();
    return labels.map((key) => ({
      key,
      label: toMonthLabel(key),
      ...map.get(key)!,
    }));
  }, [reservations]);

  const monthlyOption = useMemo<EChartsOption | undefined>(() => {
    if (!monthlySeries.length) return undefined;
    return {
      color: ['#10b981', '#F59E0B'],
      tooltip: { 
        trigger: 'axis',
        axisPointer: {
          type: 'cross',
          label: { backgroundColor: '#6a7985' }
        }
      },
      legend: { data: ['Confirmadas', 'Canceladas'] },
      grid: { left: 40, right: 20, bottom: 24, top: 32 },
      xAxis: {
        type: 'category',
        data: monthlySeries.map((item) => item.label),
        boundaryGap: false,
      },
      yAxis: { type: 'value', name: 'Reservas' },
      series: [
        {
          name: 'Confirmadas',
          type: 'line',
          smooth: true,
          areaStyle: { opacity: 0.2 },
          data: monthlySeries.map((item) => item.confirmed),
          animationDelay: (idx: number) => idx * 50,
        },
        {
          name: 'Canceladas',
          type: 'line',
          smooth: true,
          areaStyle: { opacity: 0.2 },
          data: monthlySeries.map((item) => item.cancelled),
          animationDelay: (idx: number) => idx * 50 + 100,
        },
      ],
      animationEasing: 'cubicInOut',
    };
  }, [monthlySeries]);

  const statusOption = useMemo<EChartsOption | undefined>(() => {
    if (!reservations.length) return undefined;
    return {
      color: ['#10b981', '#ef4444'],
      tooltip: { 
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      series: [
        {
          name: 'Estado',
          type: 'pie',
          radius: ['35%', '65%'],
          avoidLabelOverlap: false,
          itemStyle: { 
            borderColor: '#fff', 
            borderWidth: 2,
            borderRadius: 8,
          },
          label: {
            show: true,
            formatter: '{b}\n{d}%'
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          },
          data: [
            { value: confirmed.length, name: 'Confirmadas' },
            { value: cancelled.length, name: 'Canceladas' },
          ],
          animationType: 'scale',
          animationEasing: 'elasticOut',
          animationDelay: () => Math.random() * 200,
        },
      ],
    };
  }, [reservations.length, confirmed.length, cancelled.length]);

  const heatmapOption = useMemo(() => {
    if (!reservations.length) return undefined;
    const maxValue = Math.max(...bookingHeatmap.map((item) => item[2]), 10);
    return ({
      tooltip: {
        position: 'top',
        formatter: (params: { value: [number, number, number] }) =>
          `${weekdayNamesShort[params.value[1]]} ${String(params.value[0]).padStart(2, '0')}:00<br/>${params.value[2]} pasajeros`,
      },
      grid: { height: '70%', top: '10%' },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`),
        splitArea: { show: true },
      },
      yAxis: {
        type: 'category',
        data: weekdayNamesShort,
        splitArea: { show: true },
      },
      visualMap: {
        min: 0,
        max: maxValue,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        inRange: {
          color: ['#d1fae5', '#10b981', '#065f46'],
        },
      },
      series: [
        {
          name: 'Reservas',
          type: 'heatmap',
          data: bookingHeatmap,
          label: { show: false },
          emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.3)' } },
          animationDelay: (idx: number) => idx * 5,
        },
      ],
    } as unknown) as EChartsOption;
  }, [reservations.length, bookingHeatmap]);

  const ratingOption = useMemo<EChartsOption | undefined>(() => {
    if (filteredReviews.length === 0) return undefined;
    
    const ratings = [5, 4, 3, 2, 1];
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    
    // Calculate distribution from filtered reviews
    filteredReviews.forEach((review) => {
      distribution[review.rating] = (distribution[review.rating] || 0) + 1;
    });
    
    return {
      color: ['#f59e0b'],
      tooltip: { 
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      grid: { left: 40, right: 20, bottom: 24, top: 20 },
      xAxis: { type: 'category', data: ratings.map((r) => `${r} ⭐`) },
      yAxis: { type: 'value', name: 'Reseñas' },
      series: [
        {
          type: 'bar',
          data: ratings.map((r) => distribution[r]),
          label: { show: true, position: 'top' },
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
          },
          animationDelay: (idx: number) => idx * 100,
        },
      ],
      animationEasing: 'elasticOut',
    };
  }, [filteredReviews]);

  const revenueOption = useMemo<EChartsOption | undefined>(() => {
    if (!tour?.price || !monthlySeries.length) return undefined;
    return {
      color: ['#10b981'],
      tooltip: { 
        trigger: 'axis',
        formatter: (params: any) => {
          const item = params[0];
          const revenue = item.value;
          return `${item.name}<br/>Ingresos: $${revenue.toLocaleString()}`;
        }
      },
      grid: { left: 60, right: 20, bottom: 24, top: 32 },
      xAxis: {
        type: 'category',
        data: monthlySeries.map((item) => item.label),
      },
      yAxis: { 
        type: 'value', 
        name: 'Ingresos ($)',
        axisLabel: {
          formatter: (value: number) => `$${(value / 1000).toFixed(0)}K`
        }
      },
      series: [
        {
          type: 'bar',
          data: monthlySeries.map((item) => item.confirmed * averageParty * (tour.price || 0)),
          label: { 
            show: true, 
            position: 'top',
            formatter: (params: any) => `$${(params.value / 1000).toFixed(1)}K`
          },
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#10b981' },
                { offset: 1, color: '#059669' }
              ]
            }
          },
          animationDelay: (idx: number) => idx * 100,
        },
      ],
      animationEasing: 'elasticOut',
    };
  }, [tour?.price, monthlySeries, averageParty]);

  // Export handlers
  const handleExportReservationsCSV = () => {
    const data = reservations.map((res) => ({
      Fecha: res.reservation_date,
      Hora: res.reservation_time || 'N/A',
      Pasajeros: res.attendees,
      Estado: res.status === 'confirmed' ? 'Confirmada' : 'Cancelada',
      Nombre: `${res.first_name} ${res.last_name}`,
      Email: res.email,
      Telefono: res.phone,
      Ingreso: tour?.price ? `$${(res.attendees || 0) * tour.price}` : 'N/A',
    }));
    exportToCSV(data, `reservas_tour_${tourId}`);
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Estadísticas del Tour
          </h1>
          {tour && (
            <p className="text-muted-foreground mb-1">
              {tour.title}
            </p>
          )}
          <p className="text-sm text-muted-foreground mb-4">
            Análisis completo de reservas, ingresos y rendimiento del tour
          </p>
          
          <DateRangeFilter
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            preset={preset}
            onPresetChange={setPreset}
          />
        </div>

        {error && (
          <Card className="mb-6 border-destructive/50 bg-destructive/10">
            <CardHeader>
              <CardTitle>Error al cargar estadísticas</CardTitle>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
          </Card>
        )}

        {/* Métricas Principales */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          {loading ? (
            <MetricSkeleton count={4} />
          ) : (
            <>
              <MetricCardWithTrend
                title="Reservas Confirmadas"
                value={confirmed.length.toLocaleString()}
                subtitle={`De ${reservations.length} totales`}
                icon={Calendar}
                trend={
                  dateRange?.from && dateRange?.to
                    ? {
                        value: reservationsTrend,
                        period: 'período anterior',
                      }
                    : undefined
                }
              />

              <MetricCardWithTrend
                title="Total Pasajeros"
                value={totalAttendees.toLocaleString()}
                subtitle={`Promedio ${averageParty.toFixed(1)} por reserva`}
                icon={Users}
                trend={
                  dateRange?.from && dateRange?.to
                    ? {
                        value: attendeesTrend,
                        period: 'período anterior',
                      }
                    : undefined
                }
              />

              <MetricCardWithTrend
                title="Ingresos Totales"
                value={tour?.price ? `$${totalRevenue.toLocaleString()}` : 'N/A'}
                subtitle={tour?.price ? `$${tour.price.toLocaleString()} por pasajero` : 'Sin precio definido'}
                icon={DollarSign}
              />

              <MetricCardWithTrend
                title="Rating Promedio Verificadas"
                value={verifiedAverageRating !== null ? verifiedAverageRating.toFixed(2) : 'N/A'}
                subtitle={`${verifiedReviewsCount} reseñas verificadas`}
                icon={Star}
              />
            </>
          )}
        </div>

        {/* Métricas Secundarias */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {loading ? (
            <MetricSkeleton count={4} />
          ) : (
            <>
              <MetricCardWithTrend
                title="Rating Promedio No Verificadas"
                value={unverifiedAverageRating !== null ? unverifiedAverageRating.toFixed(2) : 'N/A'}
                subtitle={`${unverifiedReviewsCount} reseñas no verificadas`}
                icon={Star}
              />

              <MetricCardWithTrend
                title="Capacidad Utilizada"
                value={`${capacityUtilization.toFixed(1)}%`}
                subtitle={tour?.capacity ? `Capacidad: ${tour.capacity} pasajeros` : 'Sin capacidad definida'}
                icon={Gauge}
              />

              <MetricCardWithTrend
                title="Hora Pico"
                value={
                  peakHour
                    ? `${String(peakHour.hour).padStart(2, '0')}:00`
                    : 'N/D'
                }
                subtitle={peakHour ? `${peakHour.count} pasajeros` : 'Sin datos'}
                icon={Clock}
              />

              <MetricCardWithTrend
                title="Día Más Popular"
                value={peakDay ? weekdayNames[peakDay.day] : 'N/A'}
                subtitle={peakDay ? `${peakDay.count} pasajeros` : 'Sin datos'}
                icon={Calendar}
              />
            </>
          )}
        </div>

        <div className="mt-8 space-y-6">
          {/* Sección: Tendencias Temporales */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Tendencias Temporales</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Reservas por Mes"
                description="Evolución mensual de reservas confirmadas y canceladas"
                option={monthlyOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas para mostrar"
                height={400}
                onExportCSV={() => {
                  const data = monthlySeries.map((item) => ({
                    Mes: item.label,
                    Confirmadas: item.confirmed,
                    Canceladas: item.cancelled,
                    Total: item.total,
                  }));
                  exportToCSV(data, 'reservas_mensuales');
                }}
              />
              <ChartCard
                title="Reservas por Día de la Semana"
                description="Patrón semanal de actividad"
                option={dayOfWeekOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas que graficar"
                height={400}
              />
            </div>
          </div>

          {/* Sección: Análisis Financiero */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Análisis Financiero</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Ingresos Mensuales"
                description="Ingresos basados en precio del tour y reservas confirmadas"
                option={revenueOption}
                isLoading={loading}
                emptyMessage="Aún no hay datos de ingresos"
                height={400}
                onExportCSV={() => {
                  if (!tour?.price) return;
                  const data = monthlySeries.map((item) => ({
                    Mes: item.label,
                    Reservas: item.confirmed,
                    Pasajeros: item.confirmed * averageParty,
                    Ingresos: `$${(item.confirmed * averageParty * (tour.price || 0)).toFixed(2)}`,
                  }));
                  exportToCSV(data, 'ingresos_mensuales');
                }}
              />
              <ChartCard
                title="Estado de las Reservas"
                description="Distribución actual de estados"
                option={statusOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas para mostrar"
                height={400}
                onExportCSV={() => {
                  const data = [
                    { Estado: 'Confirmadas', Cantidad: confirmed.length },
                    { Estado: 'Canceladas', Cantidad: cancelled.length },
                  ];
                  exportToCSV(data, 'estado_reservas');
                }}
              />
            </div>
          </div>

          {/* Sección: Análisis Horario */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Análisis Horario y Semanal</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Mapa de Calor Semanal"
                description="Actividad por día y hora (pasajeros totales)"
                option={heatmapOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas que graficar"
                height={400}
                onExportCSV={handleExportReservationsCSV}
              />
              <ChartCard
                title="Distribución de Rating"
                description="Reseñas por nivel de calificación"
                option={ratingOption}
                isLoading={loading}
                emptyMessage="Todavía no hay reseñas"
                height={400}
                onExportCSV={() => {
                  if (filteredReviews.length === 0) return;
                  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
                  filteredReviews.forEach((review) => {
                    distribution[review.rating] = (distribution[review.rating] || 0) + 1;
                  });
                  const data = [5, 4, 3, 2, 1].map((rating) => ({
                    Estrellas: rating,
                    Cantidad: distribution[rating],
                  }));
                  exportToCSV(data, 'distribucion_rating');
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </RouteGuard>
  );
}
