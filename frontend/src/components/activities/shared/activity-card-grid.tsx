'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Edit2 } from 'lucide-react';
import { memo } from 'react';

interface ActivityCardGridProps {
  activity: {
    id: number;
    name: string;
    rating: number;
    price: number;
    location: {
      city: string;
    };
    verifiedRating?: number;
    unverifiedRating?: number;
    verifiedReviewsCount?: number;
    unverifiedReviewsCount?: number;
  };
  images: string[];
  showEditButton?: boolean;
  showDetailsButton?: boolean;
  linkBasePath?: string;
}

/**
 * Grid view activity card component
 * Used in the main activities list grid layout
 * Memoized to prevent unnecessary re-renders when only images change
 */
function ActivityCardGrid({
  activity,
  images,
  showEditButton = false,
  showDetailsButton = true,
  linkBasePath = '/activity',
}: ActivityCardGridProps) {
  const mainImage = images[0] || '/placeholder.svg';
  
  return (
    <div className="group flex flex-col rounded-xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg min-h-[340px]">
      
      <div className="relative w-full h-56 mb-4 overflow-hidden rounded-xl">
        <Image
          key={mainImage}
          src={mainImage}
          alt={activity.name}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 384px"
          loading="lazy"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between">
        <div>
          <h3 className="mb-2 font-semibold text-lg text-foreground line-clamp-1">
            {activity.name}
          </h3>
          <p className="text-base text-muted-foreground">
            {activity.location.city}
          </p>
        </div>
        
        <div className="flex items-center justify-between mt-2">
          <div className="flex flex-col gap-1">
            {/* Verified Rating - Gold Stars (Prominent) */}
            {activity.verifiedRating !== undefined && activity.verifiedRating > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-foreground text-lg">
                  {activity.verifiedRating}
                </span>
                <span className="text-yellow-400 text-xl">★</span>
                {activity.verifiedReviewsCount !== undefined && activity.verifiedReviewsCount > 0 && (
                  <span className="text-xs text-muted-foreground">({activity.verifiedReviewsCount})</span>
                )}
              </div>
            )}
            {/* Unverified Rating - Silver Stars (Smaller) */}
            {activity.unverifiedRating !== undefined && activity.unverifiedRating > 0 && (
              <div className="flex items-center gap-1 opacity-60">
                <span className="font-medium text-foreground text-sm">
                  {activity.unverifiedRating}
                </span>
                <span className="text-gray-400 text-sm">★</span>
                {activity.unverifiedReviewsCount !== undefined && activity.unverifiedReviewsCount > 0 && (
                  <span className="text-xs text-muted-foreground">({activity.unverifiedReviewsCount})</span>
                )}
              </div>
            )}
            {/* Fallback to old rating display if no verified/unverified data */}
            {(activity.verifiedRating === undefined || activity.verifiedRating === 0) && 
             (activity.unverifiedRating === undefined || activity.unverifiedRating === 0) && 
             activity.rating > 0 && (
              <div className="flex items-center gap-1 text-base">
                <span className="font-semibold text-foreground">
                  {activity.rating}
                </span>
                <span className="text-secondary">★</span>
              </div>
            )}
          </div>
          {activity.price > 0 && (
            <div className="font-bold text-primary text-lg">
              ${activity.price.toLocaleString()} USD
            </div>
          )}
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

// Memoize to prevent re-renders when only images change
export default memo(ActivityCardGrid, (prevProps, nextProps) => {
  // Only re-render if essential data changes, not just images
  return (
    prevProps.activity.id === nextProps.activity.id &&
    prevProps.activity.name === nextProps.activity.name &&
    prevProps.activity.rating === nextProps.activity.rating &&
    prevProps.activity.price === nextProps.activity.price &&
    prevProps.activity.location.city === nextProps.activity.location.city &&
    prevProps.activity.verifiedRating === nextProps.activity.verifiedRating &&
    prevProps.activity.unverifiedRating === nextProps.activity.unverifiedRating &&
    prevProps.activity.verifiedReviewsCount === nextProps.activity.verifiedReviewsCount &&
    prevProps.activity.unverifiedReviewsCount === nextProps.activity.unverifiedReviewsCount &&
    prevProps.images[0] === nextProps.images[0] // Only check first image
  );
});
