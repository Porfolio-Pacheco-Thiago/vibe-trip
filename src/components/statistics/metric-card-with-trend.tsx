'use client';

import { TrendingUp, TrendingDown, Minus, type LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricCardWithTrendProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  iconColor?: string; // Custom icon color (e.g., 'text-yellow-400' for gold, 'text-gray-400' for gray)
  trend?: {
    value: number; // Percentage change
    label?: string;
    period?: string;
  };
  className?: string;
}

export function MetricCardWithTrend({
  title,
  value,
  subtitle,
  icon,
  iconColor = 'text-muted-foreground',
  trend,
  className,
}: MetricCardWithTrendProps) {
  const getTrendIcon = () => {
    if (!trend || trend.value === 0) return <Minus className="h-4 w-4" />;
    return trend.value > 0 ? (
      <TrendingUp className="h-4 w-4" />
    ) : (
      <TrendingDown className="h-4 w-4" />
    );
  };

  const getTrendColor = () => {
    if (!trend || trend.value === 0) return 'text-muted-foreground';
    return trend.value > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
  };

  const formatTrendValue = () => {
    if (!trend) return null;
    const sign = trend.value > 0 ? '+' : '';
    return `${sign}${trend.value.toFixed(1)}%`;
  };

  const Icon = icon;

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {Icon && <Icon className={`h-4 w-4 ${iconColor}`} />}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-1">
            {subtitle}
          </p>
        )}
        {trend && (
          <div className={cn('flex items-center gap-1 mt-2 text-xs font-medium', getTrendColor())}>
            {getTrendIcon()}
            <span>{formatTrendValue()}</span>
            {trend.period && (
              <span className="text-muted-foreground ml-1">vs {trend.period}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface MetricSkeletonProps {
  count?: number;
}

export function MetricSkeleton({ count = 4 }: MetricSkeletonProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="animate-pulse">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="h-4 w-24 bg-muted rounded" />
            <div className="h-4 w-4 bg-muted rounded" />
          </CardHeader>
          <CardContent>
            <div className="h-8 w-20 bg-muted rounded mb-2" />
            <div className="h-3 w-32 bg-muted rounded" />
          </CardContent>
        </Card>
      ))}
    </>
  );
}
