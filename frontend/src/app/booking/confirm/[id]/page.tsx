import { getActivityById } from '@/lib/activities-data';
import { notFound } from 'next/navigation';
import BookingConfirmation from '@/components/booking/booking-confirmation';

interface BookingConfirmationPageProps {
  params: Promise<{ id: string }>;
}

export default async function BookingConfirmationPage({
  params,
}: BookingConfirmationPageProps) {
  const { id } = await params;
  const activity = getActivityById(Number.parseInt(id));

  if (!activity) {
    notFound();
  }

  return <BookingConfirmation activity={activity} />;
}
