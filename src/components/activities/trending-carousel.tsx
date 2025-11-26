'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { trendingService, type TrendingActivity } from '@/services/trendingService';
import { establishmentService } from '@/services/establishmentService';
import { TrendingUp, Star } from 'lucide-react';

interface TrendingCarouselProps {
  /**
   * Tipo de trending a mostrar
   * - 'restaurants': Top 3 restaurantes
   * - 'tours': Top 3 tours
   * - 'global': Top 3 global (mezclando ambos)
   */
  type?: 'restaurants' | 'tours' | 'global';
  token?: string;
}

interface TrendingWithImage extends TrendingActivity {
  imageUrl?: string;
}

export default function TrendingCarousel({
  type = 'global',
  token,
}: TrendingCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [trendingActivities, setTrendingActivities] = useState<TrendingWithImage[]>([]);
  const [loading, setLoading] = useState(true);

  // Cargar trending activities con imágenes
  useEffect(() => {
    const loadTrending = async () => {
      setLoading(true);
      
      try {
        let trending: TrendingActivity[] = [];
        
        // Obtener trending según el tipo
        switch (type) {
          case 'restaurants':
            trending = await trendingService.getTrendingRestaurants(token);
            break;
          case 'tours':
            trending = await trendingService.getTrendingTours(token);
            break;
          case 'global':
          default:
            trending = await trendingService.getTrendingGlobal(token);
            break;
        }

        // Cargar imágenes para cada actividad
        const trendingWithImages = await Promise.all(
          trending.map(async (activity) => {
            let imageUrl: string | undefined;
            
            try {
              if (activity.type === 'restaurant') {
                const images = await establishmentService.getRestaurantImages(activity.id);
                if (images.length > 0) {
                  imageUrl = establishmentService.getRestaurantImageUrl(activity.id, images[0].id);
                }
              } else if (activity.type === 'tour') {
                const images = await establishmentService.getTourImages(activity.id);
                if (images.length > 0) {
                  imageUrl = establishmentService.getTourImageUrl(activity.id, images[0].id);
                }
              }
            } catch (error) {
              console.error(`Error loading image for ${activity.type} ${activity.id}:`, error);
            }
            
            return { ...activity, imageUrl };
          })
        );

        setTrendingActivities(trendingWithImages);
      } catch (error) {
        console.error('Error loading trending activities:', error);
      } finally {
        setLoading(false);
      }
    };

    loadTrending();
  }, [type, token]);

  // Auto-rotate carousel every 5 seconds
  useEffect(() => {
    if (trendingActivities.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % trendingActivities.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [trendingActivities.length]);

  // Show 3 items at a time, rotating through all activities
  const getVisibleActivities = () => {
    if (trendingActivities.length === 0) return [];
    
    const visible = [];
    for (let i = 0; i < Math.min(3, trendingActivities.length); i++) {
      visible.push(trendingActivities[(currentIndex + i) % trendingActivities.length]);
    }
    return visible;
  };

  const visibleActivities = getVisibleActivities();

  // Loading state
  if (loading) {
    return (
      <div className="relative">
        <div className="flex gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex-1 h-[180px] lg:h-[240px] bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  // Empty state
  if (trendingActivities.length === 0) {
    return (
      <div className="relative">
        <div className="flex items-center justify-center h-[180px] lg:h-[240px] bg-muted rounded-lg">
          <div className="text-center">
            <TrendingUp className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
            <p className="text-muted-foreground">No hay actividades trending disponibles</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="flex gap-4 overflow-hidden">
        {visibleActivities.map((activity, idx) => {
          const href = activity.type === 'restaurant' 
            ? `/restaurant/${activity.id}` 
            : `/tour/${activity.id}`;
          
          return (
            <Link
              key={`${activity.id}-${activity.type}-${currentIndex}-${idx}`}
              href={href}
              className="flex-1 min-w-0"
            >
              <div className="group relative overflow-hidden rounded-lg shadow-md transition-all duration-500 hover:shadow-lg">
                <div className="relative h-[180px] lg:h-[240px]">
                  <Image
                    src={activity.imageUrl || '/placeholder.svg'}
                    alt={activity.title}
                    fill
                    className="object-cover transition-transform group-hover:scale-105"
                    loading="lazy"
                    placeholder="blur"
                    blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2UyZThlZiIvPjwvc3ZnPg=="
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

                  <div className="absolute right-3 top-3 rounded bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" />
                    TRENDING
                  </div>

                  {/* Activity Info Overlay */}
                  <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                    <h3 className="mb-2 text-lg font-bold leading-tight line-clamp-2">
                      {activity.title}
                    </h3>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                        <span className="text-sm font-semibold">
                          {activity.verified_average_rating.toFixed(1)}
                        </span>
                        <span className="text-xs opacity-90">
                          ({activity.verified_reviews_count} verificadas)
                        </span>
                      </div>
                      <div className="text-xs uppercase font-semibold px-2 py-1 bg-white/20 rounded">
                        {activity.type === 'restaurant' ? 'Restaurant' : 'Tour'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
