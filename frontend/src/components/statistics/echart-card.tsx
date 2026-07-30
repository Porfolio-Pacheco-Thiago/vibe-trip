'use client';

import { useRef } from 'react';
import dynamic from 'next/dynamic';
import type { EChartsOption } from 'echarts';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const ReactECharts = dynamic(() => import('echarts-for-react'), { ssr: false });

export const MockBadge = ({ label = 'Maquetado' }) => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface ChartCardProps {
  title: string;
  description?: string;
  option?: EChartsOption;
  height?: number;
  isLoading?: boolean;
  isMock?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function ChartCard({
  title,
  description,
  option,
  height = 320,
  isLoading,
  isMock,
  emptyMessage = 'Sin datos disponibles',
  className,
}: ChartCardProps) {
  const chartRef = useRef<any>(null);

  return (
    <Card className={cn('relative', className)}>
      {isMock && (
        <div className="absolute right-4 top-4 z-10">
          <MockBadge />
        </div>
      )}
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : option ? (
          <ReactECharts
            ref={chartRef}
            option={option}
            style={{ height }}
            notMerge
            lazyUpdate
          />
        ) : (
          <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

