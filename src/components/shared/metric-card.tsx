'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconGradient: string;
  showMockBadge?: boolean;
}

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconGradient,
  showMockBadge = false,
}: MetricCardProps) {
  const renderMockBadge = () => (
    <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
      Maquetado
    </Badge>
  );

  return (
    <Card className="relative overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
            {title}
          </CardTitle>
          <div className={`p-2 bg-gradient-to-br ${iconGradient} rounded-lg`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2">
          <div className="text-3xl font-bold text-gray-900 dark:text-white">
            {value}
          </div>
          {showMockBadge && renderMockBadge()}
        </div>
        {subtitle && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-2">
            {subtitle}
            {showMockBadge && renderMockBadge()}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
