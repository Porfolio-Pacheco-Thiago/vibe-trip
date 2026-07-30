import { notFound } from 'next/navigation';
import TourDetails from '@/components/tour/tour-details';
import { tourService, type AppTour } from '@/services/tourService';

interface TourPageProps {
  params: Promise<{ id: string }>;
}

export default async function TourPage({ params }: TourPageProps) {
  const { id } = await params;
  const tourId = Number.parseInt(id);

  try {
    const tour = await tourService.fetchAppTourById(tourId);
    return <TourDetails tour={tour as AppTour} />;
  } catch (error) {
    console.error('Error al obtener tour:', error);
    notFound();
  }
}
