import { notFound } from 'next/navigation';
import { establishmentService } from '@/services/establishmentService';
import { EstablishmentPublicProfile } from '@/components/business/establishment-public-profile';

interface EstablishmentPageProps {
  params: Promise<{ id: string }>;
}

export default async function EstablishmentPublicPage({ params }: EstablishmentPageProps) {
  const { id } = await params;
  const establishmentId = Number.parseInt(id);

  try {
    const establishment = await establishmentService.getPublicEstablishment(establishmentId);
    return <EstablishmentPublicProfile establishment={establishment} />;
  } catch (error) {
    console.error('Error al obtener establecimiento:', error);
    notFound();
  }
}
