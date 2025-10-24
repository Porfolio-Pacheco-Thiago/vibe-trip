import { notFound } from 'next/navigation';
import ActivityDetails from '@/components/activities/activity-details';
import { activityService, type AppActivity } from '@/services/activityService';

interface ActivityPageProps {
  params: Promise<{ id: string }>;
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  const { id } = await params;
  const activityId = Number.parseInt(id);

  try {
    const activity = await activityService.fetchAppActivityById(activityId);
    return <ActivityDetails activity={activity as AppActivity} />;
  } catch (error) {
    console.error('Error al obtener actividad:', error);
    notFound();
  }
}
