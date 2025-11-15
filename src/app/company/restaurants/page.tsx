'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/auth-context';
import { establishmentService, type RestaurantOut } from '@/services/establishmentService';
import { BackButton } from '@/components/shared';
import { 
  UtensilsCrossed, 
  Plus, 
  MapPin, 
  Phone, 
  Mail, 
  Star,
  Users,
  AlertCircle,
  Edit
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

interface RestaurantWithImage extends RestaurantOut {
  imageUrl?: string;
}

export default function MyRestaurantsPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const [restaurants, setRestaurants] = useState<RestaurantWithImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRestaurants = async () => {
      if (authLoading) return;

      if (!token || user?.role !== 'company') {
        router.push('/auth/login');
        return;
      }

      try {
        setLoading(true);
        const ownerData = await establishmentService.getCurrentUser(token);
        const ownerRestaurants = await establishmentService.getOwnerRestaurants(ownerData.id);
        
        // Cargar imágenes para cada restaurante
        const restaurantsWithImages = await Promise.all(
          ownerRestaurants.map(async (restaurant) => {
            try {
              const images = await establishmentService.getRestaurantImages(restaurant.id);
              return {
                ...restaurant,
                imageUrl: images.length > 0 
                  ? establishmentService.getRestaurantImageUrl(restaurant.id, images[0].id)
                  : undefined
              };
            } catch {
              return { ...restaurant, imageUrl: undefined };
            }
          })
        );

        setRestaurants(restaurantsWithImages);
      } catch (err) {
        console.error('Error loading restaurants:', err);
        setError('Error al cargar los restaurantes');
      } finally {
        setLoading(false);
      }
    };

    fetchRestaurants();
  }, [authLoading, token, user?.role, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <Skeleton className="h-10 w-48 mb-8" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-80 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <BackButton />
          <Card className="p-8 mt-6 text-center bg-destructive/5 border-destructive/20">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-2">Error al cargar</h3>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/30 via-white to-red-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <BackButton />
        
        {/* Header */}
        <div className="mt-6 mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
              Mis Restaurantes
            </h1>
            <p className="text-muted-foreground dark:text-gray-300">
              Administrá y gestioná todos tus restaurantes
            </p>
          </div>
          <Button
            onClick={() => router.push('/company/establishments/create')}
            className="gap-2 shadow-lg"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden sm:inline">Agregar Restaurante</span>
            <span className="sm:hidden">Agregar</span>
          </Button>
        </div>

        {/* Restaurants Grid */}
        {restaurants.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
                <UtensilsCrossed className="w-10 h-10 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">
                  No tenés restaurantes todavía
                </h3>
                <p className="text-muted-foreground mb-4">
                  Creá tu primer restaurante para empezar a recibir reservas
                </p>
                <Button
                  onClick={() => router.push('/company/establishments/create')}
                  className="gap-2"
                >
                  <Plus className="w-5 h-5" />
                  Crear Restaurante
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((restaurant) => (
              <Card 
                key={restaurant.id} 
                className="group overflow-hidden hover:shadow-xl transition-all duration-300 border-border/50 hover:border-primary/20"
              >
                <div className="relative h-48 bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20">
                  {restaurant.imageUrl ? (
                    <Image
                      src={restaurant.imageUrl}
                      alt={restaurant.title}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <UtensilsCrossed className="w-16 h-16 text-muted-foreground/30" />
                    </div>
                  )}
                  <div className="absolute top-3 right-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="gap-2 shadow-lg"
                      onClick={() => router.push(`/restaurant/${restaurant.id}/profile/edit`)}
                    >
                      <Edit className="w-4 h-4" />
                      Editar
                    </Button>
                  </div>
                </div>
                
                <CardContent className="p-5">
                  <div className="mb-3">
                    <Link 
                      href={`/restaurant/${restaurant.id}`}
                      className="text-xl font-bold text-foreground hover:text-primary transition-colors mb-2 block"
                    >
                      {restaurant.title}
                    </Link>
                    {restaurant.review_score && (
                      <div className="flex items-center gap-1 text-sm">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        <span className="font-semibold">{restaurant.review_score.toFixed(1)}</span>
                        <span className="text-muted-foreground">de 5</span>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                    {restaurant.description}
                  </p>

                  <div className="space-y-2 text-sm">
                    {restaurant.formatted_address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground line-clamp-1">
                          {restaurant.formatted_address}
                        </span>
                      </div>
                    )}
                    {restaurant.capacity && (
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          Capacidad: {restaurant.capacity} personas
                        </span>
                      </div>
                    )}
                    {restaurant.contact_phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {restaurant.contact_phone}
                        </span>
                      </div>
                    )}
                    {restaurant.contact_email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground line-clamp-1">
                          {restaurant.contact_email}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
