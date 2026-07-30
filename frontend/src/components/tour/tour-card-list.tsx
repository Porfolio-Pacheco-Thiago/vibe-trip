'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Calendar, Edit2, Eye, Trash2 } from 'lucide-react';
import TourImageCarousel from './shared/tour-image-carousel';

interface TourCardListProps {
  tour: {
    id: number;
    agency_id: number;
    name: string;
    description?: string;
  };
  images: string[];
  showEditButton?: boolean;
  showDeleteButton?: boolean;
  showSeeReservationsButton?: boolean;
}

/**
 * Reusable tour card component for list view
 * Used in both public tour list and establishment "Mis Toures"
 */
export default function TourCardList({
  tour,
  images,
  showEditButton = false,
  showDeleteButton = false,
  showSeeReservationsButton = false,
}: TourCardListProps) {
  return (
    <div className="group flex gap-4 rounded-xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg">
      {/* Image Section with Carousel */}
      <div className="flex-shrink-0 w-40 h-32">
        <TourImageCarousel
          images={images}
          tourName={tour.name}
          tourId={tour.id}
          size="small"
          showViewMore={true}
          showNavigation={true}
        />
      </div>

      {/* Content Section */}
      <div className="flex-1 flex flex-col justify-between">
        <div>
          <h3 className="mb-2 font-semibold text-lg text-foreground">
            {tour.name}
          </h3>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {tour.description || 'Sin descripción disponible'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 mt-4">
          {showEditButton && (
            <Link href={`/tour/${tour.id}/edit`}>
              <Button size="sm" variant="outline" className="gap-2">
                <Edit2 className="h-4 w-4" />
                Editar
              </Button>
            </Link>
          )}
          <Link href={`/tour/${tour.id}`}>
            <Button size="sm" variant="outline" className="gap-2">
              <Eye className="h-4 w-4" />
              Ver pública
            </Button>
          </Link>
          {showDeleteButton && (
            <Button
              size="sm"
              variant="outline"
              className="gap-2 text-destructive opacity-50 cursor-not-allowed"
              disabled
            >
              <Trash2 className="h-4 w-4" />
              Desactivar
            </Button>
          )}
          {showSeeReservationsButton && (
            <Link href={`/tours-agency/${tour.agency_id}/reservations/${tour.id}`}>
              <Button size="sm" variant="outline" className="gap-2">
                <Calendar className="h-4 w-4" />
                Ver Reservas
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
