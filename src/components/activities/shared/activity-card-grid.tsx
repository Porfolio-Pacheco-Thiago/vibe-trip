'use client';

import Link from 'next/link';
import { Edit2, Eye, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ActivityImageCarousel from './activity-image-carousel';

interface ActivityCardGridProps {
  activity: {
    id: number;
    name: string;
    type: string;
    rating: number;
    price: number;
    location: {
      city: string;
    };
  };
  images: string[];
  showEditButton?: boolean;
  showDetailsButton?: boolean;
  linkBasePath?: string;
}

/**
 * Grid view activity card component
 * Used in the main activities list grid layout
 */
export default function ActivityCardGrid({
  activity,
  images,
  showEditButton = false,
  showDetailsButton = true,
  linkBasePath = '/activity',
}: ActivityCardGridProps) {
  return (
    <div className="group flex flex-col rounded-xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg min-h-[340px]">
      <ActivityImageCarousel
        images={images}
        activityName={activity.name}
        activityId={activity.id}
        size="medium"
        showViewMore={true}
        showNavigation={true}
        className="mb-4"
      />
      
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
        
        <div className="mt-4 flex flex-col gap-2">
          {showEditButton && (
            <Link
              href={`${linkBasePath}/${activity.id}/edit`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-secondary/10 text-secondary font-medium text-sm transition-all duration-200 hover:bg-secondary hover:text-white shadow-sm group/edit"
            >
              <Edit2 className="w-4 h-4" />
              <span>Editar</span>
            </Link>
          )}
          {showDetailsButton && (
            <Link
              href={`${linkBasePath}/${activity.id}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-primary/10 text-primary font-medium text-sm transition-all duration-200 hover:bg-primary hover:text-white shadow-sm group/details"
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
          )}
        </div>
      </div>
    </div>
  );
}
