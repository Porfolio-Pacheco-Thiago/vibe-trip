'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { Calendar, Gauge, Percent, Star, Users, Clock, ArrowRight, MapPin } from 'lucide-react';
import type { DateRange } from 'react-day-picker';

import { RouteGuard } from '@/components/auth/route-guard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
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
  type TourReservationOut,
} from '@/services/reservationService';
import { reviewService } from '@/services/reviewService';
import {
  establishmentService,
  type TourOut,
} from '@/services/establishmentService';
import type { ReviewSummary, Review } from '@/types/review';
import {
  filterByDateRange,
  calculatePeriodComparison,
  getComparisonPeriod,
  findPeakHour,
  findPeakDay,
  calculateCancellationRate,
  weekdayNames,
  weekdayNamesShort,
} from '@/lib/statistics-utils';

type TourStats = {
  tour: TourOut;
  reservations: TourReservationOut[];
  reviews: ReviewSummary | null;
};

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

const aggregateRatings = (data: TourStats[]) => {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalReviews = 0;
  let weightedSum = 0;

  data.forEach(({ reviews }) => {
    if (!reviews) return;
    totalReviews += reviews.total_reviews ?? 0;
    weightedSum += (reviews.average_rating || 0) * (reviews.total_reviews ?? 0);
    Object.entries(reviews.rating_distribution || {}).forEach(([k, v]) => {
      const key = Number(k);
      distribution[key] = (distribution[key] || 0) + (v || 0);
    });
  });

  return {
    totalReviews,
    average: totalReviews ? weightedSum / totalReviews : 0,
    distribution,
  };
};

export default function EstablishmentStatisticsPage() {
  const params = useParams();
  const router = useRouter();
  const agencyId = Number(params.id);
  const { token } = useAuth();

  const [toursData, setToursData] = useState<TourStats[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Date range filter state
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [preset, setPreset] = useState<DateRangePreset>('allTime');
  
  // Tour selection filter state
  const [selectedTours, setSelectedTours] = useState<Set<number>>(new Set());

  // Filter tours by selection
  const filteredToursData = useMemo(() => {
    return toursData.filter(td => selectedTours.has(td.tour.id));
  }, [toursData, selectedTours]);

  useEffect(() => {
    const fetchData = async () => {
      if (!token || !agencyId) {
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const tours = await establishmentService.getAgencyTours(agencyId);
        const detailed = await Promise.all(
          tours.map(async (tour) => {
            const [reservations, reviewSummary] = await Promise.all([
              reservationService.getTourReservations(tour.id, token).catch(() => []),
              reviewService.getTourReviewsSummary(tour.id).catch(() => null),
            ]);

            return {
              tour,
              reservations,
              reviews: reviewSummary ?? null,
            };
          })
        );

        // Fetch all reviews from all tours for verified/unverified charts
        const allReviewsList: Review[] = [];
        await Promise.all(
          tours.map(async (tour) => {
            try {
              let page = 1;
              const pageSize = 100; // API maximum
              let hasMore = true;

              while (hasMore) {
                const reviewsResponse = await reviewService.getTourReviews(
                  tour.id,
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
              console.warn(`Error loading reviews for tour ${tour.id}:`, err);
            }
          })
        );

        setToursData(detailed);
        setAllReviews(allReviewsList);
        
        // Initialize selected tours with all tour IDs
        setSelectedTours(new Set(detailed.map(t => t.tour.id)));
      } catch (err) {
        console.error('Error loading statistics', err);
        setError(
          err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [agencyId, token]);

  // Get all reservations without filters for data collection
  const allReservationsRaw = useMemo(
    () => filteredToursData.flatMap((tour) => tour.reservations),
    [filteredToursData]
  );

  // Filter reservations by date range
  const allReservations = useMemo(
    () => filterByDateRange(allReservationsRaw, dateRange),
    [allReservationsRaw, dateRange]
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
    return filterByDateRange(allReservationsRaw, comparisonPeriod);
  }, [allReservationsRaw, dateRange]);

  // Current period metrics
  const confirmed = useMemo(
    () => allReservations.filter((res) => res.status === 'confirmed'),
    [allReservations]
  );
  const cancelled = useMemo(
    () => allReservations.filter((res) => res.status === 'cancelled'),
    [allReservations]
  );

  const totalAttendees = useMemo(
    () => allReservations.reduce((sum, res) => sum + (res.attendees || 0), 0),
    [allReservations]
  );

  // Comparison period metrics
  const comparisonAttendees = useMemo(
    () => comparisonReservations.reduce((sum, res) => sum + (res.attendees || 0), 0),
    [comparisonReservations]
  );

  // Period-over-period trends
  const reservationsTrend = useMemo(
    () => calculatePeriodComparison(allReservations.length, comparisonReservations.length),
    [allReservations.length, comparisonReservations.length]
  );
  const attendeesTrend = useMemo(
    () => calculatePeriodComparison(totalAttendees, comparisonAttendees),
    [totalAttendees, comparisonAttendees]
  );

  // Advanced metrics
  const peakHour = useMemo(() => findPeakHour(allReservations), [allReservations]);
  const peakDay = useMemo(() => findPeakDay(allReservations), [allReservations]);
  const cancellationRate = useMemo(
    () => calculateCancellationRate(allReservations),
    [allReservations]
  );
  const prevCancellationRate = useMemo(
    () => calculateCancellationRate(comparisonReservations),
    [comparisonReservations]
  );

  const bookingHeatmap = useMemo(() => {
    const counter: Record<number, Record<number, number>> = {};
    allReservations.forEach((res) => {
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
  }, [allReservations]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { confirmed: number; cancelled: number; total: number }
    >();

    allReservations.forEach((res) => {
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
  }, [allReservations]);

  const aggregatedRatings = useMemo(() => aggregateRatings(filteredToursData), [filteredToursData]);

  const topTours = useMemo(() => {
    return filteredToursData
      .map((item) => {
        // Filter reservations by date range
        const filteredRes = filterByDateRange(item.reservations, dateRange);
        return {
          name: item.tour.title || `Tour ${item.tour.id}`,
          confirmed: filteredRes.filter((r) => r.status === 'confirmed').length,
          cancelled: filteredRes.filter((r) => r.status === 'cancelled').length,
          bookings: filteredRes.length,
          rating: item.reviews?.average_rating ?? 0,
        };
      })
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 8);
  }, [filteredToursData, dateRange]);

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
    if (!allReservations.length) return undefined;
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
  }, [allReservations.length, confirmed.length, cancelled.length]);

  const topToursOption = useMemo<EChartsOption | undefined>(() => {
    if (!topTours.length) return undefined;
    return {
      color: ['#22c55e', '#ef4444'],
      tooltip: { 
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      grid: { left: 120, right: 20, bottom: 20, top: 10 },
      xAxis: { type: 'value', name: 'Reservas' },
      yAxis: {
        type: 'category',
        data: topTours.map((t) => t.name),
        inverse: true,
      },
      series: [
        {
          name: 'Confirmadas',
          type: 'bar',
          stack: 'total',
          data: topTours.map((t) => t.confirmed),
          label: { show: true, position: 'insideRight' },
          itemStyle: { borderRadius: [0, 4, 4, 0] },
          animationDelay: (idx: number) => idx * 100,
        },
        {
          name: 'Canceladas',
          type: 'bar',
          stack: 'total',
          data: topTours.map((t) => t.cancelled),
          label: { show: true, position: 'right' },
          animationDelay: (idx: number) => idx * 100 + 50,
        },
      ],
      animationEasing: 'cubicOut',
    };
  }, [topTours]);

  const dayOfWeekOption = useMemo<EChartsOption | undefined>(() => {
    if (!allReservations.length) return undefined;
    const counts = Array(7).fill(0);
    allReservations.forEach((res) => {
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
          animationDelay: (idx: number) => idx * 100,
        },
      ],
      animationEasing: 'elasticOut',
    };
  }, [allReservations]);

  const heatmapOption = useMemo(() => {
    if (!allReservations.length) return undefined;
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
          color: ['#dcfce7', '#10b981', '#047857'],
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
  }, [allReservations.length, bookingHeatmap]);

  // Chart: Rating comparativo verificadas vs no verificadas por tour
  const verifiedRatingsByTourOption = useMemo<EChartsOption | undefined>(() => {
    const data = filteredToursData
      .filter((item) => (item.reviews?.total_reviews_count ?? 0) > 0)
      .map((item) => ({
        name: item.tour.title || `Tour ${item.tour.id}`,
        verifiedAvg: item.reviews?.verified_average_rating ?? 0,
        unverifiedAvg: item.reviews?.unverified_average_rating ?? 0,
      }))
      .sort((a, b) => (b.verifiedAvg + b.unverifiedAvg) - (a.verifiedAvg + a.unverifiedAvg));

    if (data.length === 0) return undefined;

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          let result = `${params[0].axisValue}<br/>`;
          params.forEach((item: any) => {
            result += `${item.marker} ${item.seriesName}: ⭐ ${item.value.toFixed(2)}<br/>`;
          });
          return result;
        },
      },
      legend: {
        data: ['Verificadas', 'No Verificadas'],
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
        max: 5,
      },
      yAxis: {
        type: 'category',
        data: data.map((d) => d.name),
        axisLabel: {
          overflow: 'truncate',
          width: 150,
        },
      },
      series: [
        {
          name: 'Verificadas',
          type: 'bar',
          data: data.map((d) => d.verifiedAvg),
          itemStyle: {
            color: '#eab308',
            borderRadius: [0, 8, 8, 0],
          },
          label: {
            show: true,
            position: 'right',
            formatter: (params: any) => params.value > 0 ? `⭐ ${params.value.toFixed(2)}` : '',
          },
        },
        {
          name: 'No Verificadas',
          type: 'bar',
          data: data.map((d) => d.unverifiedAvg),
          itemStyle: {
            color: '#9ca3af',
            borderRadius: [0, 8, 8, 0],
          },
          label: {
            show: true,
            position: 'right',
            formatter: (params: any) => params.value > 0 ? `${params.value.toFixed(2)}` : '',
          },
        },
      ],
      animationEasing: 'cubicOut',
      animationDuration: 1000,
    };
  }, [filteredToursData]);

  // Chart: Distribución de pasajeros
  const guestDistributionOption = useMemo<EChartsOption | undefined>(() => {
    if (allReservations.length === 0) return undefined;

    const distribution: Record<number, number> = {};
    allReservations.forEach((res) => {
      const attendees = res.attendees || 0;
      distribution[attendees] = (distribution[attendees] || 0) + 1;
    });

    const sortedKeys = Object.keys(distribution)
      .map(Number)
      .sort((a, b) => a - b)
      .slice(0, 15); // Limitar a 15 categorías más comunes

    return {
      color: ['#06b6d4'],
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const p = params[0];
          return `${p.axisValue} pasajeros<br/>${p.marker}${p.value} reservas`;
        },
      },
      grid: { left: 60, right: 30, bottom: 60, top: 40 },
      xAxis: {
        type: 'category',
        data: sortedKeys.map((k) => `${k}`),
        name: 'Número de Pasajeros',
        nameLocation: 'middle',
        nameGap: 45,
        axisLabel: { fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        name: 'Cantidad de Reservas',
        nameTextStyle: { fontSize: 12 },
      },
      series: [
        {
          type: 'bar',
          data: sortedKeys.map((k) => distribution[k]),
          label: { show: true, position: 'top' },
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
          },
          animationDelay: (idx: number) => idx * 50,
        },
      ],
      animationEasing: 'elasticOut',
    };
  }, [allReservations]);

  // Chart: Ingresos por tour
  const revenueByTourOption = useMemo<EChartsOption | undefined>(() => {
    const tourRevenue = filteredToursData
      .map((item) => {
        const filteredRes = filterByDateRange(item.reservations, dateRange);
        const confirmedRes = filteredRes.filter((r) => r.status === 'confirmed');
        const totalPassengers = confirmedRes.reduce((sum, r) => sum + (r.attendees || 0), 0);
        const revenue = (item.tour.price || 0) * totalPassengers;
        return {
          name: item.tour.title || `Tour ${item.tour.id}`,
          revenue,
          passengers: totalPassengers,
          price: item.tour.price || 0,
        };
      })
      .filter((item) => item.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10); // Top 10 tours por ingresos

    if (tourRevenue.length === 0) return undefined;

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const idx = params[0].dataIndex;
          const tour = tourRevenue[idx];
          return `${params[0].axisValue}<br/>` +
            `${params[0].marker}Ingresos: $${tour.revenue.toLocaleString()}<br/>` +
            `Pasajeros: ${tour.passengers}<br/>` +
            `Precio unitario: $${tour.price.toLocaleString()}`;
        },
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
        name: 'Ingresos ($)',
        nameLocation: 'middle',
        nameGap: 35,
        axisLabel: {
          formatter: (value: number) => `$${(value / 1000).toFixed(0)}k`,
        },
      },
      yAxis: {
        type: 'category',
        data: tourRevenue.map((t) => t.name),
        axisLabel: {
          overflow: 'truncate',
          width: 150,
        },
      },
      series: [
        {
          type: 'bar',
          data: tourRevenue.map((t) => t.revenue),
          itemStyle: {
            color: '#10b981',
            borderRadius: [0, 8, 8, 0],
          },
          label: {
            show: true,
            position: 'right',
            formatter: (params: any) => `$${(params.value / 1000).toFixed(1)}k`,
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(16, 185, 129, 0.5)',
            },
          },
        },
      ],
      animationEasing: 'cubicOut',
      animationDuration: 1000,
    };
  }, [toursData, dateRange]);

  // Export handlers
  const handleExportReservationsCSV = () => {
    const data = allReservations.map((res) => ({
      Tour: toursData.find(t => t.tour.id === res.tour_id)?.tour.title || `Tour ${res.tour_id}`,
      Fecha: res.reservation_date,
      Hora: res.reservation_time || 'N/A',
      Pasajeros: res.attendees,
      Estado: res.status === 'confirmed' ? 'Confirmada' : 'Cancelada',
      Nombre: `${res.first_name} ${res.last_name}`,
      Email: res.email,
      Teléfono: res.phone,
    }));
    exportToCSV(data, `reservas_agencia_${agencyId}`);
  };

  // Navigation handler
  const navigateToTourStats = (tourId: number) => {
    router.push(`/tour/${tourId}/statistics`);
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">
              Estadísticas de la Agencia de Tours
            </h1>
            <StatisticsGuideButton />
          </div>
          <p className="text-muted-foreground mb-4">
            Análisis completo del rendimiento de todos tus tours y reservas
          </p>
          
          <div className="flex flex-wrap items-center gap-3">
            <DateRangeFilter
              dateRange={dateRange}
              onDateRangeChange={setDateRange}
              preset={preset}
              onPresetChange={setPreset}
            />
            
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <MapPin className="h-4 w-4" />
                  Tours
                  <Badge variant="secondary" className="ml-1">
                    {selectedTours.size}/{toursData.length}
                  </Badge>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="start">
                <div className="space-y-4">
                  <h4 className="font-medium text-sm">Seleccionar Tours</h4>
                  <div className="max-h-[300px] overflow-y-auto space-y-2">
                    {toursData.map((td) => {
                      const isSelected = selectedTours.has(td.tour.id);
                      return (
                        <div
                          key={td.tour.id}
                          className="flex items-center space-x-2 p-2 rounded hover:bg-accent cursor-pointer"
                          onClick={() => {
                            const newSelected = new Set(selectedTours);
                            if (isSelected) {
                              newSelected.delete(td.tour.id);
                            } else {
                              newSelected.add(td.tour.id);
                            }
                            setSelectedTours(newSelected);
                          }}
                        >
                          <Checkbox
                            id={`tour-${td.tour.id}`}
                            checked={isSelected}
                            onCheckedChange={(checked) => {
                              const newSelected = new Set(selectedTours);
                              if (checked) {
                                newSelected.add(td.tour.id);
                              } else {
                                newSelected.delete(td.tour.id);
                              }
                              setSelectedTours(newSelected);
                            }}
                          />
                          <label
                            htmlFor={`tour-${td.tour.id}`}
                            className="text-sm font-medium leading-none cursor-pointer flex-1"
                          >
                            {td.tour.title}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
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
                subtitle={`De ${allReservations.length} totales`}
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
                subtitle={`Promedio ${allReservations.length ? (totalAttendees / allReservations.length).toFixed(1) : 0} por reserva`}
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
                title="Tours Seleccionados"
                value={filteredToursData.length.toString()}
                subtitle={`De ${toursData.length} tours totales`}
                icon={Gauge}
              />

              <MetricCardWithTrend
                title="Rating Promedio Verificadas"
                value={verifiedAverageRating !== null ? verifiedAverageRating.toFixed(2) : 'N/A'}
                subtitle={`${filteredReviews.filter(r => r.is_verified).length} reseñas verificadas`}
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
                subtitle={`${filteredReviews.filter(r => !r.is_verified).length} reseñas no verificadas`}
                icon={Star}
              />

              <MetricCardWithTrend
                title="Reservas Promedio Diario"
                value={(() => {
                  if (allReservations.length === 0) return '0';
                  const uniqueDates = new Set(allReservations.map((r) => r.reservation_date));
                  return (allReservations.length / uniqueDates.size).toFixed(1);
                })()}
                subtitle={`${new Set(allReservations.map((r) => r.reservation_date)).size} días con actividad`}
                icon={Calendar}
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
                value={peakDay ? weekdayNames[peakDay.day] : 'N/D'}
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
                  exportToCSV(data, 'reservas_mensuales_agencia');
                }}
              />
              <ChartCard
                title="Reservas por Día de la Semana"
                description="Patrón semanal de actividad consolidada"
                option={dayOfWeekOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas que graficar"
                height={400}
              />
            </div>
          </div>

          {/* Sección: Rendimiento de Tours */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Rendimiento de Tours</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Tours Más Reservados"
                description="Top 8 tours con mayor demanda"
                option={topToursOption}
                isLoading={loading}
                emptyMessage="Todavía no hay reservas de tours"
                height={400}
                onExportCSV={() => {
                  const data = topTours.map((tour) => ({
                    Tour: tour.name,
                    Confirmadas: tour.confirmed,
                    Canceladas: tour.cancelled,
                    Total: tour.bookings,
                    Rating: tour.rating.toFixed(1),
                  }));
                  exportToCSV(data, 'top_tours');
                }}
              />
              <ChartCard
                title="Estado de las Reservas"
                description="Distribución actual de todos los tours"
                option={statusOption}
                isLoading={loading}
                emptyMessage="Aún no hay reservas para mostrar"
                height={400}
                onExportCSV={() => {
                  const data = [
                    { Estado: 'Confirmadas', Cantidad: confirmed.length },
                    { Estado: 'Canceladas', Cantidad: cancelled.length },
                  ];
                  exportToCSV(data, 'estado_reservas_agencia');
                }}
              />
            </div>
          </div>

          {/* Sección: Análisis Detallado */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Análisis Detallado</h2>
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
                title="Rating por Tour: Verificadas vs No Verificadas"
                description="Comparación de calificaciones según estado de verificación"
                option={verifiedRatingsByTourOption}
                isLoading={loading}
                emptyMessage="Todavía no hay reseñas en los tours"
                height={450}
                onExportCSV={() => {
                  const data = toursData
                    .filter((item) => (item.reviews?.total_reviews_count ?? 0) > 0)
                    .map((item) => ({
                      Tour: item.tour.title || `Tour ${item.tour.id}`,
                      'Rating Verificadas': item.reviews?.verified_average_rating?.toFixed(2) ?? 'N/A',
                      'Rating No Verificadas': item.reviews?.unverified_average_rating?.toFixed(2) ?? 'N/A',
                    }));
                  exportToCSV(data, 'rating_por_tour_verificadas_vs_no_verificadas');
                }}
              />
            </div>
          </div>

          {/* Sección: Análisis de Pasajeros e Ingresos */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Análisis de Pasajeros e Ingresos</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Distribución de Pasajeros"
                description="Cantidad de reservas por número de pasajeros"
                option={guestDistributionOption}
                isLoading={loading}
                emptyMessage="Todavía no hay reservas"
                height={400}
                onExportCSV={() => {
                  const distribution: Record<number, number> = {};
                  allReservations.forEach((res) => {
                    const attendees = res.attendees || 0;
                    distribution[attendees] = (distribution[attendees] || 0) + 1;
                  });
                  const data = Object.keys(distribution)
                    .map(Number)
                    .sort((a, b) => a - b)
                    .map((attendees) => ({
                      Pasajeros: attendees,
                      Cantidad: distribution[attendees],
                    }));
                  exportToCSV(data, 'distribucion_pasajeros_agencia');
                }}
              />
              <ChartCard
                title="Ingresos por Tour"
                description="Top 10 tours ordenados por ingresos totales"
                option={revenueByTourOption}
                isLoading={loading}
                emptyMessage="Todavía no hay tours con ingresos"
                height={400}
                onExportCSV={() => {
                  const tourRevenue = toursData
                    .map((item) => {
                      const filteredRes = filterByDateRange(item.reservations, dateRange);
                      const confirmedRes = filteredRes.filter((r) => r.status === 'confirmed');
                      const totalPassengers = confirmedRes.reduce((sum, r) => sum + (r.attendees || 0), 0);
                      const revenue = (item.tour.price || 0) * totalPassengers;
                      return {
                        Tour: item.tour.title || `Tour ${item.tour.id}`,
                        Precio: item.tour.price || 0,
                        Pasajeros: totalPassengers,
                        Ingresos: revenue,
                      };
                    })
                    .filter((item) => item.Ingresos > 0)
                    .sort((a, b) => b.Ingresos - a.Ingresos);
                  exportToCSV(tourRevenue, 'ingresos_por_tour_agencia');
                }}
              />
            </div>
          </div>
        </div>

        {/* Estadísticas por Tour */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Estadísticas por Tour</CardTitle>
            <CardDescription>
              Accede a las estadísticas individuales de cada tour
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-32 animate-pulse bg-muted rounded-lg" />
                ))}
              </div>
            ) : toursData.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No hay tours disponibles
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {toursData.map(({ tour, reservations, reviews }) => {
                  const confirmedCount = reservations.filter(r => r.status === 'confirmed').length;
                  const totalAttendees = reservations.reduce((sum, r) => sum + (r.attendees || 0), 0);
                  
                  return (
                    <Card
                      key={tour.id}
                      className="cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] group"
                      onClick={() => navigateToTourStats(tour.id)}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <CardTitle className="text-base line-clamp-2 flex-1">
                            {tour.title}
                          </CardTitle>
                          <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors ml-2 flex-shrink-0" />
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Reservas:</span>
                            <span className="font-medium">{confirmedCount}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Pasajeros:</span>
                            <span className="font-medium">{totalAttendees}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Rating:</span>
                            <span className="font-medium">
                              {reviews?.average_rating 
                                ? `${reviews.average_rating.toFixed(1)} ⭐` 
                                : 'Sin reseñas'}
                            </span>
                          </div>
                          {tour.price && (
                            <div className="flex justify-between pt-2 border-t">
                              <span className="text-muted-foreground">Precio:</span>
                              <span className="font-medium text-green-600">${tour.price}</span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </RouteGuard>
  );
}
