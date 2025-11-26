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
  const [maxHour, setMaxHour] = useState<{ hour: number; count: number } | null>(null);
  const [maxEstablishment, setMaxEstablishment] = useState<any>(null);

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
        setMaxHour(stats.maxHour);
        setMaxEstablishment(stats.maxEstablishment);

        // Fetch all restaurants and agencies for detailed view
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

  // Chart: Reservation status funnel
  const statusFunnelOption: EChartsOption = useMemo(() => {
    const totalReservations = reservations.length;
    const confirmed = reservations.filter((r) => r.status === 'confirmed').length;
    const cancelled = reservations.filter((r) => r.status === 'cancelled').length;
    const pending = totalReservations - confirmed - cancelled;

    return {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          const percentage = ((params.value / totalReservations) * 100).toFixed(1);
          return `${params.name}<br/>${params.value} reservas (${percentage}%)`;
        },
      },
      series: [
        {
          name: 'Estado de Reservas',
          type: 'funnel',
          left: '10%',
          top: 60,
          bottom: 60,
          width: '80%',
          min: 0,
          max: totalReservations,
          minSize: '0%',
          maxSize: '100%',
          sort: 'descending',
          gap: 2,
          label: {
            show: true,
            position: 'inside',
            formatter: (params: any) => {
              const percentage = ((params.value / totalReservations) * 100).toFixed(1);
              return `${params.name}\n${params.value} (${percentage}%)`;
            },
          },
          labelLine: {
            length: 10,
            lineStyle: {
              width: 1,
              type: 'solid',
            },
          },
          itemStyle: {
            borderColor: '#fff',
            borderWidth: 1,
          },
          emphasis: {
            label: {
              fontSize: 16,
            },
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)',
            },
          },
          data: [
            { value: totalReservations, name: 'Total', itemStyle: { color: '#3b82f6' } },
            { value: confirmed, name: 'Confirmadas', itemStyle: { color: '#10b981' } },
            { value: cancelled, name: 'Canceladas', itemStyle: { color: '#ef4444' } },
          ].sort((a, b) => b.value - a.value),
        },
      ],
    };
  }, [reservations]);

  // Chart: Guest distribution
  const guestDistributionOption: EChartsOption = useMemo(() => {
    const guestCounts: Record<number, number> = {};
    
    reservations.forEach((res) => {
      const guests = res.attendees || 0;
      guestCounts[guests] = (guestCounts[guests] || 0) + 1;
    });

    const sortedGuests = Object.keys(guestCounts)
      .map(Number)
      .sort((a, b) => a - b);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const item = params[0];
          return `${item.axisValue} personas<br/>${item.value} reservas`;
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
        data: sortedGuests.map(String),
        name: 'Número de personas',
        nameLocation: 'middle',
        nameGap: 30,
      },
      yAxis: {
        type: 'value',
        name: 'Cantidad de reservas',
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
                title="Total Establecimientos"
                value={((totalRestaurantsBackend || 0) + (totalAgenciesBackend || 0)).toString()}
                subtitle={`${totalRestaurantsBackend || 0} restaurantes, ${totalAgenciesBackend || 0} agencias`}
                icon={Building2}
              />
              <MetricCardWithTrend
                title="Reservas Confirmadas"
                value={filteredConfirmedReservations.toLocaleString()}
                subtitle={`De ${totalReservationsBackend || 0} totales`}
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
                title="Rating Promedio"
                value={(meanRating || 0).toFixed(2)}
                subtitle="Puntuación promedio global"
                icon={Star}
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
                title="Promedio Diario"
                value={(() => {
                  if (reservations.length === 0) return '0';
                  const uniqueDates = new Set(reservations.map((r) => r.reservation_date));
                  return (reservations.length / uniqueDates.size).toFixed(1);
                })()}
                subtitle={`${new Set(reservations.map((r) => r.reservation_date)).size} días con actividad`}
                icon={Calendar}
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
              <MetricCardWithTrend
                title="Mejor Establecimiento"
                value={maxEstablishment?.establishment_name || 'N/A'}
                subtitle={maxEstablishment && maxEstablishment.rating ? `⭐ ${maxEstablishment.rating.toFixed(2)}` : 'Sin datos'}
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
                      rating: (est.avgRating || 0).toFixed(2),
                      'total reseñas': est.totalReviews || 0,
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
                title="Embudo de Estados"
                description="Flujo de estados de reservas"
                option={statusFunnelOption}
                height={400}
              />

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
                            <span className="font-semibold">
                              ⭐ {est.avgRating && est.avgRating > 0 ? est.avgRating.toFixed(2) : 'N/A'}
                            </span>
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
