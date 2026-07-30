'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  Gift,
  Percent,
  Star,
  Crown,
  Zap,
  Lock,
  Unlock,
  Award,
} from 'lucide-react';
import Link from 'next/link';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

// Tipos
interface Review {
  id: string;
  activityName: string;
  rating: number; // 1-5
  comment: string;
  date: string;
  pointsEarned: number;
}

interface BenefitTier {
  id: string;
  title: string;
  description: string;
  minPoints: number;
  maxPoints?: number;
  discount?: number;
  category: string;
  validUntil: string;
  icon: React.ElementType;
}

// Datos de ejemplo - reemplazar con llamada a API 🏷️ MAQUETADO
const mockReviews: Review[] = [ // 🏷️ MAQUETADO
  {
    id: '1',
    activityName: 'City Tour Guiado',
    rating: 5,
    comment: 'Excelente tour, guía muy informativo y amable',
    date: '2025-10-20',
    pointsEarned: 50,
  },
  {
    id: '2',
    activityName: 'Degustación de Vinos',
    rating: 4,
    comment: 'Muy buena experiencia, vinos de calidad',
    date: '2025-10-15',
    pointsEarned: 40,
  },
  {
    id: '3',
    activityName: 'Senderismo en la Montaña',
    rating: 5,
    comment: 'Increíble vistas, bien organizado',
    date: '2025-10-10',
    pointsEarned: 50,
  },
  {
    id: '4',
    activityName: 'Tour Gastronómico',
    rating: 3,
    comment: 'Bueno pero algo caro para lo que ofrece',
    date: '2025-10-05',
    pointsEarned: 30,
  },
];

// Sistema de beneficios progresivo basado en puntos 🏷️ MAQUETADO
const benefitTiers: BenefitTier[] = [ // 🏷️ MAQUETADO
  {
    id: '1',
    title: '10% en cualquier actividad',
    description: 'Descuento básico en tu próxima reserva',
    minPoints: 0,
    maxPoints: 100,
    discount: 10,
    category: 'Nivel Bronce',
    validUntil: '2025-12-31',
    icon: Gift,
  },
  {
    id: '2',
    title: '20% en actividades acuáticas',
    description: 'Descuento exclusivo en deportes acuáticos',
    minPoints: 100,
    maxPoints: 250,
    discount: 20,
    category: 'Nivel Plata',
    validUntil: '2025-12-31',
    icon: Percent,
  },
  {
    id: '3',
    title: 'Upgrade a experiencia Premium',
    description: 'Mejora automática en tours seleccionados',
    minPoints: 250,
    maxPoints: 500,
    category: 'Nivel Oro',
    validUntil: '2026-01-15',
    icon: Crown,
  },
  {
    id: '4',
    title: 'Early Access a eventos',
    description: 'Acceso prioritario a actividades nuevas',
    minPoints: 500,
    maxPoints: 1000,
    category: 'Nivel Platino',
    validUntil: '2026-01-15',
    icon: Zap,
  },
  {
    id: '5',
    title: 'Concierge personal + 30% descuento',
    description: 'Asesor dedicado y máximo descuento',
    minPoints: 1000,
    maxPoints: undefined,
    discount: 30,
    category: 'Nivel Diamante',
    validUntil: '2026-06-30',
    icon: Award,
  },
];

// Calcular puntos totales
const totalPoints = mockReviews.reduce(
  (sum, review) => sum + review.pointsEarned,
  0
);

// Encontrar tier actual
const currentTierIndex = benefitTiers.findIndex(
  (tier) =>
    totalPoints >= tier.minPoints &&
    (!tier.maxPoints || totalPoints < tier.maxPoints)
);
const currentTier =
  currentTierIndex >= 0 ? benefitTiers[currentTierIndex] : benefitTiers[0];
const nextTier =
  currentTierIndex < benefitTiers.length - 1
    ? benefitTiers[currentTierIndex + 1]
    : null;

// Calcular progreso al siguiente nivel
const pointsInCurrentTier = totalPoints - currentTier.minPoints;
const pointsNeededForNext = nextTier
  ? nextTier.minPoints - currentTier.minPoints
  : 0;
const progressPercentage = nextTier
  ? (pointsInCurrentTier / pointsNeededForNext) * 100
  : 100;
const pointsUntilNext = nextTier ? nextTier.minPoints - totalPoints : 0;

export default function TouristBenefitsPage() {
  return (
    <RouteGuard requiredRole="tourist">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">
              Mis Beneficios
            </h1>
            {renderMockBadge()}
          </div>
          <p className="text-muted-foreground">
            Tus recompensas basadas en tus reseñas y experiencias
          </p>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Resumen</TabsTrigger>
            <TabsTrigger value="tiers">Niveles</TabsTrigger>
            <TabsTrigger value="reviews">Reseñas</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Current Tier Card */}
            <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 flex-1">
                    <CardTitle className="text-3xl">
                      {currentTier.category}
                    </CardTitle>
                    <CardDescription className="text-base">
                      {currentTier.title}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-full shrink-0">
                    <Star className="h-6 w-6 fill-current" />
                    <span className="font-bold text-2xl">{totalPoints}</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {currentTier.description}
                </p>

                {nextTier && (
                  <div className="space-y-2 pt-2 border-t">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        Progreso a {nextTier.category}
                      </span>
                      <span className="font-medium">
                        {pointsUntilNext} pts faltantes
                      </span>
                    </div>
                    <Progress
                      value={Math.min(progressPercentage, 100)}
                      className="h-3"
                    />
                  </div>
                )}

                {currentTier.discount && (
                  <div className="flex items-center gap-2 mt-4 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                    <Percent className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="font-semibold text-green-600">
                        {currentTier.discount}% de descuento
                      </p>
                      <p className="text-xs text-green-600/70">
                        En tus próximas reservas
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Current Benefits */}
            <div>
              <h2 className="text-xl font-semibold mb-4">
                Beneficios Actuales
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {benefitTiers.slice(0, currentTierIndex + 1).map((tier) => {
                  const Icon = tier.icon;
                  return (
                    <Card
                      key={tier.id}
                      className="border-green-500/20 bg-green-500/5"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-green-500/20 rounded-lg">
                            <Icon className="h-5 w-5 text-green-600" />
                          </div>
                          <div className="flex-1">
                            <CardTitle className="text-base">
                              {tier.title}
                            </CardTitle>
                            <p className="text-xs text-muted-foreground mt-1">
                              {tier.category}
                            </p>
                          </div>
                          <Badge className="shrink-0">✓ Activo</Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground">
                          {tier.description}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Next Tier Preview */}
            {nextTier && (
              <div>
                <h2 className="text-xl font-semibold mb-4">Próximo Nivel</h2>
                <Card className="border-amber-500/20 bg-amber-500/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-amber-500/20 rounded-lg">
                        <Lock className="h-5 w-5 text-amber-600" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-lg">
                          {nextTier.category}
                        </CardTitle>
                        <p className="text-sm text-amber-600 font-medium mt-1">
                          {pointsUntilNext} puntos para desbloquear
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      {nextTier.title}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {nextTier.description}
                    </p>
                    {nextTier.discount && (
                      <div className="text-sm font-semibold text-amber-600">
                        Incluye {nextTier.discount}% de descuento
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>

          <TabsContent value="tiers" className="space-y-4">
            <div className="space-y-3">
              {benefitTiers.map((tier) => {
                const isUnlocked = totalPoints >= tier.minPoints;
                const isReachable =
                  !tier.maxPoints || totalPoints < tier.maxPoints;
                const isCurrent = isUnlocked && isReachable;

                return (
                  <Card
                    key={tier.id}
                    className={`relative overflow-hidden transition-all ${
                      isCurrent
                        ? 'border-primary/50 bg-primary/5'
                        : isUnlocked
                          ? 'border-green-500/20 bg-green-500/5'
                          : 'opacity-50'
                    }`}
                  >
                    {isCurrent && (
                      <div className="absolute top-0 right-0 bg-primary text-primary-foreground px-3 py-1 text-xs font-semibold rounded-bl">
                        ACTUAL
                      </div>
                    )}

                    <CardHeader className="pb-3">
                      <div className="flex items-start gap-4">
                        <div
                          className={`p-3 rounded-lg shrink-0 ${
                            isUnlocked ? 'bg-green-500/20' : 'bg-muted'
                          }`}
                        >
                          {isUnlocked ? (
                            <Unlock
                              className={`h-6 w-6 ${isUnlocked ? 'text-green-600' : 'text-muted-foreground'}`}
                            />
                          ) : (
                            <Lock className="h-6 w-6 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <CardTitle className="text-lg">
                              {tier.category}
                            </CardTitle>
                            {tier.discount && (
                              <Badge variant="secondary" className="shrink-0">
                                -{tier.discount}%
                              </Badge>
                            )}
                          </div>
                          <CardDescription>{tier.title}</CardDescription>
                          <p className="text-xs text-muted-foreground mt-1">
                            {tier.minPoints} puntos{' '}
                            {tier.maxPoints ? `- ${tier.maxPoints}` : '+'}
                          </p>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent>
                      <p className="text-sm text-muted-foreground mb-3">
                        {tier.description}
                      </p>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Válido hasta{' '}
                          {new Date(tier.validUntil).toLocaleDateString(
                            'es-ES'
                          )}
                        </span>
                        {isUnlocked && (
                          <span className="text-green-600 font-medium">
                            ✓ Desbloqueado
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="reviews" className="space-y-4">
            <div className="space-y-4">
              {mockReviews.length > 0 ? (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>Promedio de Reseñas</CardDescription>
                        <div className="flex items-center gap-2 mt-2">
                          <div className="text-3xl font-bold">
                            {(
                              mockReviews.reduce(
                                (sum, r) => sum + r.rating,
                                0
                              ) / mockReviews.length
                            ).toFixed(1)}
                          </div>
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className={`h-4 w-4 ${
                                  i <
                                  Math.round(
                                    mockReviews.reduce(
                                      (sum, r) => sum + r.rating,
                                      0
                                    ) / mockReviews.length
                                  )
                                    ? 'fill-yellow-400 text-yellow-400'
                                    : 'text-muted-foreground'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </CardHeader>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>Puntos Totales</CardDescription>
                        <div className="text-3xl font-bold mt-2">
                          {totalPoints}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          De {mockReviews.length}{' '}
                          {mockReviews.length === 1 ? 'reseña' : 'reseñas'}
                        </p>
                      </CardHeader>
                    </Card>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-semibold">Tus Reseñas Recientes</h3>
                    {mockReviews.map((review) => (
                      <Card key={review.id} className="overflow-hidden">
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <CardTitle className="text-base">
                                {review.activityName}
                              </CardTitle>
                              <div className="flex items-center gap-1 mt-1">
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`h-4 w-4 ${
                                      i < review.rating
                                        ? 'fill-yellow-400 text-yellow-400'
                                        : 'text-muted-foreground'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <Badge className="shrink-0">
                              +{review.pointsEarned} pts
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          <p className="text-sm text-muted-foreground">
                            {review.comment}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(review.date).toLocaleDateString('es-ES', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                            })}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </>
              ) : (
                <Card className="py-12">
                  <CardContent className="text-center">
                    <Star className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-semibold mb-2">
                      Sin reseñas aún
                    </h3>
                    <p className="text-muted-foreground mb-4">
                      Realiza actividades y déja reseñas para acumular puntos
                    </p>
                    <Button asChild>
                      <Link href="/activity">Explorar actividades</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </RouteGuard>
  );
}
