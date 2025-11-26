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
  DollarSign,
  Clock,
  MapPin,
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
import { ownerStatisticsService } from '@/services/ownerStatisticsService';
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
  verifiedAvgRating: number;
  unverifiedAvgRating: number;
  totalReviews: number;
}

export default function CompanyStatisticsPage() {
  const router = useRouter();
  const { token } = useAuth();

  const [establishments, setEstablishments] = useState<EstablishmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Owner-level aggregated statistics (from backend)
  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [totalRestaurantsBackend, setTotalRestaurantsBackend] = useState<number>(0);
  const [totalAgenciesBackend, setTotalAgenciesBackend] = useState<number>(0);
  const [totalReservationsBackend, setTotalReservationsBackend] = useState<number>(0);
  const [totalAttendeesBackend, setTotalAttendeesBackend] = useState<number>(0);
  const [cancelledRateBackend, setCancelledRateBackend] = useState<number>(0);
  const [dailyMean, setDailyMean] = useState<number>(0);
  const [meanRating, setMeanRating] = useState<number>(0);
  const [unverifiedMeanRating, setUnverifiedMeanRating] = useState<number>(0);
  const [maxHour, setMaxHour] = useState<{ hour: number; count: number } | null>(null);
  const [maxEstablishment, setMaxEstablishment] = useState<any>(null);
  const [cancelledAndConfirmed, setCancelledAndConfirmed] = useState<any[]>([]);
  const [punctuationByEstablishment, setPunctuationByEstablishment] = useState<any[]>([]);
  const [dailyAttendees, setDailyAttendees] = useState<any[]>([]);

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
        setOwnerId(ownerData.id);

        // Fetch aggregated statistics from backend
        const stats = await ownerStatisticsService.getAllStatistics(ownerData.id, token);
        
        setTotalRestaurantsBackend(stats.totalRestaurants);
        setTotalAgenciesBackend(stats.totalAgencies);
        setTotalReservationsBackend(stats.totalReservations);
        setTotalAttendeesBackend(stats.totalAttendees);
        setCancelledRateBackend(stats.cancelledRate);
        setDailyMean(stats.dailyMean);
        setMeanRating(stats.meanRating);
        setUnverifiedMeanRating(0); // Se calculará del resumen de reviews individuales
        setMaxHour(stats.maxHour);
        setMaxEstablishment(stats.maxEstablishment);
        setCancelledAndConfirmed(stats.cancelledAndConfirmed || []);
        setPunctuationByEstablishment(stats.punctuationByEstablishment || []);
        setDailyAttendees(stats.dailyAttendees || []);

        // Fetch all restaurants and agencies for detailed view
        const [restaurants, agencies] = await Promise.all([
          establishmentService.getOwnerRestaurants(ownerData.id).catch(() => []),
          establishmentService.getOwnerToursAgencies(ownerData.id).catch(() => []),
        ]);

        // Fetch data for each establishment in parallel
        const restaurantDataPromises = restaurants.map(async (restaurant: RestaurantOut) => {
          const [reservations, reviewSummary] = await Promise.all([
            reservationService.getRestaurantReservations(restaurant.id, token).catch(() => []),
            reviewService.getRestaurantReviewsSummary(restaurant.id).catch(() => null),
          ]);

          return {
            id: restaurant.id,
            name: restaurant.title,
            type: 'restaurant' as const,
            reservations,
            avgRating: reviewSummary?.average_rating || 0,
            verifiedAvgRating: reviewSummary?.verified_average_rating || 0,
            unverifiedAvgRating: reviewSummary?.unverified_average_rating || 0,
            totalReviews: reviewSummary?.total_reviews || 0,
          };
        });

        const agencyDataPromises = agencies.map(async (agency: ToursAgencyOut) => {
          const [toursData, reviewSummary] = await Promise.all([
            establishmentService.getAgencyTours(agency.id).catch(() => []),
            reviewService.getTourReviewsSummary(agency.id).catch(() => null),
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
            avgRating: reviewSummary?.average_rating || 0,
            verifiedAvgRating: reviewSummary?.verified_average_rating || 0,
            unverifiedAvgRating: reviewSummary?.unverified_average_rating || 0,
            totalReviews: reviewSummary?.total_reviews || 0,
          };
        });

        const allEstablishments = await Promise.all([
          ...restaurantDataPromises,
          ...agencyDataPromises,
        ]);

        // Calculate verified and unverified mean rating from establishments
        const establishmentsWithVerifiedRating = allEstablishments.filter(
          (est) => est.verifiedAvgRating && est.verifiedAvgRating > 0
        );
        const verifiedRatingSum = establishmentsWithVerifiedRating.reduce(
          (sum, est) => sum + est.verifiedAvgRating,
          0
        );
        const calculatedVerifiedMeanRating = establishmentsWithVerifiedRating.length > 0
          ? verifiedRatingSum / establishmentsWithVerifiedRating.length
          : 0;
        
        const establishmentsWithUnverifiedRating = allEstablishments.filter(
          (est) => est.unverifiedAvgRating && est.unverifiedAvgRating > 0
        );
        const unverifiedRatingSum = establishmentsWithUnverifiedRating.reduce(
          (sum, est) => sum + est.unverifiedAvgRating,
          0
        );
        const calculatedUnverifiedMeanRating = establishmentsWithUnverifiedRating.length > 0
          ? unverifiedRatingSum / establishmentsWithUnverifiedRating.length
          : 0;
        
        // Usar el rating verificado calculado desde establecimientos si es mayor que 0
        if (calculatedVerifiedMeanRating > 0) {
          setMeanRating(calculatedVerifiedMeanRating);
        }
        setUnverifiedMeanRating(calculatedUnverifiedMeanRating);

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

  // Calculate filtered metrics (based on date range and type filter)
  const filteredTotalReservations = reservations.length;
  const filteredConfirmedReservations = reservations.filter((r) => r.status === 'confirmed').length;
  const filteredCancelledReservations = reservations.filter((r) => r.status === 'cancelled').length;
  const filteredTotalGuests = reservations.reduce((sum, r) => {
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

  const reservationsTrend = calculatePeriodComparison(filteredConfirmedReservations, comparisonConfirmed);
  const guestsTrend = calculatePeriodComparison(filteredTotalGuests, comparisonGuests);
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

  // Chart: Verified vs Unverified Ratings by establishment
  const verifiedRatingsByEstablishmentOption: EChartsOption = useMemo(() => {
    const data = filteredEstablishments
      .filter((est) => est.totalReviews > 0)
      .sort((a, b) => (b.verifiedAvgRating + b.unverifiedAvgRating) - (a.verifiedAvgRating + a.unverifiedAvgRating));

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
          width: 100,
        },
      },
      series: [
        {
          name: 'Verificadas',
          type: 'bar',
          data: data.map((d) => d.verifiedAvgRating || 0),
          itemStyle: {
            color: '#eab308',
            borderRadius: [0, 8, 8, 0],
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(234, 179, 8, 0.5)',
            },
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
          data: data.map((d) => d.unverifiedAvgRating || 0),
          itemStyle: {
            color: '#9ca3af',
            borderRadius: [0, 8, 8, 0],
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(156, 163, 175, 0.5)',
            },
          },
          label: {
            show: true,
            position: 'right',
            formatter: (params: any) => params.value > 0 ? `${params.value.toFixed(2)}` : '',
          },
        },
      ],
    };
  }, [filteredEstablishments]);

  // Chart: Peak hours across all establishments
  const peakHoursOption: EChartsOption = useMemo(() => {
    const hourCounts: Record<number, number> = {};
    
    reservations.forEach((res) => {
      const hour = parseInt(res.reservation_time.split(':')[0], 10);
      if (!isNaN(hour)) {
        hourCounts[hour] = (hourCounts[hour] || 0) + (res.attendees || 0);
      }
    });

    const hours = Array.from({ length: 24 }, (_, i) => i);
    const data = hours.map((h) => hourCounts[h] || 0);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line' },
        formatter: (params: any) => {
          const item = params[0];
          return `${String(item.axisValue).padStart(2, '0')}:00<br/>👥 ${item.value} huéspedes`;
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
        type: 'category',
        data: hours.map((h) => `${String(h).padStart(2, '0')}:00`),
        axisLabel: {
          rotate: 45,
          interval: 1,
        },
      },
      yAxis: {
        type: 'value',
        name: 'Huéspedes',
      },
      series: [
        {
          name: 'Huéspedes',
          type: 'line',
          data,
          smooth: true,
          itemStyle: {
            color: '#3b82f6',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(59, 130, 246, 0.3)' },
                { offset: 1, color: 'rgba(59, 130, 246, 0.05)' },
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
      animationDuration: 1500,
    };
  }, [reservations]);

  // Chart: Reservations by day of week
  const dayOfWeekOption: EChartsOption = useMemo(() => {
    const dayCounts: Record<number, { confirmed: number; cancelled: number }> = {};
    
    reservations.forEach((res) => {
      const date = new Date(`${res.reservation_date}T00:00:00`);
      const dayOfWeek = date.getDay(); // 0 = Sunday, 6 = Saturday
      
      if (!dayCounts[dayOfWeek]) {
        dayCounts[dayOfWeek] = { confirmed: 0, cancelled: 0 };
      }
      
      if (res.status === 'confirmed') {
        dayCounts[dayOfWeek].confirmed += 1;
      } else if (res.status === 'cancelled') {
        dayCounts[dayOfWeek].cancelled += 1;
      }
    });

    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const confirmedData = days.map((_, i) => dayCounts[i]?.confirmed || 0);
    const cancelledData = days.map((_, i) => dayCounts[i]?.cancelled || 0);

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
        type: 'category',
        data: days,
      },
      yAxis: {
        type: 'value',
        name: 'Reservas',
      },
      series: [
        {
          name: 'Confirmadas',
          type: 'bar',
          data: confirmedData,
          itemStyle: {
            color: '#10b981',
            borderRadius: [4, 4, 0, 0],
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
          data: cancelledData,
          itemStyle: {
            color: '#ef4444',
            borderRadius: [4, 4, 0, 0],
          },
          animationDelay: (idx: number) => idx * 50 + 100,
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [reservations]);

  // Chart: Guest distribution (removed funnel chart)
  const guestDistributionOption: EChartsOption = useMemo(() => {
    const guestCounts: Record<number, number> = {};
    
    reservations.forEach((res) => {
      const guests = res.attendees || 0;
      if (guests > 0) {
        guestCounts[guests] = (guestCounts[guests] || 0) + 1;
      }
    });

    const sortedData = Object.entries(guestCounts)
      .sort(([a], [b]) => Number(a) - Number(b))
      .slice(0, 20); // Top 20 guest sizes

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '10%',
        top: '10%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: sortedData.map(([guests]) => `${guests} personas`),
        axisLabel: {
          rotate: 45,
          overflow: 'truncate',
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
          data: sortedData.map(([, count]) => count),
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
      animationDuration: 1000,
    };
  }, [reservations]);

  // Chart: Monthly Revenue Trend (Reservations Evolution)
  const monthlyRevenueOption: EChartsOption | undefined = useMemo(() => {
    if (reservations.length === 0) return undefined;

    // Agrupar reservas por mes
    const monthlyData = new Map<string, { confirmed: number; cancelled: number; total: number; attendees: number }>();
    
    reservations.forEach((res) => {
      const monthKey = toMonthKey(res.reservation_date);
      if (!monthlyData.has(monthKey)) {
        monthlyData.set(monthKey, { confirmed: 0, cancelled: 0, total: 0, attendees: 0 });
      }
      const bucket = monthlyData.get(monthKey)!;
      bucket.total += 1;
      bucket.attendees += res.attendees || 0;
      
      if (res.status === 'confirmed') {
        bucket.confirmed += 1;
      } else if (res.status === 'cancelled') {
        bucket.cancelled += 1;
      }
    });

    const sortedMonths = Array.from(monthlyData.keys()).sort();
    
    if (sortedMonths.length === 0) return undefined;

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'cross',
          label: { backgroundColor: '#6a7985' }
        },
        formatter: (params: any) => {
          const month = params[0].axisValue;
          const data = monthlyData.get(sortedMonths[params[0].dataIndex])!;
          return `${month}<br/>` +
            `Confirmadas: ${data.confirmed}<br/>` +
            `Canceladas: ${data.cancelled}<br/>` +
            `Total: ${data.total}<br/>` +
            `Asistentes: ${data.attendees}`;
        },
      },
      legend: {
        data: ['Confirmadas', 'Canceladas', 'Total Asistentes'],
        bottom: 0,
      },
      grid: {
        left: 50,
        right: 50,
        bottom: 60,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: sortedMonths.map(toMonthLabel),
        boundaryGap: false,
      },
      yAxis: [
        {
          type: 'value',
          name: 'Reservas',
          position: 'left',
        },
        {
          type: 'value',
          name: 'Asistentes',
          position: 'right',
        },
      ],
      series: [
        {
          name: 'Confirmadas',
          type: 'line',
          smooth: true,
          data: sortedMonths.map(month => monthlyData.get(month)!.confirmed),
          itemStyle: { color: '#10b981' },
          areaStyle: { opacity: 0.3 },
          emphasis: { focus: 'series' },
        },
        {
          name: 'Canceladas',
          type: 'line',
          smooth: true,
          data: sortedMonths.map(month => monthlyData.get(month)!.cancelled),
          itemStyle: { color: '#ef4444' },
          areaStyle: { opacity: 0.2 },
          emphasis: { focus: 'series' },
        },
        {
          name: 'Total Asistentes',
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          data: sortedMonths.map(month => monthlyData.get(month)!.attendees),
          itemStyle: { color: '#3b82f6' },
          lineStyle: { type: 'dashed' },
          emphasis: { focus: 'series' },
        },
      ],
      animationEasing: 'cubicOut',
      animationDuration: 1500,
    };
  }, [reservations]);

  // Chart: Average Attendees by Establishment Type
  const averageAttendeesByTypeOption: EChartsOption | undefined = useMemo(() => {
    if (filteredEstablishments.length === 0) return undefined;

    const typeData = filteredEstablishments.reduce((acc, est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      const totalAttendees = estReservations.reduce((sum, r) => sum + (r.attendees || 0), 0);
      const reservationCount = estReservations.length;
      
      const type = est.type === 'restaurant' ? 'Restaurantes' : 'Agencias de Tours';
      
      if (!acc[type]) {
        acc[type] = { totalAttendees: 0, totalReservations: 0 };
      }
      
      acc[type].totalAttendees += totalAttendees;
      acc[type].totalReservations += reservationCount;
      
      return acc;
    }, {} as Record<string, { totalAttendees: number; totalReservations: number }>);

    const data = Object.entries(typeData).map(([type, stats]) => ({
      type,
      average: stats.totalReservations > 0 ? stats.totalAttendees / stats.totalReservations : 0,
      total: stats.totalAttendees,
    }));

    if (data.length === 0) return undefined;

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const item = params[0];
          const dataItem = data[item.dataIndex];
          return `${item.axisValue}<br/>${item.marker} Promedio: ${item.value.toFixed(1)} personas<br/>Total: ${dataItem.total.toLocaleString()} asistentes`;
        },
      },
      grid: {
        left: 50,
        right: 20,
        bottom: 60,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: data.map(d => d.type),
      },
      yAxis: {
        type: 'value',
        name: 'Promedio',
      },
      series: [
        {
          name: 'Promedio de Asistentes',
          type: 'bar',
          data: data.map(d => d.average),
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#8b5cf6' },
                { offset: 1, color: '#6d28d9' },
              ],
            },
            borderRadius: [8, 8, 0, 0],
          },
          label: {
            show: true,
            position: 'top',
            formatter: (params: any) => `${params.value.toFixed(1)} personas`,
            color: '#8b5cf6',
            fontWeight: 'bold',
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 15,
              shadowColor: 'rgba(139, 92, 246, 0.6)',
            },
          },
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [filteredEstablishments, dateRange]);

  // Chart: Cancelled and Confirmed by Establishment
  const cancelledConfirmedByEstablishmentOption: EChartsOption | undefined = useMemo(() => {
    if (!cancelledAndConfirmed || cancelledAndConfirmed.length === 0) return undefined;

    const sortedData = [...cancelledAndConfirmed].sort((a, b) => b.total - a.total);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
        },
        formatter: (params: any) => {
          let result = `${params[0].axisValue}<br/>`;
          params.forEach((item: any) => {
            result += `${item.marker} ${item.seriesName}: ${item.value}<br/>`;
          });
          const total = params.reduce((sum: number, item: any) => sum + item.value, 0);
          result += `Total: ${total}`;
          return result;
        },
      },
      legend: {
        data: ['Confirmadas', 'Canceladas'],
        bottom: 0,
      },
      grid: {
        left: 50,
        right: 20,
        bottom: 60,
        top: 40,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: sortedData.map((item) => item.establishment_name),
        axisLabel: {
          interval: 0,
          rotate: 45,
          overflow: 'truncate',
          width: 80,
        },
      },
      yAxis: {
        type: 'value',
        name: 'Reservas',
      },
      series: [
        {
          name: 'Confirmadas',
          type: 'bar',
          stack: 'total',
          data: sortedData.map((item) => item.confirmed),
          itemStyle: {
            color: '#10b981',
          },
          emphasis: {
            focus: 'series',
          },
        },
        {
          name: 'Canceladas',
          type: 'bar',
          stack: 'total',
          data: sortedData.map((item) => item.cancelled),
          itemStyle: {
            color: '#ef4444',
          },
          emphasis: {
            focus: 'series',
          },
        },
      ],
      animationEasing: 'cubicOut',
      animationDuration: 1000,
    };
  }, [cancelledAndConfirmed]);

  // Chart: Enhanced Punctuation by Establishment
  const enhancedPunctuationByEstablishmentOption: EChartsOption | undefined = useMemo(() => {
    // Intentar usar datos del backend primero
    let sortedData: any[] = [];
    
    if (punctuationByEstablishment && punctuationByEstablishment.length > 0) {
      sortedData = [...punctuationByEstablishment]
        .filter((item) => item.total_reviews > 0)
        .sort((a, b) => b.average_rating - a.average_rating);
    } else if (filteredEstablishments.length > 0) {
      // Fallback: usar datos de establecimientos locales
      sortedData = filteredEstablishments
        .filter((est) => est.totalReviews > 0)
        .map((est) => ({
          establishment_name: est.name,
          average_rating: est.avgRating,
          total_reviews: est.totalReviews,
        }))
        .sort((a, b) => b.average_rating - a.average_rating);
    }
    
    if (sortedData.length === 0) return undefined;

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
        },
        formatter: (params: any) => {
          const item = params[0];
          const dataItem = sortedData[item.dataIndex];
          return `${item.axisValue}<br/>⭐ Rating: ${item.value.toFixed(2)}<br/>📝 Reseñas: ${dataItem.total_reviews}`;
        },
      },
      grid: {
        left: 50,
        right: 20,
        bottom: 80,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: sortedData.map((item) => item.establishment_name),
        axisLabel: {
          interval: 0,
          rotate: 45,
          overflow: 'truncate',
          width: 100,
        },
      },
      yAxis: {
        type: 'value',
        max: 5,
        name: 'Rating',
      },
      series: [
        {
          name: 'Rating',
          type: 'bar',
          data: sortedData.map((item) => item.average_rating),
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#fbbf24' },
                { offset: 1, color: '#f59e0b' },
              ],
            },
            borderRadius: [8, 8, 0, 0],
          },
          label: {
            show: true,
            position: 'top',
            formatter: (params: any) => `⭐ ${params.value.toFixed(2)}`,
            color: '#fbbf24',
            fontWeight: 'bold',
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 15,
              shadowColor: 'rgba(251, 191, 36, 0.6)',
            },
          },
          animationDelay: (idx: number) => idx * 50,
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [punctuationByEstablishment]);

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
        'rating promedio': (est.avgRating || 0).toFixed(2),
        'total reseñas': est.totalReviews || 0,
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
          <MetricSkeleton count={9} />
        ) : error ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-center text-destructive">{error}</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Métricas Principales */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCardWithTrend
                title="Reservas Confirmadas"
                value={filteredConfirmedReservations.toLocaleString()}
                subtitle={`De ${filteredTotalReservations} totales`}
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
                title="Asistentes Totales"
                value={filteredTotalGuests.toLocaleString()}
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
                title="Rating Promedio (Verificadas)"
                value={(meanRating || 0).toFixed(2)}
                subtitle="Solo reseñas verificadas"
                icon={Star}
                iconColor="text-yellow-400 fill-yellow-400"
              />
              <MetricCardWithTrend
                title="Rating Promedio (No Verificadas)"
                value={(unverifiedMeanRating || 0).toFixed(2)}
                subtitle="Solo reseñas no verificadas"
                icon={Star}
                iconColor="text-gray-400 fill-gray-400"
              />
            </div>

            {/* Métricas Secundarias */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCardWithTrend
                title="Tasa de Cancelación"
                value={`${cancellationRate.toFixed(1)}%`}
                subtitle={`${filteredCancelledReservations} canceladas`}
                icon={TrendingDown}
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
                title="Promedio Diario de Reservas"
                value={(() => {
                  if (reservations.length === 0) return '0';
                  const uniqueDates = new Set(reservations.map((r) => r.reservation_date));
                  return (reservations.length / uniqueDates.size).toFixed(1);
                })()}
                subtitle={`${new Set(reservations.map((r) => r.reservation_date)).size} días con actividad`}
                icon={Calendar}
              />
              <MetricCardWithTrend
                title="Total de Reseñas"
                value={(() => {
                  const totalReviews = filteredEstablishments.reduce(
                    (sum, est) => sum + (est.totalReviews || 0),
                    0
                  );
                  return totalReviews.toLocaleString();
                })()}
                subtitle={`En ${filteredEstablishments.filter(e => e.totalReviews > 0).length} establecimientos`}
                icon={Star}
                iconColor="text-blue-500 fill-blue-500"
              />
              <MetricCardWithTrend
                title="Hora Pico"
                value={(() => {
                  const hourCounts: Record<number, number> = {};
                  reservations.forEach((res) => {
                    const hour = parseInt(res.reservation_time.split(':')[0], 10);
                    if (!isNaN(hour)) {
                      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
                    }
                  });
                  const peakHour = Object.entries(hourCounts).sort(([, a], [, b]) => b - a)[0];
                  return peakHour ? `${String(peakHour[0]).padStart(2, '0')}:00` : 'N/A';
                })()}
                subtitle={(() => {
                  const hourCounts: Record<number, number> = {};
                  reservations.forEach((res) => {
                    const hour = parseInt(res.reservation_time.split(':')[0], 10);
                    if (!isNaN(hour)) {
                      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
                    }
                  });
                  const peakCount = Math.max(...Object.values(hourCounts));
                  return peakCount > 0 ? `${peakCount} reservas` : 'Sin datos';
                })()}
                icon={Clock}
              />
            </div>

            {/* Tarjeta Destacada: Mejor Establecimiento */}
            {maxEstablishment && maxEstablishment.rating > 0 && (
              <Card className="border-2 border-yellow-400 bg-gradient-to-br from-yellow-50 to-amber-50 dark:from-yellow-950/20 dark:to-amber-950/20 shadow-lg">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-yellow-400 text-2xl">
                        🏆
                      </div>
                      <div>
                        <CardTitle className="text-xl">Mejor Establecimiento</CardTitle>
                        <CardDescription>Destacado por su excelente puntuación</CardDescription>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-3xl font-bold text-yellow-600">
                        <Star className="h-8 w-8 fill-yellow-400 text-yellow-400" />
                        {maxEstablishment.rating.toFixed(2)}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {maxEstablishment.establishment_type === 'restaurant' ? 'Restaurante' : 'Agencia de Tours'}
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg bg-white/60 p-4 dark:bg-black/20">
                    <h3 className="text-2xl font-bold text-foreground">
                      {maxEstablishment.establishment_name}
                    </h3>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Este establecimiento ha obtenido la puntuación más alta entre todos tus negocios.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            <ChartCard
              title="Tendencia Mensual Comparada"
              description="Evolución de reservas confirmadas por establecimiento"
              option={monthlyTrendOption}
              height={450}
            />

            <ChartCard
              title="Rating por Establecimiento: Verificadas vs No Verificadas"
              description="Comparación de calificaciones según estado de verificación"
              option={verifiedRatingsByEstablishmentOption}
              height={450}
              onExportCSV={() => {
                const data = filteredEstablishments
                  .filter((est) => est.totalReviews > 0)
                  .map((est) => ({
                    establecimiento: est.name,
                    'rating verificadas': (est.verifiedAvgRating || 0).toFixed(2),
                    'rating no verificadas': (est.unverifiedAvgRating || 0).toFixed(2),
                    'total reseñas': est.totalReviews || 0,
                  }));
                exportToCSV(data, 'rating_verificadas_vs_no_verificadas');
              }}
            />

            {/* Nuevos Gráficos con Datos del Backend */}
            {monthlyRevenueOption && (
              <ChartCard
                title="Evolución Mensual de Reservas y Asistentes"
                description="Tendencia de reservas confirmadas, canceladas y total de asistentes por mes"
                option={monthlyRevenueOption}
                height={400}
                onExportCSV={() => {
                  const monthlyData = new Map<string, { confirmed: number; cancelled: number; total: number; attendees: number }>();
                  
                  reservations.forEach((res) => {
                    const monthKey = toMonthKey(res.reservation_date);
                    if (!monthlyData.has(monthKey)) {
                      monthlyData.set(monthKey, { confirmed: 0, cancelled: 0, total: 0, attendees: 0 });
                    }
                    const bucket = monthlyData.get(monthKey)!;
                    bucket.total += 1;
                    bucket.attendees += res.attendees || 0;
                    
                    if (res.status === 'confirmed') {
                      bucket.confirmed += 1;
                    } else if (res.status === 'cancelled') {
                      bucket.cancelled += 1;
                    }
                  });

                  const data = Array.from(monthlyData.entries())
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([month, stats]) => ({
                      mes: toMonthLabel(month),
                      confirmadas: stats.confirmed,
                      canceladas: stats.cancelled,
                      total: stats.total,
                      asistentes: stats.attendees,
                    }));
                  
                  exportToCSV(data, 'evolucion_mensual_reservas');
                }}
              />
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {cancelledConfirmedByEstablishmentOption && (
                <ChartCard
                  title="Reservas por Establecimiento"
                  description="Confirmadas vs Canceladas en cada establecimiento"
                  option={cancelledConfirmedByEstablishmentOption}
                  height={400}
                  onExportCSV={() => {
                    const data = cancelledAndConfirmed.map((item) => ({
                      establecimiento: item.establishment_name,
                      tipo: item.establishment_type === 'restaurant' ? 'Restaurante' : 'Agencia',
                      confirmadas: item.confirmed,
                      canceladas: item.cancelled,
                      total: item.total,
                    }));
                    exportToCSV(data, 'reservas_confirmadas_canceladas');
                  }}
                />
              )}

              {averageAttendeesByTypeOption && (
                <ChartCard
                  title="Promedio de Asistentes por Tipo"
                  description="Comparación del promedio de personas por reserva"
                  option={averageAttendeesByTypeOption}
                  height={400}
                  onExportCSV={() => {
                    const typeData = filteredEstablishments.reduce((acc, est) => {
                      const estReservations = filterByDateRange(est.reservations, dateRange);
                      const totalAttendees = estReservations.reduce((sum, r) => sum + (r.attendees || 0), 0);
                      const reservationCount = estReservations.length;
                      
                      const type = est.type === 'restaurant' ? 'Restaurantes' : 'Agencias de Tours';
                      
                      if (!acc[type]) {
                        acc[type] = { totalAttendees: 0, totalReservations: 0 };
                      }
                      
                      acc[type].totalAttendees += totalAttendees;
                      acc[type].totalReservations += reservationCount;
                      
                      return acc;
                    }, {} as Record<string, { totalAttendees: number; totalReservations: number }>);

                    const data = Object.entries(typeData).map(([type, stats]) => ({
                      tipo: type,
                      'promedio asistentes': stats.totalReservations > 0 
                        ? (stats.totalAttendees / stats.totalReservations).toFixed(1) 
                        : '0',
                      'total asistentes': stats.totalAttendees,
                      'total reservas': stats.totalReservations,
                    }));
                    
                    exportToCSV(data, 'promedio_asistentes_por_tipo');
                  }}
                />
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {enhancedPunctuationByEstablishmentOption && (
                <ChartCard
                  title="Rating General por Establecimiento"
                  description="Todas las reseñas ordenadas de mayor a menor puntuación"
                  option={enhancedPunctuationByEstablishmentOption}
                  height={400}
                  onExportCSV={() => {
                    let data: any[] = [];
                    
                    if (punctuationByEstablishment && punctuationByEstablishment.length > 0) {
                      data = punctuationByEstablishment
                        .filter((item) => item.total_reviews > 0)
                        .sort((a, b) => b.average_rating - a.average_rating)
                        .map((item) => ({
                          establecimiento: item.establishment_name,
                          tipo: item.establishment_type === 'restaurant' ? 'Restaurante' : 'Agencia',
                          rating: item.average_rating.toFixed(2),
                          'total reseñas': item.total_reviews,
                        }));
                    } else {
                      data = filteredEstablishments
                        .filter((est) => est.totalReviews > 0)
                        .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0))
                        .map((est) => ({
                          establecimiento: est.name,
                          tipo: est.type === 'restaurant' ? 'Restaurante' : 'Agencia',
                          rating: (est.avgRating || 0).toFixed(2),
                          'total reseñas': est.totalReviews || 0,
                        }));
                    }
                    
                    exportToCSV(data, 'rating_por_establecimiento');
                  }}
                />
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Horas Pico"
                description="Distribución de huéspedes por hora del día"
                option={peakHoursOption}
                height={400}
                onExportCSV={() => {
                  const hourCounts: Record<number, number> = {};
                  reservations.forEach((res) => {
                    const hour = parseInt(res.reservation_time.split(':')[0], 10);
                    if (!isNaN(hour)) {
                      hourCounts[hour] = (hourCounts[hour] || 0) + (res.attendees || 0);
                    }
                  });
                  const data = Array.from({ length: 24 }, (_, i) => ({
                    hora: `${String(i).padStart(2, '0')}:00`,
                    huéspedes: hourCounts[i] || 0,
                  }));
                  exportToCSV(data, 'horas_pico');
                }}
              />

              <ChartCard
                title="Reservas por Día de la Semana"
                description="Patrón semanal de reservas confirmadas y canceladas"
                option={dayOfWeekOption}
                height={400}
                onExportCSV={() => {
                  const dayCounts: Record<number, { confirmed: number; cancelled: number }> = {};
                  reservations.forEach((res) => {
                    const date = new Date(`${res.reservation_date}T00:00:00`);
                    const dayOfWeek = date.getDay();
                    if (!dayCounts[dayOfWeek]) {
                      dayCounts[dayOfWeek] = { confirmed: 0, cancelled: 0 };
                    }
                    if (res.status === 'confirmed') {
                      dayCounts[dayOfWeek].confirmed += 1;
                    } else if (res.status === 'cancelled') {
                      dayCounts[dayOfWeek].cancelled += 1;
                    }
                  });
                  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                  const data = days.map((day, i) => ({
                    día: day,
                    confirmadas: dayCounts[i]?.confirmed || 0,
                    canceladas: dayCounts[i]?.cancelled || 0,
                  }));
                  exportToCSV(data, 'reservas_por_dia_semana');
                }}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Distribución de Comensales"
                description="Cantidad de reservas por número de personas"
                option={guestDistributionOption}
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
                      'número de personas': guests,
                      'cantidad de reservas': count,
                    }));
                  exportToCSV(data, 'distribucion_comensales');
                }}
              />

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
            </div>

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
                            <div className="flex flex-col items-end gap-0.5">
                              {/* Verified Rating - Gold Star */}
                              {est.verifiedAvgRating > 0 && (
                                <div className="flex items-center gap-1">
                                  <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                                  <span className="font-semibold text-sm">
                                    {est.verifiedAvgRating.toFixed(2)}
                                  </span>
                                </div>
                              )}
                              {/* Unverified Rating - Gray Star */}
                              {est.unverifiedAvgRating > 0 && (
                                <div className="flex items-center gap-1 opacity-60">
                                  <Star className="h-3 w-3 fill-gray-400 text-gray-400" />
                                  <span className="font-medium text-xs">
                                    {est.unverifiedAvgRating.toFixed(2)}
                                  </span>
                                </div>
                              )}
                              {/* Fallback if no ratings */}
                              {est.verifiedAvgRating === 0 && est.unverifiedAvgRating === 0 && (
                                <span className="font-semibold text-sm text-muted-foreground">N/A</span>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </CardContent>
            </Card>


          </>
        )}
      </div>
    </RouteGuard>
  );
}
