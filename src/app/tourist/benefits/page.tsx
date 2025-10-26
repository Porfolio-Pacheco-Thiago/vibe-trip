'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Gift, Percent, Star, TrendingUp, Crown, Zap } from 'lucide-react';

// Datos de ejemplo - reemplazar con llamada a API
const mockBenefits = [
  {
    id: '1',
    title: '20% en actividades acuáticas',
    description: 'Descuento exclusivo en todas las actividades relacionadas con deportes acuáticos',
    discount: 20,
    category: 'Deportes',
    validUntil: '2025-12-31',
    available: true,
    icon: Percent,
  },
  {
    id: '2',
    title: 'Upgrade a experiencia Premium',
    description: 'Mejora automática a la versión premium en tours seleccionados',
    category: 'Premium',
    validUntil: '2025-11-30',
    available: true,
    icon: Crown,
  },
  {
    id: '3',
    title: 'Early Access a eventos',
    description: 'Acceso anticipado a la reserva de eventos y actividades especiales',
    category: 'Exclusivo',
    validUntil: '2026-01-15',
    available: true,
    icon: Zap,
  },
  {
    id: '4',
    title: '2x1 en tours gastronómicos',
    description: 'Lleva a un acompañante gratis en tours de comida y degustaciones',
    category: 'Gastronomía',
    validUntil: '2025-10-31',
    available: false,
    icon: Gift,
  },
];

const userPoints = 1250;
const userLevel = 'Gold';

export default function TouristBenefitsPage() {
  return (
    <RouteGuard requiredRole="tourist">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Mis Beneficios</h1>
          <p className="text-muted-foreground">
            Disfruta de recompensas exclusivas y descuentos especiales
          </p>
        </div>

      {/* User Points Card */}
      <Card className="mb-8 bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-2xl">Nivel {userLevel}</CardTitle>
              <CardDescription>Miembro desde hace 6 meses</CardDescription>
            </div>
            <div className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-full">
              <Star className="h-5 w-5 fill-current" />
              <span className="font-bold text-lg">{userPoints} pts</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progreso a Platinum</span>
              <span className="font-medium">750 pts restantes</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-500"
                style={{ width: '62.5%' }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Benefits Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {mockBenefits.map((benefit) => {
          const Icon = benefit.icon;
          
          return (
            <Card 
              key={benefit.id} 
              className={`hover:shadow-lg transition-all ${
                !benefit.available ? 'opacity-60' : ''
              }`}
            >
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-lg leading-tight">
                        {benefit.title}
                      </CardTitle>
                      {benefit.discount && (
                        <Badge variant="secondary" className="shrink-0">
                          -{benefit.discount}%
                        </Badge>
                      )}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {benefit.category}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {benefit.description}
                </p>
                
                <div className="pt-2 border-t space-y-3">
                  <div className="text-xs text-muted-foreground">
                    Válido hasta: {new Date(benefit.validUntil).toLocaleDateString('es-ES', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </div>
                  
                  {benefit.available ? (
                    <Button className="w-full" size="sm">
                      Usar beneficio
                    </Button>
                  ) : (
                    <Button className="w-full" size="sm" variant="outline" disabled>
                      No disponible
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {mockBenefits.length === 0 && (
        <Card className="py-12">
          <CardContent className="text-center">
            <Gift className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No tienes beneficios activos</h3>
            <p className="text-muted-foreground mb-4">
              Realiza reservas para acumular puntos y desbloquear beneficios
            </p>
            <Button asChild>
              <a href="/activity">Explorar actividades</a>
            </Button>
          </CardContent>
        </Card>
      )}
      </div>
    </RouteGuard>
  );
}
