import { notFound } from 'next/navigation';
import { establishmentService } from '@/services/establishmentService';
import { establishmentMediaService } from '@/services/establishmentMediaService';
import { activityService } from '@/services/activityService';
import EstablishmentPublicProfileClient from './profile-client';

interface PublicEstablishmentPageProps {
  params: Promise<{ id: string }>;
}

export default async function PublicEstablishmentPage({ params }: PublicEstablishmentPageProps) {
  const { id } = await params;
  const establishmentId = Number.parseInt(id);

  if (isNaN(establishmentId)) {
    notFound();
  }

  try {
    // Fetch all data in parallel on the server
    const [establishment, images, activities] = await Promise.all([
      establishmentService.getPublicEstablishment(establishmentId),
      establishmentMediaService.getImages(establishmentId),
      activityService.fetchEstablishmentAppActivities(establishmentId, ''),
    ]);

    return (
      <EstablishmentPublicProfileClient
        establishment={establishment}
        initialImages={images}
        initialActivities={activities}
      />
    );
  } catch (error) {
    console.error('Error al obtener establecimiento:', error);
    notFound();
  }
}
