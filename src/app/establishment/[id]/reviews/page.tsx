'use client';

import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, ThumbsUp, ThumbsDown, Filter, ArrowUpDown } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface Review {
  id: number;
  author: string;
  rating: number;
  activity: string;
  date: string;
  comment: string;
  helpful: number;
  unhelpful: number;
  avatar?: string;
}

export default function ReviewsPage() {
  const { user, isLoggedIn, loading } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'rating' | 'helpful'>(
    'recent'
  );
  const [filterRating, setFilterRating] = useState<
    'all' | '5' | '4' | '3' | '2' | '1'
  >('all');
  const [reviews, setReviews] = useState<Review[]>([]);

  // Verificar autenticación
  useEffect(() => {
    setMounted(true);
    if (!loading && (!isLoggedIn || user?.role !== 'establishment')) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, user, loading, router]);

  // Mock data - reemplazar con API 🏷️ MAQUETADO
  useEffect(() => {
    const mockReviews: Review[] = [ // 🏷️ MAQUETADO
      {
        id: 1,
        author: 'María González',
        rating: 5,
        activity: 'City Tour Guiado',
        date: '25/10/2025',
        comment:
          'Excelente experiencia, muy profesional y atento el guía. Lo recomiendo totalmente.',
        helpful: 24,
        unhelpful: 1,
      },
      {
        id: 2,
        author: 'Juan Pérez',
        rating: 4,
        activity: 'Degustación de Vinos',
        date: '24/10/2025',
        comment: 'Muy bueno, solo le faltó un poco más de tiempo en la bodega.',
        helpful: 15,
        unhelpful: 0,
      },
      {
        id: 3,
        author: 'Laura Martínez',
        rating: 5,
        activity: 'Tour Gastronómico',
        date: '23/10/2025',
        comment:
          'Increíble, la comida estaba deliciosa y la compañía fue perfecta.',
        helpful: 18,
        unhelpful: 2,
      },
      {
        id: 4,
        author: 'Carlos López',
        rating: 4,
        activity: 'Senderismo en la Montaña',
        date: '22/10/2025',
        comment: 'Buen recorrido, pero hubiese preferido más descansos.',
        helpful: 8,
        unhelpful: 1,
      },
      {
        id: 5,
        author: 'Ana Silva',
        rating: 3,
        activity: 'City Tour Guiado',
        date: '20/10/2025',
        comment: 'Bien, pero el grupo era muy grande.',
        helpful: 5,
        unhelpful: 3,
      },
    ];
    setReviews(mockReviews);
  }, []);

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" color="#30CFCF" />
      </div>
    );
  }

  if (!isLoggedIn || user?.role !== 'establishment') {
    return null;
  }

  // Filtrar y ordenar reseñas
  let filteredReviews = [...reviews];

  if (filterRating !== 'all') {
    filteredReviews = filteredReviews.filter(
      (r) => r.rating === parseInt(filterRating)
    );
  }

  filteredReviews.sort((a, b) => {
    if (sortBy === 'recent') {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    } else if (sortBy === 'rating') {
      return b.rating - a.rating;
    } else if (sortBy === 'helpful') {
      return b.helpful - a.helpful;
    }
    return 0;
  });

  const averageRating = (
    reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
  ).toFixed(1);
  const ratingDistribution = {
    5: reviews.filter((r) => r.rating === 5).length,
    4: reviews.filter((r) => r.rating === 4).length,
    3: reviews.filter((r) => r.rating === 3).length,
    2: reviews.filter((r) => r.rating === 2).length,
    1: reviews.filter((r) => r.rating === 1).length,
  };

  return (
    <main className="min-h-screen bg-background py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> todavía muestran datos de ejemplo hasta conectar la API.
        </div>
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Reseñas y Calificaciones
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Gestiona y responde a las reseñas de tus clientes
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Rating Summary */}
          <Card className="relative">
            <div className="absolute top-3 right-3 z-10">
              {renderMockBadge()}
            </div>
            <CardHeader>
              <CardTitle>Resumen de Calificaciones</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <div className="text-5xl font-bold text-gray-900 dark:text-white">
                      {averageRating}
                    </div>
                    <div className="flex items-center gap-1 justify-center mt-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-4 h-4 ${
                            i < Math.floor(parseFloat(averageRating))
                              ? 'fill-yellow-400 text-yellow-400'
                              : 'text-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      de {reviews.length} reseñas
                    </p>
                  </div>
                </div>

                {/* Rating Distribution */}
                <div className="space-y-2 border-t pt-4">
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <div key={rating} className="flex items-center gap-2">
                      <div className="flex items-center gap-1 w-16">
                        {[...Array(rating)].map((_, i) => (
                          <Star
                            key={i}
                            className="w-3 h-3 fill-yellow-400 text-yellow-400"
                          />
                        ))}
                      </div>
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-yellow-400 h-full"
                          style={{
                            width: `${(ratingDistribution[rating as keyof typeof ratingDistribution] / reviews.length) * 100}%`,
                          }}
                        />
                      </div>
                      <div className="w-12 text-right text-sm text-gray-600 dark:text-gray-400">
                        {
                          ratingDistribution[
                            rating as keyof typeof ratingDistribution
                          ]
                        }
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Filters */}
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Filtros y Ordenamiento
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <Filter className="w-4 h-4" />
                      Calificación
                    </label>
                    <Select
                      value={filterRating}
                      onValueChange={(value: string) =>
                        setFilterRating(
                          value as 'all' | '5' | '4' | '3' | '2' | '1'
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          Todas las calificaciones
                        </SelectItem>
                        <SelectItem value="5">
                          ⭐⭐⭐⭐⭐ 5 estrellas
                        </SelectItem>
                        <SelectItem value="4">⭐⭐⭐⭐ 4 estrellas</SelectItem>
                        <SelectItem value="3">⭐⭐⭐ 3 estrellas</SelectItem>
                        <SelectItem value="2">⭐⭐ 2 estrellas</SelectItem>
                        <SelectItem value="1">⭐ 1 estrella</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <ArrowUpDown className="w-4 h-4" />
                      Ordenar por
                    </label>
                    <Select
                      value={sortBy}
                      onValueChange={(value: string) =>
                        setSortBy(value as 'recent' | 'rating' | 'helpful')
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="recent">Más recientes</SelectItem>
                        <SelectItem value="rating">
                          Mayor calificación
                        </SelectItem>
                        <SelectItem value="helpful">Más útiles</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Reviews List */}
        <Card className="relative">
          <div className="absolute top-4 right-4 z-10">
            {renderMockBadge()}
          </div>
          <CardHeader>
            <CardTitle>Reseñas ({filteredReviews.length})</CardTitle>
            <CardDescription>
              {filteredReviews.length === reviews.length
                ? 'Todas las reseñas de tus actividades'
                : `${filteredReviews.length} reseña(s) con los filtros aplicados`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredReviews.length > 0 ? (
                filteredReviews.map((review) => (
                  <div
                    key={review.id}
                    className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          {review.author}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className={`w-4 h-4 ${
                                  i < review.rating
                                    ? 'fill-yellow-400 text-yellow-400'
                                    : 'text-gray-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            {review.date}
                          </span>
                        </div>
                      </div>
                      <div className="text-right text-sm text-gray-500 dark:text-gray-400">
                        {review.activity}
                      </div>
                    </div>

                    <p className="text-gray-700 dark:text-gray-300 mb-4">
                      {review.comment}
                    </p>

                    <div className="flex items-center gap-4 pt-3 border-t border-gray-200 dark:border-gray-700">
                      <button className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                        <ThumbsUp className="w-4 h-4" />
                        <span>Útil ({review.helpful})</span>
                      </button>
                      <button className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors">
                        <ThumbsDown className="w-4 h-4" />
                        <span>No útil ({review.unhelpful})</span>
                      </button>
                      <Button variant="outline" size="sm" className="ml-auto">
                        Responder
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12">
                  <p className="text-gray-600 dark:text-gray-400">
                    No hay reseñas con los filtros aplicados
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
