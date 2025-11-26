'use client';

import type { Activity } from '@/lib/activities-data';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { Edit2 } from 'lucide-react';
import ActivityCardGrid from './shared/activity-card-grid';

interface ActivityListProps {
  activities: Activity[];
  viewMode?: 'grid' | 'list';
  showEditButton?: boolean;
  currentEstablishmentId?: number;
  linkBasePath?: string; // Para usar /restaurant o /tour en lugar de /activity
}

export default function ActivityList({ 
  activities, 
  viewMode = 'grid',
  showEditButton = false,
  currentEstablishmentId,
  linkBasePath = '/activity',
}: ActivityListProps) {
  const [activitiesWithImages, setActivitiesWithImages] = useState<Activity[]>(activities);
  const [isLoadingImages, setIsLoadingImages] = useState(false);

  // Actualizar inmediatamente cuando cambia el array de actividades
  useEffect(() => {
    setActivitiesWithImages(activities);
  }, [activities]);

  // Cargar imágenes para las actividades visibles
  useEffect(() => {
    const loadImages = async () => {
      // Evitar cargas múltiples
      if (isLoadingImages) return;
      
      // Detectar si es un tour basado en linkBasePath
      const isTour = linkBasePath === '/tour';
      
      // Filtrar solo las actividades que necesitan imágenes
      const needsImages = activities.filter(
        activity => !activity.media?.photos || 
                   activity.media.photos.length === 0 || 
                   activity.media.photos[0].includes('placeholder')
      );
      
      // Si no hay actividades que necesiten imágenes, usar las actividades tal cual
      if (needsImages.length === 0) {
        setActivitiesWithImages(activities);
        return;
      }
      
      setIsLoadingImages(true);
      
      try {
        if (isTour) {
          // Cargar imágenes de tours en batch
          const { tourMediaService } = await import('@/services/tourMediaService');
          
          // Crear un mapa de ID -> URLs de imágenes
          const imageMap = new Map<number, string[]>();
          
          // Cargar todas las imágenes en paralelo
          await Promise.all(
            needsImages.map(async (activity) => {
              try {
                const images = await tourMediaService.getImages(activity.id);
                if (images.length > 0) {
                  const imageUrls = images.map(img => 
                    tourMediaService.getImageFileUrl(activity.id, img.id)
                  );
                  imageMap.set(activity.id, imageUrls);
                }
              } catch (error) {
                console.error(`Error loading images for tour ${activity.id}:`, error);
              }
            })
          );
          
          // Actualizar todas las actividades con las imágenes cargadas
          const updatedActivities = activities.map(activity => {
            const images = imageMap.get(activity.id);
            if (images && images.length > 0) {
              return {
                ...activity,
                media: { photos: images },
                image: images[0],
              };
            }
            return activity;
          });
          
          setActivitiesWithImages(updatedActivities);
        } else {
          // It is a restaurant
        }
      } catch (error) {
        console.error('Error in image loading process:', error);
        setActivitiesWithImages(activities);
      } finally {
        setIsLoadingImages(false);
      }
    };

    loadImages();
  }, [activities, linkBasePath]);

  if (activities.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>No hay opciones disponibles</p>
      </div>
    );
  }

  return (
    <>
      <div className={viewMode === 'list' ? 'space-y-4' : 'grid gap-6 md:grid-cols-2 lg:grid-cols-3'}>
        {activitiesWithImages.map((activity) => {
          const images = activity.media?.photos?.length
            ? activity.media.photos
            : [activity.image || '/placeholder.svg'];
          
          if (viewMode === 'list') {
            return (
              <div
                key={activity.id}
                className="flex gap-4 rounded-xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg"
              >
                <div className="flex-shrink-0 w-40 h-32">
                  <div className="relative w-full h-full overflow-hidden rounded-lg">
                    <Image
                      src={images[0]}
                      alt={activity.name}
                      fill
                      className="object-cover"
                      sizes="160px"
                      loading="lazy"
                      placeholder="blur"
                      blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2UyZThlZiIvPjwvc3ZnPg=="
                    />
                  </div>
                </div>
                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="mb-2 font-semibold text-lg text-foreground">
                      {activity.name}
                    </h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      {activity.location.city}
                    </p>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {activity.description || 'Sin descripción disponible'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center gap-4">
                      <div className="flex flex-col gap-1">
                        {/* Verified Rating - Gold Stars (Prominent) */}
                        {activity.verifiedRating !== undefined && activity.verifiedRating > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-foreground text-base">
                              {activity.verifiedRating}
                            </span>
                            <span className="text-yellow-400 text-lg">★</span>
                            {activity.verifiedReviewsCount !== undefined && activity.verifiedReviewsCount > 0 && (
                              <span className="text-xs text-muted-foreground">({activity.verifiedReviewsCount})</span>
                            )}
                          </div>
                        )}
                        {/* Unverified Rating - Silver Stars (Smaller) */}
                        {activity.unverifiedRating !== undefined && activity.unverifiedRating > 0 && (
                          <div className="flex items-center gap-1 opacity-60">
                            <span className="font-medium text-foreground text-xs">
                              {activity.unverifiedRating}
                            </span>
                            <span className="text-gray-400 text-xs">★</span>
                            {activity.unverifiedReviewsCount !== undefined && activity.unverifiedReviewsCount > 0 && (
                              <span className="text-[10px] text-muted-foreground">({activity.unverifiedReviewsCount})</span>
                            )}
                          </div>
                        )}
                        {/* Fallback to old rating display if no verified/unverified data */}
                        {(activity.verifiedRating === undefined || activity.verifiedRating === 0) && 
                         (activity.unverifiedRating === undefined || activity.unverifiedRating === 0) && 
                         activity.rating > 0 && (
                          <div className="flex items-center gap-1">
                            <span className="font-semibold text-foreground">
                              {activity.rating}
                            </span>
                            <span className="text-secondary">★</span>
                          </div>
                        )}
                      </div>
                      {activity.price > 0 && (
                        <div className="font-bold text-primary">
                          ${activity.price.toLocaleString()}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {showEditButton && (
                        <Link
                          href={`${linkBasePath}/${activity.id}/edit`}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-secondary/10 text-secondary font-medium text-sm transition-all duration-200 hover:bg-secondary hover:text-white"
                        >
                          <Edit2 className="w-4 h-4" />
                          Editar
                        </Link>
                      )}
                      <Link
                        href={`${linkBasePath}/${activity.id}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary/10 text-primary font-medium text-sm transition-all duration-200 hover:bg-primary hover:text-white"
                      >
                        Ver detalles
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <ActivityCardGrid
              key={activity.id}
              activity={activity}
              images={images}
              showEditButton={showEditButton}
              showDetailsButton={true}
              linkBasePath={linkBasePath}
            />
          );
        })}
      </div>
    </>
  );
}
