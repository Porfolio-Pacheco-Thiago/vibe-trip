'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { tourService } from '@/services/tourService';
import { getErrorMessage } from '@/lib/error-handler';
import ReviewList from '@/components/reviews/review-list';

export default function TourReviewsDetailPage() {
  const params = useParams();
  const tourId = Number(params.tourId);
  const { token } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [tourName, setTourName] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTourName = async () => {
      if (!tourId || !token) {
        return;
      }

      try {
        setLoading(true);
        const tourData = await tourService.getTourById(tourId);
        setTourName(tourData.title || 'Tour');
      } catch (err) {
        console.error('Error fetching tour:', err);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    fetchTourName();
  }, [tourId, token]);

  return (
    <RouteGuard requiredRole="company">
      <div className="container mx-auto py-8 px-4">
        {error && (
          <div className="mb-6">
            <Alert variant="destructive" appearance="light" close={true} onClose={() => setError(null)}>
              <AlertIcon>
                <CircleAlert />
              </AlertIcon>
              <AlertContent>
                <AlertTitle>Error</AlertTitle>
                <p className="text-sm mt-1">{error}</p>
              </AlertContent>
            </Alert>
          </div>
        )}

        {!loading && (
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Reseñas de {tourName}
            </h1>
            <p className="text-muted-foreground">
              Gestiona las reseñas de tu tour
            </p>
          </div>
        )}

        <ReviewList
          entityId={tourId}
          isTour={true}
          showDeleteButton={false}
          isEstablishmentOwner={true}
        />
      </div>
    </RouteGuard>
  );
}
