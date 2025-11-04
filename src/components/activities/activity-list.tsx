'use client';

import type { Activity } from '@/lib/activities-data';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Edit2 } from 'lucide-react';
import ActivityCardGrid from './shared/activity-card-grid';
import { activityService } from '@/services/activityService';

interface ActivityListProps {
  activities: Activity[];
  viewMode?: 'grid' | 'list';
  showEditButton?: boolean;
  currentEstablishmentId?: number;
}

export default function ActivityList({ 
  activities, 
  viewMode = 'grid',
  showEditButton = false,
  currentEstablishmentId,
}: ActivityListProps) {
  const PAGE_SIZE = 9; // 3 filas de 3 columnas
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activitiesWithImages, setActivitiesWithImages] = useState<Activity[]>(activities);
  const [loadingImages, setLoadingImages] = useState(false);

  // Cargar imágenes para las actividades visibles
  useEffect(() => {
    const loadImages = async () => {
      if (loadingImages) return;
      
      setLoadingImages(true);
      const visibleActivities = activities.slice(0, visibleCount);
      
      const updatedActivities = await Promise.all(
        visibleActivities.map(async (activity) => {
          // Si ya tiene imágenes cargadas (no placeholder), no volver a cargar
          if (activity.media?.photos && activity.media.photos.length > 0 && !activity.media.photos[0].includes('placeholder')) {
            return activity;
          }

          try {
            const images = await activityService.loadActivityImages(activity.id);
            if (images.length > 0) {
              return {
                ...activity,
                media: { photos: images },
                image: images[0],
              };
            }
          } catch (error) {
            console.error(`Error loading images for activity ${activity.id}:`, error);
          }
          
          return activity;
        })
      );

      setActivitiesWithImages(updatedActivities);
      setLoadingImages(false);
    };

    loadImages();
  }, [activities, visibleCount]);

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
                      {activity.type} • {activity.location.city}
                    </p>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {activity.description || 'Sin descripción disponible'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1">
                        <span className="font-semibold text-foreground">
                          {activity.rating}
                        </span>
                        <span className="text-secondary">★</span>
                      </div>
                      <div className="font-bold text-primary">
                        ${activity.price.toLocaleString()}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {showEditButton && (
                        <Link
                          href={`/activity/${activity.id}/edit`}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-secondary/10 text-secondary font-medium text-sm transition-all duration-200 hover:bg-secondary hover:text-white"
                        >
                          <Edit2 className="w-4 h-4" />
                          Editar
                        </Link>
                      )}
                      <Link
                        href={`/activity/${activity.id}`}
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
            />
          );
        })}
      </div>
      {visibleCount < activities.length && (
        <div className="flex justify-center mt-8">
          <Button
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            size="lg"
          >
            Mostrar más
          </Button>
        </div>
      )}
    </>
  );
}
