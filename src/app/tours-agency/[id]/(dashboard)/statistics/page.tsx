'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { Calendar, Gauge, Percent, Star, Users } from 'lucide-react';

import { RouteGuard } from '@/components/auth/route-guard';
import { ChartCard } from '@/components/statistics/echart-card';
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
import type { ReviewSummary } from '@/types/review';

type TourStats = {
  tour: TourOut;
  reservations: TourReservationOut[];
  reviews: ReviewSummary | null;
};

const weekdays = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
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
    totalReviews += reviews.total_reviews;
    weightedSum += (reviews.average_rating || 0) * reviews.total_reviews;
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
  const agencyId = Number(params.id);
  const { token } = useAuth();

  const [toursData, setToursData] = useState<TourStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
            const [reservations, reviewsResponse] = await Promise.all([
              reservationService.getTourReservations(tour.id, token).catch(() => []),
              reviewService
                .getTourReviews(tour.id, { page_size: 200 }, token)
                .catch(() => null),
            ]);

            return {
              tour,
              reservations,
              reviews: reviewsResponse?.summary ?? null,
            };
          })
        );

        setToursData(detailed);
      } catch (err) {
        console.error('Error loading statistics', err);
        setError(
          err instanceof Error ? err.message : 'No se pudieron cargar las estadisticas'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [agencyId, token]);

  const allReservations = useMemo(
    () => toursData.flatMap((tour) => tour.reservations),
    [toursData]
  );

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

  const aggregatedRatings = useMemo(() => aggregateRatings(toursData), [toursData]);

  const topTours = useMemo(() => {
    return toursData
      .map((item) => ({
        name: item.tour.title || `Tour ${item.tour.id}`,
        confirmed: item.reservations.filter((r) => r.status === 'confirmed').length,
        cancelled: item.reservations.filter((r) => r.status === 'cancelled').length,
        bookings: item.reservations.length,
        rating: item.reviews?.average_rating ?? 0,
      }))
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 8);
  }, [toursData]);

  const monthlyOption = useMemo<EChartsOption | undefined>(() => {
    if (!monthlySeries.length) return undefined;
    return {
      color: ['#2563EB', '#F59E0B'],
      tooltip: { trigger: 'axis' },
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
          areaStyle: { opacity: 0.1 },
          data: monthlySeries.map((item) => item.confirmed),
        },
        {
          name: 'Canceladas',
          type: 'line',
          smooth: true,
          areaStyle: { opacity: 0.1 },
          data: monthlySeries.map((item) => item.cancelled),
        },
      ],
    };
  }, [monthlySeries]);

  const statusOption = useMemo<EChartsOption | undefined>(() => {
    if (!allReservations.length) return undefined;
    return {
      color: ['#22c55e', '#ef4444'],
      tooltip: { trigger: 'item' },
      series: [
        {
          name: 'Estado',
          type: 'pie',
          radius: ['35%', '65%'],
          avoidLabelOverlap: false,
          itemStyle: { borderColor: '#fff', borderWidth: 2 },
          data: [
            { value: confirmed.length, name: 'Confirmadas' },
            { value: cancelled.length, name: 'Canceladas' },
          ],
        },
      ],
    };
  }, [allReservations.length, confirmed.length, cancelled.length]);

  const topToursOption = useMemo<EChartsOption | undefined>(() => {
    if (!topTours.length) return undefined;
    return {
      color: ['#22c55e', '#ef4444'],
      tooltip: { trigger: 'axis' },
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
        },
        {
          name: 'Canceladas',
          type: 'bar',
          stack: 'total',
          data: topTours.map((t) => t.cancelled),
          label: { show: true, position: 'right' },
        },
      ],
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
      xAxis: { type: 'category', data: weekdays },
      yAxis: { type: 'value', name: 'Reservas' },
      series: [
        {
          type: 'bar',
          data: counts,
          label: { show: true, position: 'top' },
        },
      ],
    };
  }, [allReservations]);

  const heatmapOption = useMemo(() => {
    if (!allReservations.length) return undefined;
    const maxValue = Math.max(...bookingHeatmap.map((item) => item[2]), 10);
    return ({
      tooltip: {
        position: 'top',
        formatter: (params: { value: [number, number, number] }) =>
          `${weekdays[params.value[1]]} ${String(params.value[0]).padStart(2, '0')}:00<br/>${params.value[2]} pasajeros`,
      },
      grid: { height: '70%', top: '10%' },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`),
        splitArea: { show: true },
      },
      yAxis: {
        type: 'category',
        data: weekdays,
        splitArea: { show: true },
      },
      visualMap: {
        min: 0,
        max: maxValue,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
      },
      series: [
        {
          name: 'Reservas',
          type: 'heatmap',
          data: bookingHeatmap,
          label: { show: false },
          emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.3)' } },
        },
      ],
    } as unknown) as EChartsOption;
  }, [allReservations.length, bookingHeatmap]);

  const ratingOption = useMemo<EChartsOption | undefined>(() => {
    if (!aggregatedRatings.totalReviews) return undefined;
    const ratings = [5, 4, 3, 2, 1];
    return {
      color: ['#f59e0b'],
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, bottom: 24, top: 20 },
      xAxis: { type: 'category', data: ratings.map((r) => `${r} estrellas`) },
      yAxis: { type: 'value', name: 'Resenas' },
      series: [
        {
          type: 'bar',
          data: ratings.map((r) => aggregatedRatings.distribution[r] || 0),
          label: { show: true, position: 'top' },
        },
      ],
    };
  }, [aggregatedRatings]);

  const mockRevenueOption: EChartsOption = {
    color: ['#2563eb', '#10b981', '#a855f7', '#f59e0b'],
    tooltip: { trigger: 'item' },
    legend: { top: 0 },
    series: [
      {
        name: 'Maquetado',
        type: 'pie',
        radius: ['35%', '70%'],
        data: [
          { value: 4200, name: 'Ventas directas' },
          { value: 2600, name: 'Marketplace' },
          { value: 1800, name: 'Agencias' },
          { value: 900, name: 'Afiliados' },
        ],
      },
    ],
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones con{' '}
          <span className="uppercase tracking-wider">maquetado</span> siguen usando datos de ejemplo hasta que el backend exponga esos KPIs.
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Estadisticas de la Agencia
          </h1>
          <p className="text-muted-foreground">
            Rendimiento consolidado de todos tus tours (reservas reales + reviews)
          </p>
        </div>

        {error && (
          <Card className="mb-6 border-destructive/50 bg-destructive/10">
            <CardHeader>
              <CardTitle>Error al cargar estadisticas</CardTitle>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Reservas totales</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{allReservations.length}</div>
              <p className="text-xs text-muted-foreground">
                {confirmed.length} confirmadas / {cancelled.length} canceladas
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pasajeros</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalAttendees}</div>
              <p className="text-xs text-muted-foreground">
                Promedio {allReservations.length ? (totalAttendees / allReservations.length).toFixed(1) : 0} por reserva
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Tours activos</CardTitle>
              <Gauge className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{toursData.length}</div>
              <p className="text-xs text-muted-foreground">
                {topTours[0]?.bookings ?? 0} reservas en el tour mas demandado
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rating promedio</CardTitle>
              <Star className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {aggregatedRatings.average ? aggregatedRatings.average.toFixed(1) : 'N/A'}
              </div>
              <p className="text-xs text-muted-foreground">
                {aggregatedRatings.totalReviews} resenas totales
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Tasa de cancelacion</CardTitle>
              <Percent className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {allReservations.length ? ((cancelled.length / allReservations.length) * 100).toFixed(1) + '%' : 'N/A'}
              </div>
              <p className="text-xs text-muted-foreground">
                {cancelled.length} canceladas de {allReservations.length} reservas
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Reservas por mes"
            description="Confirmadas vs canceladas (datos reales)"
            option={monthlyOption}
            isLoading={loading}
            emptyMessage="Aun no hay reservas para mostrar"
          />
          <ChartCard
            title="Reservas por dia de la semana"
            description="Carga semanal consolidada"
            option={dayOfWeekOption}
            isLoading={loading}
            emptyMessage="Aun no hay reservas que graficar"
          />
          <ChartCard
            title="Estado de las reservas"
            description="Distribucion actual"
            option={statusOption}
            isLoading={loading}
            emptyMessage="Aun no hay reservas para mostrar"
          />
          <ChartCard
            title="Tours mas reservados"
            description="Top 8 tours con mas demanda"
            option={topToursOption}
            isLoading={loading}
            emptyMessage="Todavia no hay reservas de tours"
          />
          <ChartCard
            title="Reservas por dia y hora"
            description="Mapa de calor por franja horaria (attendees)"
            option={heatmapOption}
            isLoading={loading}
            emptyMessage="Aun no hay reservas que graficar"
          />
          <ChartCard
            title="Distribucion de rating"
            description="Resenas reales por estrellas"
            option={ratingOption}
            isLoading={loading}
            emptyMessage="Todavia no hay resenas en los tours"
          />
          <ChartCard
            title="Ingresos estimados"
            description="Placeholder hasta que el backend exponga ventas"
            option={mockRevenueOption}
            isMock
            emptyMessage=""
          />
        </div>
      </div>
    </RouteGuard>
  );
}
