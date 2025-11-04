'use client';

import { useAuthToken } from '@/hooks/use-auth-token';
import ActivityForm from '@/components/activities/activity-form';
import ActivityFormPageLayout from '@/components/activities/activity-form-page-layout';
import { PageLoading } from '@/components/shared/loading-wrappers';

/**
 * Create Activity Page
 * Allows establishments to create new activities
 */
export default function CreateActivityPage() {
  const { token, loading } = useAuthToken({
    redirectTo: '/auth/login',
    required: true,
  });

  if (loading) {
    return <PageLoading message="Verificando autenticación..." size="md" />;
  }

  if (!token) {
    return null;
  }

  return (
    <ActivityFormPageLayout
      title="Crear Nueva Actividad"
      subtitle="Completa el formulario para agregar una nueva actividad a VibeTrip"
      showBackButton={false}
    >
      <ActivityForm token={token} />
    </ActivityFormPageLayout>
  );
}
