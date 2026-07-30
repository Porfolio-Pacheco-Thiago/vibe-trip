'use client';

import Image from 'next/image';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { cn } from '@/lib/utils';

interface ActivityImageCarouselProps {
  images: string[];
  activityName: string;
  activityId?: number;
  size?: 'small' | 'medium' | 'large';
  showViewMore?: boolean;
  showNavigation?: boolean;
  className?: string;
}

/**
 * Reusable image carousel component for activities
 * Handles image display, navigation, and "Ver más imágenes" functionality
 * 
 * @param images - Array of image URLs
 * @param activityName - Activity name for alt text
 * @param activityId - Activity ID for navigation
 * @param size - Carousel size preset (small: 128px, medium: 224px, large: 256px)
 * @param showViewMore - Show "Ver más imágenes" slide after 3 images
 * @param showNavigation - Show prev/next arrows
 */
export default function ActivityImageCarousel({
  images,
  activityName,
  activityId,
  size = 'medium',
  showViewMore = true,
  showNavigation = true,
  className,
}: ActivityImageCarouselProps) {
  const displayImages = images.length > 0 ? images : ['/placeholder.svg'];
  
  // Size configurations
  const sizeClasses = {
    small: 'h-32',
    medium: 'h-56',
    large: 'h-64',
  };
  
  const sizeSizes = {
    small: '160px',
    medium: '(max-width: 768px) 100vw, 384px',
    large: '(max-width: 768px) 100vw, 512px',
  };

  const viewMoreSizes = {
    small: 'text-sm',
    medium: 'text-lg',
    large: 'text-xl',
  };

  const navButtonSizes = {
    small: 'h-6 w-6',
    medium: 'h-8 w-8',
    large: 'h-10 w-10',
  };

  const navPositions = {
    small: 'left-1 right-1',
    medium: 'left-2 right-2',
    large: 'left-3 right-3',
  };

  return (
    <Carousel className={cn('w-full relative', className)}>
      <CarouselContent>
        {displayImages.slice(0, 3).map((img, idx) => (
          <CarouselItem key={img + idx} className="flex justify-center">
            <div className={cn('relative w-full overflow-hidden rounded-xl', sizeClasses[size])}>
              <Image
                src={img}
                alt={`${activityName} - imagen ${idx + 1}`}
                fill
                className="object-cover"
                sizes={sizeSizes[size]}
              />
            </div>
          </CarouselItem>
        ))}
        {showViewMore && displayImages.length > 3 && activityId && (
          <CarouselItem key="ver-mas" className="flex justify-center">
            <button
              className={cn(
                'relative w-full overflow-hidden rounded-xl flex items-center justify-center bg-black/60 text-white font-semibold hover:bg-black/80 transition',
                sizeClasses[size],
                viewMoreSizes[size]
              )}
              onClick={() => (window.location.href = `/activity/${activityId}`)}
              tabIndex={0}
              aria-label="Ver más imágenes"
            >
              Ver más imágenes
            </button>
          </CarouselItem>
        )}
      </CarouselContent>
      {showNavigation && displayImages.length > 1 && (
        <>
          <CarouselPrevious
            className={cn(
              'top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto z-10 bg-white/80 hover:bg-primary text-primary hover:text-white border-none shadow-sm backdrop-blur-sm disabled:opacity-0 disabled:pointer-events-none',
              navButtonSizes[size],
              size === 'small' ? 'left-1' : size === 'medium' ? 'left-2' : 'left-3'
            )}
          />
          <CarouselNext
            className={cn(
              'top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none group-hover:pointer-events-auto z-10 bg-white/80 hover:bg-primary text-primary hover:text-white border-none shadow-sm backdrop-blur-sm',
              navButtonSizes[size],
              size === 'small' ? 'right-1' : size === 'medium' ? 'right-2' : 'right-3'
            )}
          />
        </>
      )}
    </Carousel>
  );
}
