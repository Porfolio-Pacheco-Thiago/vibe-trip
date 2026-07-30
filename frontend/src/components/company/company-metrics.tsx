'use client';

import type { CompanyMetrics } from '@/types/company';
import { Card } from '@/components/ui/card';
import { DollarSign, TrendingUp } from 'lucide-react';

interface CompanyMetricsProps {
  metrics: CompanyMetrics;
}

export default function CompanyMetrics({ metrics }: CompanyMetricsProps) {
  // Format revenue with Argentine peso format
  const formatRevenue = (amount: number): string => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Card className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20 animate-fadeIn delay-100">
      {/* Decorative background elements */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl" />
      
      <div className="relative p-6 lg:p-8">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">
              Métricas de la empresa
            </p>
            <h2 className="text-lg font-semibold text-foreground">
              Ingresos totales
            </h2>
          </div>
          <div className="flex-shrink-0 w-12 h-12 lg:w-14 lg:h-14 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg shadow-primary/20">
            <DollarSign className="w-6 h-6 lg:w-7 lg:h-7 text-primary-foreground" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-4xl lg:text-5xl font-bold text-foreground bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
              {formatRevenue(metrics.totalRevenue)}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span>Acumulado del último período</span>
          </div>
        </div>

        {/* Visual accent bar */}
        <div className="mt-6 h-1 w-full bg-gradient-to-r from-primary via-primary/50 to-transparent rounded-full" />
      </div>
    </Card>
  );
}
