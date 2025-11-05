import { notFound } from 'next/navigation';
// Update the import path below to the correct relative or absolute path where 'public-establishment-view' actually exists.
// Update the import path below to the correct relative or absolute path where 'public-establishment-view' actually exists.
import PublicEstablishmentView from '@/components/establishment/public-establishment-view';
import { establishmentService } from '@/services/establishmentService';

interface EstablishmentPageProps {
  params: Promise<{ id: string }>;
}

export default async function PublicEstablishmentPage({ params }: EstablishmentPageProps) {
  const { id } = await params;
  const establishmentId = Number.parseInt(id);

  if (isNaN(establishmentId)) {
    notFound();
  }

  try {
    const establishment = await establishmentService.getPublicEstablishment(establishmentId);
    return <PublicEstablishmentView establishmentId={establishmentId} initialData={establishment} />;
  } catch (error) {
    console.error('Error al obtener establecimiento:', error);
    notFound();
  }
}
