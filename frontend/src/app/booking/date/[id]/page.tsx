import { getActivityById } from '@/lib/activities-data';
import { notFound } from 'next/navigation';
import DateSelection from '@/components/booking/date-selection';

interface DateSelectionPageProps {
  params: Promise<{ id: string }>;
}

export default async function DateSelectionPage({
  params,
}: DateSelectionPageProps) {
  const { id } = await params;
  const activity = getActivityById(Number.parseInt(id));

  if (!activity) {
    notFound();
  }

  return <DateSelection activity={activity} />;
}
