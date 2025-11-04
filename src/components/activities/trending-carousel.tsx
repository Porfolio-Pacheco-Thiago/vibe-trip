'use client';

import { useState, useEffect } from 'react';
import type { Activity } from '@/lib/activities-data';
import Link from 'next/link';
import Image from 'next/image';

interface TrendingCarouselProps {
  activities: Activity[];
}

// Helper para capitalizar el tipo de actividad
const capitalizeActivityType = (type: string): string => {
  return type
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('-');
};

export default function TrendingCarousel({
  activities,
}: TrendingCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Auto-rotate carousel every 5 seconds
  useEffect(() => {
    if (activities.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activities.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [activities.length]);

  // Show 3 items at a time, rotating through all activities
  const getVisibleActivities = () => {
    const visible = [];
    for (let i = 0; i < 3; i++) {
      visible.push(activities[(currentIndex + i) % activities.length]);
    }
    return visible;
  };

  const visibleActivities = getVisibleActivities();

  return (
    <div className="relative">
      <div className="flex gap-4 overflow-hidden">
        {visibleActivities.map((activity, idx) => (
          <Link
            key={`${activity.id}-${currentIndex}-${idx}`}
            href={`/activity/${activity.id}`}
            className="flex-1 min-w-0"
          >
            <div className="group relative overflow-hidden rounded-lg shadow-md transition-all duration-500 hover:shadow-lg">
              <div className="relative h-[180px] lg:h-[240px]">
                <Image
                  src={activity.image || '/placeholder.svg'}
                  alt={activity.name}
                  fill
                  className="object-cover transition-transform group-hover:scale-105"
                  loading="lazy"
                  placeholder="blur"
                  blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2UyZThlZiIvPjwvc3ZnPg=="
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

                <div className="absolute right-3 top-3 rounded bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                  POPULAR
                </div>

                {/* Activity Info Overlay */}
                <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                  <h3 className="mb-2 text-lg font-bold leading-tight">
                    {activity.name}
                  </h3>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-semibold">
                        {activity.rating}
                      </span>
                      <span className="text-sm">★</span>
                      <span className="text-xs opacity-90">
                        ({activity.reviews} reseñas)
                      </span>
                    </div>
                    <div className="text-lg font-bold">
                      ${activity.price.toLocaleString()} USD
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
