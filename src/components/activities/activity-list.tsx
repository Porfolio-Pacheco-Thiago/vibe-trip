'use client';

import type { Activity } from '@/lib/activities-data';
import Link from 'next/link';
import Image from 'next/image';

interface ActivityListProps {
  activities: Activity[];
}

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

export default function ActivityList({ activities }: ActivityListProps) {
  const PAGE_SIZE = 9; // 3 filas de 3 columnas
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  if (activities.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>No hay opciones disponibles</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {activities.slice(0, visibleCount).map((activity) => {
          const images = activity.media?.photos?.length
            ? activity.media.photos
            : [activity.image || '/placeholder.svg'];
          return (
            <div
              key={activity.id}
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
                <CarouselPrevious className="left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto z-10 bg-white/80 hover:bg-primary text-primary hover:text-white border-none shadow-sm backdrop-blur-sm disabled:opacity-0 disabled:pointer-events-none" />
                <CarouselNext className="right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto z-10 bg-white/80 hover:bg-primary text-primary hover:text-white border-none shadow-sm backdrop-blur-sm" />
              </Carousel>
              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <h3 className="mb-2 font-semibold text-lg text-foreground line-clamp-1">
                    {activity.name}
                  </h3>
                  <p className="text-base text-muted-foreground">
                    {activity.type} • {activity.location.city}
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
