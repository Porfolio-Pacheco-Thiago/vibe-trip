'use client';

import { useAuthToken } from '@/hooks/use-auth-token';
import TourForm from '@/components/tour/tour-form';
import TourFormPageLayout from '@/components/tour/tour-form-page-layout';
import { PageLoading } from '@/components/shared/loading-wrappers';
import { useSearchParams } from 'next/navigation';

/**
 * Create Tour Page
 * Allows tours agencies to create new tours
 */
export default function CreateTourPage() {
  const { token, loading } = useAuthToken({
    redirectTo: '/auth/login',
    required: true,
  });
  
  const searchParams = useSearchParams();
  const agencyId = searchParams.get('agencyId');

  if (loading) {
    return <PageLoading message="Verificando autenticación..." size="md" />;
  }

  if (!token) {
    return null;
  }

  return (
    <TourFormPageLayout
      title="Crear Nuevo Tour"
      subtitle="Completa el formulario para agregar un nuevo tour a VibeTrip"
      showBackButton={false}
    >
      <TourForm 
        token={token} 
        agencyId={agencyId ? Number(agencyId) : undefined}
      />
    </TourFormPageLayout>
  );
}
