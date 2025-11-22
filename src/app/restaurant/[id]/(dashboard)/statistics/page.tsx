'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import type { EChartsOption } from 'echarts';
import { Calendar, TrendingUp, Users, Star, Percent } from 'lucide-react';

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
  type RestaurantReservationOut,
} from '@/services/reservationService';
import { reviewService } from '@/services/reviewService';
import {
  establishmentService,
  type RestaurantOut,
} from '@/services/establishmentService';
import type { ReviewSummary } from '@/types/review';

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

export default function RestaurantStatisticsPage() {
  const params = useParams();
  const restaurantId = Number(params.id);
  const { token } = useAuth();

  const [reservations, setReservations] = useState<RestaurantReservationOut[]>([]);
  const [reviews, setReviews] = useState<ReviewSummary | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!token || !restaurantId) return;

      try {
        setLoading(true);
        setError(null);

        const [reservationsResponse, reviewsResponse, restaurantInfo] = await Promise.all([
          reservationService.getRestaurantReservations(restaurantId, token).catch(() => []),
          reviewService
            .getRestaurantReviews(restaurantId, { page_size: 200 }, token)
            .catch(() => null),
          establishmentService.getRestaurant(restaurantId, token).catch(() => null),
        ]);

        setReservations(reservationsResponse);
        setReviews(reviewsResponse?.summary ?? null);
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
    if (!reservations.length) return undefined;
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
  }, [reservations.length, confirmed.length, cancelled.length]);

  const heatmapOption = useMemo(() => {
    if (!reservations.length) return undefined;
    const maxValue = Math.max(...bookingHeatmap.map((item) => item[2]), 10);
    return ({
      tooltip: {
        position: 'top',
        formatter: (params: { value: [number, number, number] }) =>
          `${weekdays[params.value[1]]} ${String(params.value[0]).padStart(2, '0')}:00<br/>${params.value[2]} comensales`,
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
  }, [reservations.length, bookingHeatmap]);

  const ratingOption = useMemo<EChartsOption | undefined>(() => {
    if (!reviews?.total_reviews) return undefined;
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
          data: ratings.map((r) => reviews.rating_distribution?.[r] || 0),
          label: { show: true, position: 'top' },
        },
      ],
    };
  }, [reviews]);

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
          { value: 3400, name: 'Ticket local' },
          { value: 2100, name: 'Delivery' },
          { value: 1300, name: 'Eventos' },
          { value: 800, name: 'Afiliados' },
        ],
      },
    ],
  };

  const mockConversionOption: EChartsOption = {
    color: ['#2563EB'],
    tooltip: { trigger: 'axis' },
    grid: { left: 60, right: 20, bottom: 24, top: 32 },
    xAxis: {
      type: 'category',
      data: ['SEO', 'Redes', 'Recomendados', 'Apps'],
    },
    yAxis: { type: 'value', name: 'Conversion %' },
    series: [
      {
        type: 'line',
        smooth: true,
        data: [3.2, 4.5, 6.1, 5.2],
        areaStyle: { opacity: 0.1 },
      },
    ],
  };

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones marcadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> usan datos de ejemplo hasta que el backend exponga ingresos y canales.
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Estadisticas del Restaurante
          </h1>
          <p className="text-muted-foreground">
            Reservas reales, comportamiento horario y calidad percibida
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
              <div className="text-2xl font-bold">{reservations.length}</div>
              <p className="text-xs text-muted-foreground">
                {confirmed.length} confirmadas / {cancelled.length} canceladas
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Comensales</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalAttendees}</div>
              <p className="text-xs text-muted-foreground">
                Promedio {averageParty.toFixed(1)} por reserva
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
                {reviews?.average_rating ? reviews.average_rating.toFixed(1) : 'N/A'}
              </div>
              <p className="text-xs text-muted-foreground">
                {reviews?.total_reviews ?? 0} resenas totales
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Capacidad declarada</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {restaurant?.capacity ?? 'N/D'}
              </div>
              <p className="text-xs text-muted-foreground">
                {restaurant?.title ?? 'Restaurante'}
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
                {reservations.length ? ((cancelled.length / reservations.length) * 100).toFixed(1) + '%' : 'N/A'}
              </div>
              <p className="text-xs text-muted-foreground">
                {cancelled.length} canceladas de {reservations.length} reservas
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
            title="Reservas por dia y hora"
            description="Mapa de calor por franja horaria (comensales)"
            option={heatmapOption}
            isLoading={loading}
            emptyMessage="Aun no hay reservas que graficar"
          />
          <ChartCard
            title="Distribucion de rating"
            description="Resenas reales por estrellas"
            option={ratingOption}
            isLoading={loading}
            emptyMessage="Todavia no hay resenas"
          />
          <ChartCard
            title="Ticket y origen de ventas"
            description="Placeholder hasta exponer ingresos en la API"
            option={mockRevenueOption}
            isMock
            emptyMessage=""
          />
          <ChartCard
            title="Conversion por canal"
            description="Maquetado para preparar embudos por origen"
            option={mockConversionOption}
            isMock
            emptyMessage=""
          />
        </div>
      </div>
    </RouteGuard>
  );
}
