'use client';

import type { Activity } from '@/lib/activities-data';
import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Edit2 } from 'lucide-react';
import ActivityCardGrid from './shared/activity-card-grid';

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
}

// Helper para capitalizar el tipo de actividad
const capitalizeActivityType = (type: string): string => {
  return type
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('-');
};

export default function ActivityList({ activities, viewMode = 'grid' }: ActivityListProps) {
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
        {activities.slice(0, visibleCount).map((activity) => {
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
        }

        return (
          <div
            key={activity.id}
            data-activity-card
            className="group flex flex-col rounded-xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg min-h-[340px]"
          >
            <Carousel className="w-full mb-4 relative">
              <CarouselContent>
                {images.slice(0, 3).map((img, idx) => (
                  <CarouselItem
                    key={img + idx}
                    className="flex justify-center"
                  >
                    <div className="relative w-full h-56 overflow-hidden rounded-xl">
                      <Image
                        src={img}
                        alt={activity.name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 384px"
                        loading="lazy"
                        placeholder="blur"
                        blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2UyZThlZiIvPjwvc3ZnPg=="
                      />
                    </div>
                  </CarouselItem>
                ))}
                {images.length > 3 && (
                  <CarouselItem key="ver-mas" className="flex justify-center">
                    <button
                      className="relative w-full h-56 overflow-hidden rounded-xl flex items-center justify-center bg-black/60 text-white text-lg font-semibold hover:bg-black/80 transition"
                      onClick={() =>
                        (window.location.href = `/activity/${activity.id}`)
                      }
                      tabIndex={0}
                      aria-label="Ver más imágenes"
                    >
                      Ver más imágenes
                    </button>
                  </CarouselItem>
                )}
              </CarouselContent>
              <CarouselPrevious className="left-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none group-hover:pointer-events-auto z-10 bg-white/40 hover:bg-white/70 text-gray-700 hover:text-gray-900 border-none shadow-none backdrop-blur-sm disabled:opacity-0 disabled:pointer-events-none w-8 h-8 rounded-full" />
              <CarouselNext className="right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none group-hover:pointer-events-auto z-10 bg-white/40 hover:bg-white/70 text-gray-700 hover:text-gray-900 border-none shadow-none backdrop-blur-sm w-8 h-8 rounded-full" />
            </Carousel>
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <h3 className="mb-2 font-semibold text-lg text-foreground line-clamp-1">
                  {activity.name}
                </h3>
                <p className="text-base text-muted-foreground">
                  {capitalizeActivityType(activity.type)} • {activity.location.city}
                </p>
              </div>
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-1 text-base">
                  <span className="font-semibold text-foreground">
                    {activity.rating}
                  </span>
                  <span className="text-secondary">★</span>
                </div>
                <div className="font-bold text-primary text-lg">
                  ${activity.price.toLocaleString()} USD
                </div>
              </div>
              <Link
                href={`/activity/${activity.id}`}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary/10 text-primary font-medium text-sm transition-all duration-200 hover:bg-primary hover:text-white shadow-sm group/details"
              >
                <span>Ver detalles</span>
                <svg
                  className="w-4 h-4 transition-transform duration-200 group-hover/details:translate-x-1"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
