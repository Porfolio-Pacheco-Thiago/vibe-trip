import { DateRange } from 'react-day-picker';

export interface ReservationData {
  reservation_date: string;
  reservation_time?: string;
  attendees: number;
  status: 'confirmed' | 'cancelled';
  cancelled_at?: string;
}

/**
 * Filter reservations by date range
 */
export function filterByDateRange<T extends ReservationData>(
  data: T[],
  dateRange: DateRange | undefined
): T[] {
  if (!dateRange?.from || !dateRange?.to) {
    return data;
  }

  const from = new Date(dateRange.from);
  from.setHours(0, 0, 0, 0);
  
  const to = new Date(dateRange.to);
  to.setHours(23, 59, 59, 999);

  return data.filter((item) => {
    const itemDate = new Date(`${item.reservation_date}T00:00:00`);
    return itemDate >= from && itemDate <= to;
  });
}

/**
 * Calculate period-over-period comparison
 */
export function calculatePeriodComparison(
  current: number,
  previous: number
): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

/**
 * Get date range for comparison period (same length as current period, but earlier)
 */
export function getComparisonPeriod(dateRange: DateRange): DateRange {
  if (!dateRange.from || !dateRange.to) {
    return dateRange;
  }

  const from = new Date(dateRange.from);
  const to = new Date(dateRange.to);
  
  // Calculate period length in days
  const periodLength = Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
  
  // Create comparison period (same length, ending one day before current period starts)
  const comparisonTo = new Date(from);
  comparisonTo.setDate(comparisonTo.getDate() - 1);
  
  const comparisonFrom = new Date(comparisonTo);
  comparisonFrom.setDate(comparisonFrom.getDate() - periodLength + 1);

  return {
    from: comparisonFrom,
    to: comparisonTo,
  };
}

/**
 * Calculate capacity utilization percentage
 */
export function calculateCapacityUtilization(
  totalAttendees: number,
  capacity: number,
  numberOfSlots: number
): number {
  if (capacity === 0 || numberOfSlots === 0) return 0;
  const totalCapacity = capacity * numberOfSlots;
  return (totalAttendees / totalCapacity) * 100;
}

/**
 * Calculate average booking lead time (days between booking and reservation date)
 * Note: This requires created_at field which may not be available
 */
export function calculateAverageLeadTime<T extends { reservation_date: string }>(
  reservations: T[],
  createdAtField?: (res: T) => string | undefined
): number {
  if (!createdAtField || reservations.length === 0) return 0;

  const leadTimes = reservations
    .map((res) => {
      const createdAt = createdAtField(res);
      if (!createdAt) return null;
      
      const created = new Date(createdAt);
      const reservation = new Date(`${res.reservation_date}T00:00:00`);
      const diffTime = reservation.getTime() - created.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      return diffDays >= 0 ? diffDays : null;
    })
    .filter((time): time is number => time !== null);

  if (leadTimes.length === 0) return 0;
  return leadTimes.reduce((sum, time) => sum + time, 0) / leadTimes.length;
}

/**
 * Find peak hour (hour with most reservations/attendees)
 */
export function findPeakHour<T extends ReservationData>(
  reservations: T[]
): { hour: number; count: number } | null {
  if (reservations.length === 0) return null;

  const hourCounts: Record<number, number> = {};
  
  reservations.forEach((res) => {
    if (!res.reservation_time) return;
    const hour = parseInt(res.reservation_time.split(':')[0], 10);
    if (!isNaN(hour)) {
      hourCounts[hour] = (hourCounts[hour] || 0) + res.attendees;
    }
  });

  const entries = Object.entries(hourCounts).map(([hour, count]) => ({
    hour: parseInt(hour, 10),
    count,
  }));

  if (entries.length === 0) return null;

  return entries.reduce((peak, current) =>
    current.count > peak.count ? current : peak
  );
}

/**
 * Find peak day of week (0 = Sunday, 6 = Saturday)
 */
export function findPeakDay<T extends ReservationData>(
  reservations: T[]
): { day: number; count: number } | null {
  if (reservations.length === 0) return null;

  const dayCounts: Record<number, number> = {};
  
  reservations.forEach((res) => {
    const date = new Date(`${res.reservation_date}T00:00:00`);
    if (!isNaN(date.getTime())) {
      const day = date.getDay();
      dayCounts[day] = (dayCounts[day] || 0) + res.attendees;
    }
  });

  const entries = Object.entries(dayCounts).map(([day, count]) => ({
    day: parseInt(day, 10),
    count,
  }));

  if (entries.length === 0) return null;

  return entries.reduce((peak, current) =>
    current.count > peak.count ? current : peak
  );
}

/**
 * Calculate cancellation rate
 */
export function calculateCancellationRate<T extends ReservationData>(
  reservations: T[]
): number {
  if (reservations.length === 0) return 0;
  const cancelled = reservations.filter((r) => r.status === 'cancelled').length;
  return (cancelled / reservations.length) * 100;
}

/**
 * Group reservations by time period (daily, weekly, monthly)
 */
export type TimePeriod = 'daily' | 'weekly' | 'monthly';

export interface GroupedData {
  key: string;
  label: string;
  confirmed: number;
  cancelled: number;
  total: number;
  attendees: number;
}

export function groupByPeriod<T extends ReservationData>(
  reservations: T[],
  period: TimePeriod = 'monthly'
): GroupedData[] {
  const groups = new Map<string, GroupedData>();

  reservations.forEach((res) => {
    const date = new Date(`${res.reservation_date}T00:00:00`);
    if (isNaN(date.getTime())) return;

    let key: string;
    let label: string;

    switch (period) {
      case 'daily':
        key = res.reservation_date;
        label = new Intl.DateTimeFormat('es', {
          day: '2-digit',
          month: 'short',
        }).format(date);
        break;
      case 'weekly': {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = weekStart.toISOString().split('T')[0];
        label = `Semana del ${new Intl.DateTimeFormat('es', {
          day: '2-digit',
          month: 'short',
        }).format(weekStart)}`;
        break;
      }
      case 'monthly':
      default:
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        label = new Intl.DateTimeFormat('es', {
          month: 'short',
          year: 'numeric',
        }).format(date);
        break;
    }

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        label,
        confirmed: 0,
        cancelled: 0,
        total: 0,
        attendees: 0,
      });
    }

    const group = groups.get(key)!;
    group.total += 1;
    group.attendees += res.attendees || 0;

    if (res.status === 'cancelled') {
      group.cancelled += 1;
    } else {
      group.confirmed += 1;
    }
  });

  return Array.from(groups.values()).sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Get day name in Spanish
 */
export const weekdayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const weekdayNamesShort = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
