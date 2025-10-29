'use client';

import type { Activity } from '@/lib/activities-data';
import Link from 'next/link';
import Image from 'next/image';

interface TrendingCarouselProps {
  activities: Activity[];
}

export default function TrendingCarousel({
  activities,
}: TrendingCarouselProps) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 lg:grid lg:grid-cols-3 lg:overflow-visible">
      {activities.map((activity) => (
        <Link
          key={activity.id}
          href={`/activity/${activity.id}`}
          className="min-w-[280px] flex-shrink-0 lg:min-w-0"
        >
          <div className="group relative overflow-hidden rounded-lg shadow-md transition-shadow hover:shadow-lg">
            <div className="relative h-[180px] lg:h-[240px]">
              <Image
                src={activity.image || '/placeholder.svg'}
                alt={activity.name}
                fill
                className="object-cover transition-transform group-hover:scale-105"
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
  );
}
