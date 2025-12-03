'use client';

import { Info, Calendar, Building2, TrendingUp, Star, BarChart3, ArrowRight, HelpCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface StatisticsGuideButtonProps {
  /** Show establishment filter info (only for company view) */
  showEstablishmentFilters?: boolean;
}

export function StatisticsGuideButton({ 
  showEstablishmentFilters = false 
}: StatisticsGuideButtonProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button 
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
          style={{ marginTop: '0.125rem' }}
        >
          <HelpCircle className="h-5 w-5 group-hover:scale-110 transition-transform" />
          <span className="text-sm font-medium underline decoration-dotted underline-offset-4 decoration-muted-foreground group-hover:decoration-foreground">
            Guía de Uso
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Info className="h-6 w-6 text-primary" />
            Guía de Estadísticas
          </DialogTitle>
          <DialogDescription className="text-base">
            Aprende a usar todas las funcionalidades del panel de estadísticas
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 text-sm">
          {/* Filtros de Fecha */}
          <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Filtros de Fecha
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              Usa el selector de rango de fechas para analizar períodos específicos. Puedes elegir presets rápidos (Este Mes, Mes Anterior, etc.) o seleccionar un rango personalizado.
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
              <li><strong>Sin filtro:</strong> Muestra todos los datos históricos</li>
              <li><strong>Con filtro:</strong> Las métricas de reseñas y ratings se recalculan para el período seleccionado</li>
              <li><strong>Reservas:</strong> Siempre se filtran por el rango de fechas seleccionado</li>
            </ul>
          </div>

          {/* Tipos y Establecimientos (solo para company) */}
          {showEstablishmentFilters && (
            <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
              <h3 className="font-semibold text-base flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Filtros por Tipo y Establecimiento
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                <strong>Filtro por Tipo:</strong> Elige ver solo Restaurantes, solo Agencias de Tours, o ambos.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                <strong>Filtro por Establecimiento:</strong> Haz clic en el botón "Establecimientos" para seleccionar/deseleccionar establecimientos específicos. Esto te permite comparar solo los que te interesan.
              </p>
              <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
                <li>Todos están seleccionados por defecto</li>
                <li>Cada establecimiento tiene su color único en los gráficos</li>
                <li>Los colores se mantienen consistentes en todas las visualizaciones</li>
              </ul>
            </div>
          )}

          {/* Comparaciones de Período */}
          <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Comparaciones de Período
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              Los indicadores como <Badge variant="secondary" className="mx-1">+1.2%</Badge> comparan el período actual con el anterior del mismo tamaño:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
              <li><strong>Verde con ↑:</strong> Mejora respecto al período anterior</li>
              <li><strong>Rojo con ↓:</strong> Disminución respecto al período anterior</li>
              <li><strong>"vs periodo":</strong> Comparación automática con el período equivalente previo</li>
            </ul>
            <p className="text-muted-foreground mt-3 leading-relaxed">
              <strong>Ejemplo:</strong> Si filtras "Este Mes" (1-30 Nov), se compara con "Mes Anterior" (1-30 Oct)
            </p>
          </div>

          {/* Métricas de Reseñas */}
          <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Star className="h-5 w-5 text-primary" />
              Métricas de Reseñas
            </h3>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
              <li><strong>Rating Verificado:</strong> Solo de usuarios con reservas confirmadas</li>
              <li><strong>Rating No Verificado:</strong> De usuarios sin reserva verificada</li>
              <li><strong>Total de Reseñas:</strong> Suma de todas las reseñas (verificadas + no verificadas)</li>
            </ul>
          </div>

          {/* Gráficos Interactivos */}
          <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Gráficos Interactivos
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              Todos los gráficos son interactivos:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
              <li><strong>Hover:</strong> Pasa el mouse sobre los elementos para ver detalles</li>
              <li><strong>Leyendas:</strong> Haz clic en las leyendas para mostrar/ocultar series</li>
              <li><strong>Zoom:</strong> En algunos gráficos puedes hacer zoom arrastrando</li>
              <li><strong>Exportar:</strong> Usa el botón de descarga para exportar datos a CSV</li>
            </ul>
          </div>

          {/* Navegación */}
          {showEstablishmentFilters && (
            <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
              <h3 className="font-semibold text-base flex items-center gap-2">
                <ArrowRight className="h-5 w-5 text-primary" />
                Acceso Rápido
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                Al final de la página, encontrarás tarjetas de "Acceso Rápido" para cada establecimiento. Haz clic para ver sus estadísticas detalladas individuales.
              </p>
            </div>
          )}

          {/* Tip Final */}
          <div className="mt-6 p-4 rounded-lg bg-primary/10 border border-primary/30">
            <p className="text-sm text-foreground/90 leading-relaxed">
              <strong>💡 Tip:</strong> Experimenta con diferentes rangos de fechas y filtros para descubrir patrones y tendencias en tus datos. Los gráficos se actualizan en tiempo real.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
