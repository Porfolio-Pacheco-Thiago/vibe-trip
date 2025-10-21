import { getActivityById } from '@/lib/activities-data';
import { notFound } from 'next/navigation';
import ActivityDetails from '@/components/activities/activity-details';

interface ActivityPageProps {
  params: Promise<{ id: string }>;
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  const { id } = await params;
  const activity = getActivityById(Number.parseInt(id));

  if (!activity) {
    notFound();
  }

  return <ActivityDetails activity={activity} />;
}
