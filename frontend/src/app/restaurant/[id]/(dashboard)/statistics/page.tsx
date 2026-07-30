'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { Calendar, TrendingUp, Users, Star, Percent, Clock, Gauge } from 'lucide-react';
import type { DateRange } from 'react-day-picker';

import { RouteGuard } from '@/components/auth/route-guard';
import { ChartCard } from '@/components/statistics/echart-card';
import { MetricCardWithTrend, MetricSkeleton } from '@/components/statistics/metric-card-with-trend';
import { DateRangeFilter, type DateRangePreset } from '@/components/statistics/date-range-filter';
import { exportToCSV } from '@/components/statistics/export-button';
import { StatisticsGuideButton } from '@/components/statistics/statistics-guide-button';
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
  type RestaurantReservationOut,
} from '@/services/reservationService';
import { reviewService } from '@/services/reviewService';
import {
  establishmentService,
  type RestaurantOut,
} from '@/services/establishmentService';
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

export default function RestaurantStatisticsPage() {
  const params = useParams();
  const restaurantId = Number(params.id);
  const { token } = useAuth();

  const [allReservations, setAllReservations] = useState<RestaurantReservationOut[]>([]);
  const [reviews, setReviews] = useState<ReviewSummary | null>(null);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Date range filter state
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [preset, setPreset] = useState<DateRangePreset>('allTime');

  useEffect(() => {
    const fetchData = async () => {
      if (!token || !restaurantId) return;

      try {
        setLoading(true);
        setError(null);

        // Fetch reservations, summary, and restaurant info
        const [reservationsResponse, reviewSummary, restaurantInfo] = await Promise.all([
          reservationService.getRestaurantReservations(restaurantId, token).catch(() => []),
          reviewService.getRestaurantReviewsSummary(restaurantId).catch(() => null),
          establishmentService.getRestaurant(restaurantId, token).catch(() => null),
        ]);

        // Fetch all reviews by loading multiple pages if needed
        let allReviewsList: Review[] = [];
        let page = 1;
        const pageSize = 100; // API maximum
        let hasMore = true;

        while (hasMore) {
          try {
            const reviewsResponse = await reviewService.getRestaurantReviews(
              restaurantId,
              { page, page_size: pageSize },
              token
            );
            
            if (reviewsResponse.reviews && reviewsResponse.reviews.length > 0) {
              allReviewsList = [...allReviewsList, ...reviewsResponse.reviews];
              
              // Check if there are more pages
              const total = reviewsResponse.total || 0;
              hasMore = reviewsResponse.reviews.length === pageSize && allReviewsList.length < total;
              page++;
            } else {
              hasMore = false;
            }
          } catch (err) {
            console.warn('Error loading reviews page:', err);
            hasMore = false;
          }
        }

        setAllReservations(reservationsResponse);
        setReviews(reviewSummary ?? null);
        setAllReviews(allReviewsList);
        setRestaurant(restaurantInfo);
      } catch (err) {
        console.error('Error loading restaurant stats', err);
        setError(
          err instanceof Error ? err.message : 'No se pudieron cargar las estadisticas'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [restaurantId, token]);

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

  // Calculate average rating from filtered reviews
  const currentAverageRating = useMemo(() => {
    if (filteredReviews.length === 0) return null;
    const sum = filteredReviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / filteredReviews.length;
  }, [filteredReviews]);

  // Calculate average rating for verified reviews
  const verifiedAverageRating = useMemo(() => {
    const verifiedReviews = filteredReviews.filter(review => review.is_verified);
    if (verifiedReviews.length === 0) return null;
    const sum = verifiedReviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / verifiedReviews.length;
  }, [filteredReviews]);

  // Calculate average rating for unverified reviews
  const unverifiedAverageRating = useMemo(() => {
    const unverifiedReviews = filteredReviews.filter(review => !review.is_verified);
    if (unverifiedReviews.length === 0) return null;
    const sum = unverifiedReviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / unverifiedReviews.length;
  }, [filteredReviews]);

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

  const dayOfWeekOption = useMemo<EChartsOption | undefined>(() => {
    if (!reservations.length) return undefined;
    const counts = Array(7).fill(0);
    reservations.forEach((res) => {
      const dayIndex = new Date(`${res.reservation_date}T${res.reservation_time || '00:00:00'}`).getDay();
      counts[dayIndex] += 1;
    });
    return {
      color: ['#6366f1'],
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
      color: ['#2563EB', '#F59E0B'],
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
      color: ['#22c55e', '#ef4444'],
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
          `${weekdayNamesShort[params.value[1]]} ${String(params.value[0]).padStart(2, '0')}:00<br/>${params.value[2]} comensales`,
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
          color: ['#e0f2fe', '#0ea5e9', '#0369a1'],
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

  const verifiedRatingOption = useMemo<EChartsOption | undefined>(() => {
    // Filter verified reviews from date-filtered reviews
    const verifiedReviews = filteredReviews.filter((r) => r.is_verified);
    if (verifiedReviews.length === 0) return undefined;
    
    const ratings = [5, 4, 3, 2, 1];
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    verifiedReviews.forEach((r) => {
      distribution[r.rating] = (distribution[r.rating] || 0) + 1;
    });
    
    return {
      color: ['#eab308'],
      tooltip: { 
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      grid: { left: 60, right: 30, bottom: 40, top: 40 },
      xAxis: { 
        type: 'category', 
        data: ratings.map((r) => `${r} ⭐`),
        axisLabel: { fontSize: 12 }
      },
      yAxis: { 
        type: 'value', 
        name: 'Reseñas',
        nameTextStyle: { fontSize: 12 }
      },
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

  const unverifiedRatingOption = useMemo<EChartsOption | undefined>(() => {
    // Filter unverified reviews from date-filtered reviews
    const unverifiedReviews = filteredReviews.filter((r) => !r.is_verified);
    if (unverifiedReviews.length === 0) return undefined;
    
    const ratings = [5, 4, 3, 2, 1];
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    unverifiedReviews.forEach((r) => {
      distribution[r.rating] = (distribution[r.rating] || 0) + 1;
    });
    
    return {
      color: ['#9ca3af'],
      tooltip: { 
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      grid: { left: 60, right: 30, bottom: 40, top: 40 },
      xAxis: { 
        type: 'category', 
        data: ratings.map((r) => `${r} ⭐`),
        axisLabel: { fontSize: 12 }
      },
      yAxis: { 
        type: 'value', 
        name: 'Reseñas',
        nameTextStyle: { fontSize: 12 }
      },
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

  // Chart: Guest distribution
  const guestDistributionOption: EChartsOption = useMemo(() => {
    if (!reservations.length) return undefined;
    
    const guestCounts: Record<number, number> = {};
    reservations.forEach((res) => {
      const guests = res.attendees || 0;
      guestCounts[guests] = (guestCounts[guests] || 0) + 1;
    });

    const sortedGuests = Object.keys(guestCounts)
      .map(Number)
      .sort((a, b) => a - b);

    return {
      color: ['#3b82f6'],
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const item = params[0];
          return `${item.axisValue} personas<br/>${item.value} reservas`;
        },
      },
      grid: {
        left: 60,
        right: 30,
        bottom: 60,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: sortedGuests.map(String),
        name: 'Número de comensales',
        nameLocation: 'middle',
        nameGap: 35,
        nameTextStyle: {
          fontSize: 12,
        },
      },
      yAxis: {
        type: 'value',
        name: 'Reservas',
      },
      series: [
        {
          name: 'Reservas',
          type: 'bar',
          data: sortedGuests.map((g) => guestCounts[g]),
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#3b82f6' },
                { offset: 1, color: '#1d4ed8' },
              ],
            },
            borderRadius: [4, 4, 0, 0],
          },
          label: {
            show: true,
            position: 'top',
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(59, 130, 246, 0.5)',
            },
          },
          animationDelay: (idx: number) => idx * 30,
        },
      ],
      animationEasing: 'elasticOut',
    };
  }, [reservations]);

  // Chart: Hourly distribution
  const hourlyDistributionOption: EChartsOption = useMemo(() => {
    if (!reservations.length) return undefined;

    const hourCounts: Record<number, number> = {};
    reservations.forEach((res) => {
      const hour = safeParseHour(res.reservation_time);
      hourCounts[hour] = (hourCounts[hour] || 0) + (res.attendees || 0);
    });

    const hours = Array.from({ length: 24 }, (_, i) => i);
    const data = hours.map((h) => hourCounts[h] || 0);

    return {
      color: ['#10b981'],
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line' },
        formatter: (params: any) => {
          const item = params[0];
          return `${String(item.axisValue).padStart(2, '0')}:00<br/>👥 ${item.value} comensales`;
        },
      },
      grid: {
        left: 60,
        right: 30,
        bottom: 80,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: hours.map((h) => `${String(h).padStart(2, '0')}:00`),
        axisLabel: {
          rotate: 45,
          interval: 1,
          fontSize: 11,
        },
      },
      yAxis: {
        type: 'value',
        name: 'Comensales',
      },
      series: [
        {
          name: 'Comensales',
          type: 'line',
          data,
          smooth: true,
          itemStyle: {
            color: '#10b981',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(16, 185, 129, 0.3)' },
                { offset: 1, color: 'rgba(16, 185, 129, 0.05)' },
              ],
            },
          },
          emphasis: {
            focus: 'series',
          },
          animationDelay: (idx: number) => idx * 20,
        },
      ],
      animationEasing: 'cubicOut',
    };
  }, [reservations]);

  // Export handlers
  const handleExportReservationsCSV = () => {
    const data = reservations.map((res) => ({
      Fecha: res.reservation_date,
      Hora: res.reservation_time || 'N/A',
      Comensales: res.attendees,
      Estado: res.status === 'confirmed' ? 'Confirmada' : 'Cancelada',
      Nombre: `${res.first_name} ${res.last_name}`,
      Email: res.email,
      Telefono: res.phone,
    }));
    exportToCSV(data, `reservas_restaurante_${restaurantId}`);
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">
              Estadísticas del Restaurante
            </h1>
            <StatisticsGuideButton />
          </div>
          <p className="text-muted-foreground mb-4">
            Análisis completo de reservas, comportamiento de clientes y rendimiento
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
                title="Total Comensales"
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
                title="Rating Promedio Verificadas"
                value={verifiedAverageRating !== null ? verifiedAverageRating.toFixed(2) : 'N/A'}
                subtitle={`${filteredReviews.filter(r => r.is_verified).length} reseñas verificadas`}
                icon={Star}
              />

              <MetricCardWithTrend
                title="Rating Promedio No Verificadas"
                value={unverifiedAverageRating !== null ? unverifiedAverageRating.toFixed(2) : 'N/A'}
                subtitle={`${filteredReviews.filter(r => !r.is_verified).length} reseñas no verificadas`}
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
                title="Hora Pico"
                value={
                  peakHour
                    ? `${String(peakHour.hour).padStart(2, '0')}:00`
                    : 'N/D'
                }
                subtitle={peakHour ? `${peakHour.count} comensales` : 'Sin datos'}
                icon={Clock}
              />

              <MetricCardWithTrend
                title="Día Más Popular"
                value={peakDay ? weekdayNames[peakDay.day] : 'N/A'}
                subtitle={peakDay ? `${peakDay.count} comensales` : 'Sin datos'}
                icon={Calendar}
              />

              <MetricCardWithTrend
                title="Reservas Promedio Diario"
                value={(() => {
                  if (reservations.length === 0) return '0';
                  const uniqueDates = new Set(reservations.map((r) => r.reservation_date));
                  return (reservations.length / uniqueDates.size).toFixed(1);
                })()}
                subtitle={`${new Set(reservations.map((r) => r.reservation_date)).size} días con reservas`}
                icon={Calendar}
              />

              <MetricCardWithTrend
                title="Capacidad Promedio"
                value={`${averageParty.toFixed(1)} personas`}
                subtitle={`Rango: ${Math.min(...reservations.map(r => r.attendees || 0))}-${Math.max(...reservations.map(r => r.attendees || 0))}`}
                icon={Users}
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

          {/* Sección: Comportamiento de Reservas */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Comportamiento de Reservas</h2>
            <div className="grid gap-6 lg:grid-cols-2">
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
              <ChartCard
                title="Distribución de Comensales"
                description="Cantidad de reservas por número de personas"
                option={guestDistributionOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas que graficar"
                height={400}
                onExportCSV={() => {
                  const guestCounts: Record<number, number> = {};
                  reservations.forEach((res) => {
                    const guests = res.attendees || 0;
                    guestCounts[guests] = (guestCounts[guests] || 0) + 1;
                  });
                  const data = Object.entries(guestCounts)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([guests, count]) => ({
                      'Número de comensales': guests,
                      'Cantidad de reservas': count,
                    }));
                  exportToCSV(data, 'distribucion_comensales');
                }}
              />
            </div>
          </div>

          {/* Sección: Análisis Horario */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Análisis Horario</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Distribución por Hora"
                description="Afluencia de comensales por hora del día"
                option={hourlyDistributionOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas que graficar"
                height={400}
                onExportCSV={() => {
                  const hourCounts: Record<number, number> = {};
                  reservations.forEach((res) => {
                    const hour = safeParseHour(res.reservation_time);
                    hourCounts[hour] = (hourCounts[hour] || 0) + (res.attendees || 0);
                  });
                  const data = Array.from({ length: 24 }, (_, i) => ({
                    hora: `${String(i).padStart(2, '0')}:00`,
                    comensales: hourCounts[i] || 0,
                  }));
                  exportToCSV(data, 'distribucion_horaria');
                }}
              />
              <ChartCard
                title="Mapa de Calor Semanal"
                description="Actividad por día y hora (comensales totales)"
                option={heatmapOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas que graficar"
                height={400}
                onExportCSV={handleExportReservationsCSV}
              />
            </div>
          </div>

          {/* Sección: Calidad y Satisfacción */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Calidad y Satisfacción</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Distribución de Rating: Verificadas"
                description="Reseñas verificadas por nivel de calificación"
                option={verifiedRatingOption}
                isLoading={loading}
                emptyMessage="Todavía no hay reseñas verificadas"
                height={400}
                onExportCSV={() => {
                  const verifiedReviews = filteredReviews.filter((r) => r.is_verified);
                  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
                  verifiedReviews.forEach((r) => {
                    distribution[r.rating] = (distribution[r.rating] || 0) + 1;
                  });
                  const data = [5, 4, 3, 2, 1].map((rating) => ({
                    Estrellas: rating,
                    Cantidad: distribution[rating],
                  }));
                  exportToCSV(data, 'distribucion_rating_verificadas');
                }}
              />
              <ChartCard
                title="Distribución de Rating: No Verificadas"
                description="Reseñas no verificadas por nivel de calificación"
                option={unverifiedRatingOption}
                isLoading={loading}
                emptyMessage="Todavía no hay reseñas no verificadas"
                height={400}
                onExportCSV={() => {
                  const unverifiedReviews = filteredReviews.filter((r) => !r.is_verified);
                  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
                  unverifiedReviews.forEach((r) => {
                    distribution[r.rating] = (distribution[r.rating] || 0) + 1;
                  });
                  const data = [5, 4, 3, 2, 1].map((rating) => ({
                    Estrellas: rating,
                    Cantidad: distribution[rating],
                  }));
                  exportToCSV(data, 'distribucion_rating_no_verificadas');
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </RouteGuard>
  );
}
