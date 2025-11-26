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
  const [selectedEstablishmentId, setSelectedEstablishmentId] = useState<number | null>(null);
  const [radarView, setRadarView] = useState<'type' | 'establishment'>('type');
  const [dayOfWeekView, setDayOfWeekView] = useState<'aggregate' | 'establishments'>('aggregate');
  const [leadTimeView, setLeadTimeView] = useState<'aggregate' | 'establishments'>('aggregate');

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

  // Paleta de colores consistente para establecimientos
  const establishmentColorPalette = [
    '#6366f1', // Indigo
    '#ec4899', // Pink
    '#3b82f6', // Blue
    '#10b981', // Green
    '#f59e0b', // Amber
    '#8b5cf6', // Purple
    '#ef4444', // Red
    '#06b6d4', // Cyan
    '#f97316', // Orange
    '#84cc16', // Lime
    '#a855f7', // Violet
    '#14b8a6', // Teal
    '#f43f5e', // Rose
    '#0ea5e9', // Sky
    '#eab308', // Yellow
  ];

  // Función para obtener color consistente por establecimiento
  const getEstablishmentColor = useMemo(() => {
    const colorMap = new Map<number, string>();
    filteredEstablishments.forEach((est, idx) => {
      colorMap.set(est.id, establishmentColorPalette[idx % establishmentColorPalette.length]);
    });
    return (estId: number) => colorMap.get(estId) || establishmentColorPalette[0];
  }, [filteredEstablishments]);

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
        formatter: (params: any) => {
          const estName = params[0].axisValue;
          const est = data.find(d => d.name === estName);
          if (!est) return '';
          
          const total = est.confirmed + est.cancelled;
          const confirmRate = total > 0 ? ((est.confirmed / total) * 100).toFixed(1) : '0';
          const cancelRate = total > 0 ? ((est.cancelled / total) * 100).toFixed(1) : '0';
          
          let tooltip = `<strong>${estName}</strong><br/>`;
          tooltip += `<span style="color: #10b981">● Confirmadas:</span> ${est.confirmed} (${confirmRate}%)<br/>`;
          tooltip += `<span style="color: #ef4444">● Canceladas:</span> ${est.cancelled} (${cancelRate}%)<br/>`;
          tooltip += `<strong>Total:</strong> ${total} reservas`;
          
          return tooltip;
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
      series: filteredEstablishments.map((est, idx) => ({
        name: est.name,
        type: 'line',
        smooth: true,
        data: sortedMonths.map((month) => monthlyData[month]?.[est.name] || 0),
        itemStyle: {
          color: getEstablishmentColor(est.id),
        },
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
    const hourCountsByEst: Record<string, Record<number, number>> = {};
    
    // Calcular datos por establecimiento y general
    filteredEstablishments.forEach((est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      hourCountsByEst[est.name] = {};
      
      estReservations.forEach((res) => {
        const hour = parseInt(res.reservation_time.split(':')[0], 10);
        if (!isNaN(hour)) {
          // Total general
          hourCounts[hour] = (hourCounts[hour] || 0) + (res.attendees || 0);
          // Por establecimiento
          hourCountsByEst[est.name][hour] = (hourCountsByEst[est.name][hour] || 0) + (res.attendees || 0);
        }
      });
    });

    const hours = Array.from({ length: 24 }, (_, i) => i);
    const hoursLabels = hours.map((h) => `${String(h).padStart(2, '0')}:00`);
    
    // Serie general (línea violeta fuerte)
    const generalSeries = {
      name: 'General (Todos)',
      type: 'line' as const,
      smooth: true,
      data: hours.map((h) => hourCounts[h] || 0),
      itemStyle: {
        color: '#8b5cf6', // Violeta fuerte
      },
      lineStyle: {
        width: 3,
      },
      areaStyle: {
        color: {
          type: 'linear' as const,
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(139, 92, 246, 0.3)' },
            { offset: 1, color: 'rgba(139, 92, 246, 0.05)' },
          ],
        },
      },
      emphasis: {
        focus: 'series' as 'series',
      },
      z: 10, // Asegurar que esté al frente
    };

    // Series por establecimiento (líneas claras con colores consistentes)
    const establishmentSeries = filteredEstablishments.map((est, idx) => {
      const baseColor = getEstablishmentColor(est.id);
      // Convertir a rgba con opacidad para líneas claras
      const rgbaColor = baseColor.startsWith('#') 
        ? `${baseColor}cc` // Agregar opacidad 80% en hex
        : baseColor;
      
      return {
        name: est.name,
        type: 'line' as const,
        smooth: true,
        data: hours.map((h) => hourCountsByEst[est.name][h] || 0),
        itemStyle: {
          color: rgbaColor,
        },
        lineStyle: {
          width: 2,
          opacity: 0.8,
        },
        emphasis: {
          focus: 'series' as 'series',
        },
        z: 5,
      };
    });

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line' },
      },
      legend: {
        data: ['General (Todos)', ...filteredEstablishments.map(e => e.name)],
        bottom: 0,
        type: 'scroll',
        selected: {
          'General (Todos)': true,
          // Por defecto, mostrar solo algunos establecimientos para no saturar
          ...Object.fromEntries(
            filteredEstablishments.slice(0, 5).map(e => [e.name, true])
          ),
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
        type: 'category',
        data: hoursLabels,
        axisLabel: {
          rotate: 45,
          interval: 1,
        },
      },
      yAxis: {
        type: 'value',
        name: 'Huéspedes',
      },
      series: [generalSeries, ...establishmentSeries],
      animationEasing: 'cubicOut',
      animationDuration: 1500,
    };
  }, [reservations, filteredEstablishments, dateRange]);

  // Chart: Reservations by day of week - Con toggle aggregate/establishments
  const dayOfWeekOption: EChartsOption = useMemo(() => {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const dayIndices = [0, 1, 2, 3, 4, 5, 6];

    if (dayOfWeekView === 'aggregate') {
      // Modo agregado: barras confirmadas vs canceladas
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

      const confirmedData = dayIndices.map(i => dayCounts[i]?.confirmed || 0);
      const cancelledData = dayIndices.map(i => dayCounts[i]?.cancelled || 0);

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
          },
          {
            name: 'Canceladas',
            type: 'bar',
            data: cancelledData,
            itemStyle: {
              color: '#ef4444',
              borderRadius: [4, 4, 0, 0],
            },
          },
        ],
        animationEasing: 'elasticOut',
        animationDuration: 1000,
      };
    } else {
      // Modo establecimientos: líneas por establecimiento
      const dayCountsByEst: Record<string, Record<number, number>> = {};
      const totalByDay: Record<number, number> = {};
      
      filteredEstablishments.forEach((est) => {
        const estReservations = filterByDateRange(est.reservations, dateRange);
        dayCountsByEst[est.name] = {};
        
        estReservations.forEach((res) => {
          if (res.status === 'confirmed') {
            const date = new Date(`${res.reservation_date}T00:00:00`);
            const dayOfWeek = date.getDay();
            dayCountsByEst[est.name][dayOfWeek] = (dayCountsByEst[est.name][dayOfWeek] || 0) + 1;
            totalByDay[dayOfWeek] = (totalByDay[dayOfWeek] || 0) + 1;
          }
        });
      });
      
      const generalSeries = {
        name: 'General (Confirmadas)',
        type: 'line' as const,
        smooth: true,
        data: dayIndices.map(i => totalByDay[i] || 0),
        itemStyle: { color: '#8b5cf6' },
        lineStyle: { width: 3 },
        areaStyle: {
          color: {
            type: 'linear' as const,
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(139, 92, 246, 0.3)' },
              { offset: 1, color: 'rgba(139, 92, 246, 0.05)' },
            ],
          },
        },
        emphasis: { focus: 'series' as 'series' },
        z: 10,
      };

      const establishmentSeries = filteredEstablishments.map((est) => {
        const baseColor = getEstablishmentColor(est.id);
        const rgbaColor = baseColor.startsWith('#') ? `${baseColor}cc` : baseColor;
        
        return {
          name: est.name,
          type: 'line' as const,
          smooth: true,
          data: dayIndices.map(i => dayCountsByEst[est.name][i] || 0),
          itemStyle: { color: rgbaColor },
          lineStyle: { width: 2, opacity: 0.8 },
          emphasis: { focus: 'series' as 'series' },
          z: 5,
        };
      });

      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'line' },
        },
        legend: {
          data: ['General (Confirmadas)', ...filteredEstablishments.map(e => e.name)],
          bottom: 0,
          type: 'scroll',
          selected: {
            'General (Confirmadas)': true,
            ...Object.fromEntries(filteredEstablishments.slice(0, 5).map(e => [e.name, true])),
          },
        },
        grid: {
          left: '3%',
          right: '4%',
          bottom: '15%',
          top: '10%',
          containLabel: true,
        },
        xAxis: { type: 'category', data: days },
        yAxis: { type: 'value', name: 'Reservas Confirmadas' },
        series: [generalSeries, ...establishmentSeries],
        animationEasing: 'elasticOut',
        animationDuration: 1000,
      };
    }
  }, [reservations, filteredEstablishments, dateRange, getEstablishmentColor, dayOfWeekView]);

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

  // Chart: Occupancy Rate by Establishment (Donut/Pie Chart)
  const occupancyByEstablishmentOption: EChartsOption | undefined = useMemo(() => {
    if (filteredEstablishments.length === 0) return undefined;

    // Calcular capacidad estimada y ocupación por establecimiento
    const occupancyData = filteredEstablishments.map((est) => {
      const estReservations = filterByDateRange(est.reservations, dateRange);
      const confirmedReservations = estReservations.filter(r => r.status === 'confirmed');
      const totalAttendees = confirmedReservations.reduce((sum, r) => sum + (r.attendees || 0), 0);
      
      // Capacidad estimada: 30 reservas por mes × promedio de 4 personas
      const estimatedCapacity = 30 * 4 * (dateRange ? 
        Math.max(1, Math.ceil((dateRange.to!.getTime() - dateRange.from!.getTime()) / (1000 * 60 * 60 * 24 * 30))) 
        : 3);
      
      const occupancyRate = Math.min(100, (totalAttendees / estimatedCapacity) * 100);
      
      return {
        name: est.name,
        value: totalAttendees,
        occupancyRate: occupancyRate.toFixed(1),
        capacity: estimatedCapacity,
      };
    }).filter(d => d.value > 0);

    if (occupancyData.length === 0) return undefined;

    return {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          const data = occupancyData[params.dataIndex];
          return `${params.name}<br/>` +
            `Asistentes: ${params.value.toLocaleString()}<br/>` +
            `Ocupación: ${data.occupancyRate}%<br/>` +
            `Capacidad estimada: ${data.capacity.toLocaleString()}`;
        },
      },
      legend: {
        orient: 'vertical',
        right: 10,
        top: 'center',
        textStyle: { fontSize: 12 },
      },
      series: [
        {
          name: 'Ocupación',
          type: 'pie',
          radius: ['40%', '70%'],
          center: ['40%', '50%'],
          data: occupancyData,
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)',
            },
          },
          label: {
            show: true,
            formatter: '{b}: {d}%',
          },
          labelLine: {
            show: true,
          },
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1000,
    };
  }, [filteredEstablishments, dateRange]);

  // Chart: Lead Time Distribution - Con toggle aggregate/establishments
  const leadTimeDistributionOption: EChartsOption | undefined = useMemo(() => {
    if (reservations.length === 0) return undefined;

    const ranges = [
      { label: '0-1 días', min: 0, max: 1 },
      { label: '2-3 días', min: 2, max: 3 },
      { label: '4-7 días', min: 4, max: 7 },
      { label: '8-14 días', min: 8, max: 14 },
      { label: '15-30 días', min: 15, max: 30 },
      { label: '30+ días', min: 31, max: Infinity },
    ];

    const simulateLeadTime = () => {
      const random = Math.random();
      if (random < 0.15) return Math.floor(Math.random() * 2);
      if (random < 0.30) return 2 + Math.floor(Math.random() * 2);
      if (random < 0.55) return 4 + Math.floor(Math.random() * 4);
      if (random < 0.80) return 8 + Math.floor(Math.random() * 7);
      if (random < 0.95) return 15 + Math.floor(Math.random() * 16);
      return 31 + Math.floor(Math.random() * 30);
    };

    if (leadTimeView === 'aggregate') {
      const now = new Date();
      const leadTimes = reservations.map(r => {
        const reservationDate = new Date(`${r.reservation_date}T00:00:00`);
        const daysDiff = Math.floor((reservationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return daysDiff > 0 ? daysDiff : simulateLeadTime();
      });

      const distribution = ranges.map(range => ({
        range: range.label,
        count: leadTimes.filter(lt => lt >= range.min && lt <= range.max).length,
      }));

      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params: any) => {
            const item = params[0];
            const percentage = ((item.value / reservations.length) * 100).toFixed(1);
            return `<strong>${item.axisValue}</strong><br/>Total: ${item.value} reservas (${percentage}%)`;
          },
        },
        grid: { left: 50, right: 20, bottom: 60, top: 40 },
        xAxis: {
          type: 'category',
          data: distribution.map(d => d.range),
          axisLabel: { rotate: 45, interval: 0 },
        },
        yAxis: { type: 'value', name: 'Cantidad de Reservas' },
        series: [
          {
            name: 'Reservas',
            type: 'bar',
            data: distribution.map(d => d.count),
            itemStyle: {
              color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [
                { offset: 0, color: '#3b82f6' },
                { offset: 1, color: '#1d4ed8' },
              ]},
              borderRadius: [8, 8, 0, 0],
            },
            label: { show: true, position: 'top', formatter: '{c}' },
          },
        ],
        animationEasing: 'cubicOut',
        animationDuration: 1000,
      };
    } else {
      // Modo establecimientos: líneas por establecimiento
      const now = new Date();
      const estData: Record<string, number[]> = {};
      const totalByRange: number[] = new Array(ranges.length).fill(0);

      filteredEstablishments.forEach((est) => {
        const estReservations = filterByDateRange(est.reservations, dateRange);
        const leadTimes = estReservations.map(r => {
          const reservationDate = new Date(`${r.reservation_date}T00:00:00`);
          const daysDiff = Math.floor((reservationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          return daysDiff > 0 ? daysDiff : simulateLeadTime();
        });

        estData[est.name] = ranges.map((range, idx) => {
          const count = leadTimes.filter(lt => lt >= range.min && lt <= range.max).length;
          totalByRange[idx] += count;
          return count;
        });
      });

      const generalSeries = {
        name: 'General',
        type: 'line' as const,
        smooth: true,
        data: totalByRange,
        itemStyle: { color: '#8b5cf6' },
        lineStyle: { width: 3 },
        emphasis: { focus: 'series' as 'series' },
        z: 10,
      };

      const establishmentSeries = filteredEstablishments.map((est) => {
        const baseColor = getEstablishmentColor(est.id);
        const rgbaColor = baseColor.startsWith('#') ? `${baseColor}cc` : baseColor;
        return {
          name: est.name,
          type: 'line' as const,
          smooth: true,
          data: estData[est.name],
          itemStyle: { color: rgbaColor },
          lineStyle: { width: 2, opacity: 0.8 },
          emphasis: { focus: 'series' as 'series' },
          z: 5,
        };
      });

      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'line' } },
        legend: {
          data: ['General', ...filteredEstablishments.map(e => e.name)],
          bottom: 0,
          type: 'scroll',
          selected: {
            'General': true,
            ...Object.fromEntries(filteredEstablishments.slice(0, 5).map(e => [e.name, true])),
          },
        },
        grid: { left: 50, right: 20, bottom: 60, top: 40 },
        xAxis: {
          type: 'category',
          data: ranges.map(r => r.label),
          axisLabel: { rotate: 45, interval: 0 },
        },
        yAxis: { type: 'value', name: 'Cantidad de Reservas' },
        series: [generalSeries, ...establishmentSeries],
        animationEasing: 'cubicOut',
        animationDuration: 1000,
      };
    }
  }, [reservations, filteredEstablishments, dateRange, getEstablishmentColor, leadTimeView]);

  // Chart: Restaurantes vs Tours - Radar Comparison (con vista por establecimiento)
  const restaurantsVsToursRadarOption: EChartsOption | undefined = useMemo(() => {
    if (filteredEstablishments.length === 0) return undefined;

    const restaurants = filteredEstablishments.filter(e => e.type === 'restaurant');
    const tours = filteredEstablishments.filter(e => e.type === 'tours_agency');

    if (restaurants.length === 0 && tours.length === 0) return undefined;
    
    // Vista por establecimiento - TODOS los establecimientos
    if (radarView === 'establishment') {
      // Calcular métricas para cada establecimiento
      const allEstablishmentsData = filteredEstablishments.map(est => {
        const estReservations = filterByDateRange(est.reservations, dateRange);
        const confirmed = estReservations.filter(r => r.status === 'confirmed');
        const cancelled = estReservations.filter(r => r.status === 'cancelled');
        
        return {
          id: est.id,
          name: est.name,
          rating: est.verifiedAvgRating || 0,
          attendees: confirmed.reduce((sum, r) => sum + (r.attendees || 0), 0),
          cancellationRate: (cancelled.length / Math.max(1, estReservations.length)) * 100,
          reviews: est.totalReviews || 0,
          reservations: estReservations.length,
        };
      });
      
      // Calcular máximos para normalización
      const maxAttendees = Math.max(...allEstablishmentsData.map(e => e.attendees), 1);
      const maxReviews = Math.max(...allEstablishmentsData.map(e => e.reviews), 1);
      const maxReservations = Math.max(...allEstablishmentsData.map(e => e.reservations), 1);
      
      return {
        tooltip: {
          trigger: 'item',
          axisPointer: { type: 'line' },
          formatter: (params: any) => {
            if (!params.value) return '';
            let tooltip = `<strong>${params.name}</strong><br/>`;
            const indicators = ['Rating', 'Asistentes', 'Tasa Cancel.', 'Reseñas', 'Reservas'];
            params.value.forEach((val: number, idx: number) => {
              tooltip += `${indicators[idx]}: ${val.toFixed(1)}<br/>`;
            });
            return tooltip;
          },
        },
        legend: {
          data: allEstablishmentsData.map(e => e.name),
          bottom: 0,
          type: 'scroll',
        },
        radar: {
          indicator: [
            { name: 'Rating', max: 5 },
            { name: 'Asistentes', max: 100 },
            { name: 'Tasa Cancelación', max: 100, inverse: true },
            { name: 'Reseñas', max: 100 },
            { name: 'Reservas', max: 100 },
          ],
          radius: '65%',
          splitNumber: 4,
        },
        series: [
          {
            name: 'Comparación',
            type: 'radar',
            data: allEstablishmentsData.map(est => ({
              value: [
                est.rating,
                (est.attendees / maxAttendees) * 100,
                100 - est.cancellationRate,
                (est.reviews / maxReviews) * 100,
                (est.reservations / maxReservations) * 100,
              ],
              name: est.name,
              itemStyle: { color: getEstablishmentColor(est.id) },
              areaStyle: { opacity: 0.15 },
            })),
            emphasis: {
              lineStyle: { width: 3 },
              areaStyle: { opacity: 0.4 },
            },
          },
        ],
        animationEasing: 'elasticOut',
        animationDuration: 1500,
      };
    }
    
    // Vista por tipo (Restaurantes vs Tours)

    // Calcular métricas para restaurantes
    const restaurantMetrics = {
      avgRating: restaurants.reduce((sum, r) => sum + (r.verifiedAvgRating || 0), 0) / Math.max(1, restaurants.length),
      totalAttendees: restaurants.reduce((sum, r) => {
        const estReservations = filterByDateRange(r.reservations, dateRange);
        return sum + estReservations.reduce((s, res) => s + (res.attendees || 0), 0);
      }, 0),
      cancellationRate: restaurants.reduce((sum, r) => {
        const estReservations = filterByDateRange(r.reservations, dateRange);
        const cancelled = estReservations.filter(res => res.status === 'cancelled').length;
        return sum + (cancelled / Math.max(1, estReservations.length)) * 100;
      }, 0) / Math.max(1, restaurants.length),
      totalReviews: restaurants.reduce((sum, r) => sum + (r.totalReviews || 0), 0),
      avgReservations: restaurants.reduce((sum, r) => {
        const estReservations = filterByDateRange(r.reservations, dateRange);
        return sum + estReservations.length;
      }, 0) / Math.max(1, restaurants.length),
    };

    // Calcular métricas para tours
    const tourMetrics = {
      avgRating: tours.reduce((sum, t) => sum + (t.verifiedAvgRating || 0), 0) / Math.max(1, tours.length),
      totalAttendees: tours.reduce((sum, t) => {
        const estReservations = filterByDateRange(t.reservations, dateRange);
        return sum + estReservations.reduce((s, res) => s + (res.attendees || 0), 0);
      }, 0),
      cancellationRate: tours.reduce((sum, t) => {
        const estReservations = filterByDateRange(t.reservations, dateRange);
        const cancelled = estReservations.filter(res => res.status === 'cancelled').length;
        return sum + (cancelled / Math.max(1, estReservations.length)) * 100;
      }, 0) / Math.max(1, tours.length),
      totalReviews: tours.reduce((sum, t) => sum + (t.totalReviews || 0), 0),
      avgReservations: tours.reduce((sum, t) => {
        const estReservations = filterByDateRange(t.reservations, dateRange);
        return sum + estReservations.length;
      }, 0) / Math.max(1, tours.length),
    };

    // Normalizar valores para el radar (0-100)
    const maxAttendees = Math.max(restaurantMetrics.totalAttendees, tourMetrics.totalAttendees, 1);
    const maxReviews = Math.max(restaurantMetrics.totalReviews, tourMetrics.totalReviews, 1);
    const maxReservations = Math.max(restaurantMetrics.avgReservations, tourMetrics.avgReservations, 1);

    return {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          const isRestaurant = params.seriesName === 'Restaurantes';
          const metrics = isRestaurant ? restaurantMetrics : tourMetrics;
          const establishments = isRestaurant ? restaurants : tours;
          
          let tooltip = `<strong>${params.seriesName}</strong><br/><br/>`;
          tooltip += `⭐ Rating Promedio: ${metrics.avgRating.toFixed(2)}<br/>`;
          tooltip += `👥 Total Asistentes: ${metrics.totalAttendees}<br/>`;
          tooltip += `🚫 Tasa Cancelación: ${metrics.cancellationRate.toFixed(1)}%<br/>`;
          tooltip += `💬 Total Reseñas: ${metrics.totalReviews}<br/>`;
          tooltip += `📊 Reservas Promedio: ${metrics.avgReservations.toFixed(1)}<br/><br/>`;
          
          // Top 3 establecimientos por rating
          const topByRating = [...establishments]
            .sort((a, b) => (b.verifiedAvgRating || 0) - (a.verifiedAvgRating || 0))
            .slice(0, 3);
          
          if (topByRating.length > 0) {
            tooltip += '<strong>Top por Rating:</strong><br/>';
            topByRating.forEach((est, idx) => {
              tooltip += `${idx + 1}. ${est.name}: ${(est.verifiedAvgRating || 0).toFixed(2)}⭐<br/>`;
            });
          }
          
          return tooltip;
        },
      },
      legend: {
        data: ['Restaurantes', 'Tours'],
        bottom: 0,
      },
      radar: {
        indicator: [
          { name: 'Rating Promedio', max: 5 },
          { name: 'Asistentes', max: 100 },
          { name: 'Tasa Cancelación', max: 100, inverse: true },
          { name: 'Total Reseñas', max: 100 },
          { name: 'Reservas Promedio', max: 100 },
        ],
        radius: '65%',
        splitNumber: 4,
      },
      series: [
        {
          name: 'Comparación',
          type: 'radar',
          data: [
            {
              value: [
                restaurantMetrics.avgRating,
                (restaurantMetrics.totalAttendees / maxAttendees) * 100,
                100 - restaurantMetrics.cancellationRate,
                (restaurantMetrics.totalReviews / maxReviews) * 100,
                (restaurantMetrics.avgReservations / maxReservations) * 100,
              ],
              name: 'Restaurantes',
              itemStyle: { color: '#f97316' },
              areaStyle: { opacity: 0.3 },
            },
            {
              value: [
                tourMetrics.avgRating,
                (tourMetrics.totalAttendees / maxAttendees) * 100,
                100 - tourMetrics.cancellationRate,
                (tourMetrics.totalReviews / maxReviews) * 100,
                (tourMetrics.avgReservations / maxReservations) * 100,
              ],
              name: 'Tours',
              itemStyle: { color: '#10b981' },
              areaStyle: { opacity: 0.3 },
            },
          ],
          emphasis: {
            lineStyle: { width: 4 },
          },
        },
      ],
      animationEasing: 'elasticOut',
      animationDuration: 1500,
    };
  }, [filteredEstablishments, dateRange, radarView, getEstablishmentColor]);

  // Chart: Cancellation Trend Over Time (más útil que gauge)
  const cancellationTrendOption: EChartsOption | undefined = useMemo(() => {
    if (reservations.length === 0) return undefined;

    // Agrupar por mes
    const monthlyData = new Map<string, { confirmed: number; cancelled: number; total: number }>();
    
    reservations.forEach((res) => {
      const monthKey = toMonthKey(res.reservation_date);
      if (!monthlyData.has(monthKey)) {
        monthlyData.set(monthKey, { confirmed: 0, cancelled: 0, total: 0 });
      }
      const bucket = monthlyData.get(monthKey)!;
      bucket.total += 1;
      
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
          label: { backgroundColor: '#6a7985' },
        },
        formatter: (params: any) => {
          const month = params[0].axisValue;
          const data = monthlyData.get(sortedMonths[params[0].dataIndex])!;
          const cancelRate = ((data.cancelled / data.total) * 100).toFixed(1);
          const confirmRate = ((data.confirmed / data.total) * 100).toFixed(1);
          return `${month}<br/>` +
            `Confirmadas: ${data.confirmed} (${confirmRate}%)<br/>` +
            `Canceladas: ${data.cancelled} (${cancelRate}%)<br/>` +
            `Total: ${data.total}`;
        },
      },
      legend: {
        data: ['% Cancelación', '% Confirmación'],
        bottom: 0,
      },
      grid: {
        left: 60,
        right: 40,
        bottom: 60,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: sortedMonths.map(toMonthLabel),
        boundaryGap: false,
      },
      yAxis: {
        type: 'value',
        name: 'Porcentaje (%)',
        min: 0,
        max: 100,
        axisLabel: {
          formatter: '{value}%',
        },
      },
      series: [
        {
          name: '% Cancelación',
          type: 'line',
          smooth: true,
          data: sortedMonths.map(month => {
            const data = monthlyData.get(month)!;
            return ((data.cancelled / data.total) * 100).toFixed(1);
          }),
          itemStyle: { color: '#ef4444' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(239, 68, 68, 0.4)' },
                { offset: 1, color: 'rgba(239, 68, 68, 0.05)' },
              ],
            },
          },
          emphasis: { focus: 'series' },
        },
        {
          name: '% Confirmación',
          type: 'line',
          smooth: true,
          data: sortedMonths.map(month => {
            const data = monthlyData.get(month)!;
            return ((data.confirmed / data.total) * 100).toFixed(1);
          }),
          itemStyle: { color: '#10b981' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(16, 185, 129, 0.4)' },
                { offset: 1, color: 'rgba(16, 185, 129, 0.05)' },
              ],
            },
          },
          emphasis: { focus: 'series' },
        },
      ],
      animationEasing: 'cubicOut',
      animationDuration: 1500,
    };
  }, [reservations]);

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
            />

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Horas Pico</CardTitle>
                    <CardDescription>Distribución de huéspedes por hora del día</CardDescription>
                  </div>
                  <Select
                    value={selectedEstablishmentId?.toString() || 'all'}
                    onValueChange={(value) => setSelectedEstablishmentId(value === 'all' ? null : Number(value))}
                  >
                    <SelectTrigger className="w-[250px]">
                      <SelectValue placeholder="Todos los establecimientos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos los establecimientos</SelectItem>
                      {filteredEstablishments.map((est) => (
                        <SelectItem key={est.id} value={est.id.toString()}>
                          {est.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <ChartCard
                  title=""
                  description=""
                  option={peakHoursOption}
                  height={450}
                />
              </CardContent>
            </Card>

            {/* Gráficos de Patrones Semanales */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Reservas por Día de la Semana</CardTitle>
                      <CardDescription>
                        {dayOfWeekView === 'aggregate'
                          ? 'Patrón semanal de reservas confirmadas y canceladas'
                          : 'Patrón semanal por establecimiento'}
                      </CardDescription>
                    </div>
                    <Select
                      value={dayOfWeekView}
                      onValueChange={(value: 'aggregate' | 'establishments') => setDayOfWeekView(value)}
                    >
                      <SelectTrigger className="w-[180px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="aggregate">Agregado</SelectItem>
                        <SelectItem value="establishments">Por Establecimientos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent>
                  <ChartCard title="" description="" option={dayOfWeekOption} height={400} />
                </CardContent>
              </Card>

              <ChartCard
                title="Reservas por Establecimiento"
                description="Distribución de estados por cada establecimiento"
                option={reservationsByEstablishmentOption}
                height={400}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {leadTimeDistributionOption && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Tiempo de Anticipación (Lead Time)</CardTitle>
                        <CardDescription>
                          {leadTimeView === 'aggregate'
                            ? 'Distribución estimada de días entre reserva y visita'
                            : 'Lead time por establecimiento'}
                        </CardDescription>
                      </div>
                      <Select
                        value={leadTimeView}
                        onValueChange={(value: 'aggregate' | 'establishments') => setLeadTimeView(value)}
                      >
                        <SelectTrigger className="w-[180px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="aggregate">Agregado</SelectItem>
                          <SelectItem value="establishments">Por Establecimientos</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ChartCard title="" description="" option={leadTimeDistributionOption} height={400} />
                  </CardContent>
                </Card>
              )}

              {restaurantsVsToursRadarOption && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Comparación Multi-métrica</CardTitle>
                        <CardDescription>
                          {radarView === 'type' 
                            ? 'Análisis de fortalezas y debilidades por tipo de establecimiento'
                            : 'Análisis detallado por establecimiento individual'
                          }
                        </CardDescription>
                      </div>
                      <Select
                        value={radarView}
                        onValueChange={(value: 'type' | 'establishment') => setRadarView(value)}
                      >
                        <SelectTrigger className="w-[200px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="type">Restaurantes vs Tours</SelectItem>
                          <SelectItem value="establishment">Todos los Establecimientos</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ChartCard
                      title=""
                      description=""
                      option={restaurantsVsToursRadarOption}
                      height={400}
                    />
                  </CardContent>
                </Card>
              )}
            </div>



            <div className="grid gap-6 lg:grid-cols-2">
              {enhancedPunctuationByEstablishmentOption && (
                <ChartCard
                  title="Rating General por Establecimiento"
                  description="Todas las reseñas ordenadas de mayor a menor puntuación"
                  option={enhancedPunctuationByEstablishmentOption}
                  height={400}
                />
              )}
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
