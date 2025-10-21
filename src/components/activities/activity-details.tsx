'use client';

import type { Activity } from '@/lib/activities-data';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useBooking } from '@/contexts/booking-context';
import { ArrowLeft, MapPin, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

interface ActivityDetailsProps {
  activity: Activity;
}

export default function ActivityDetails({ activity }: ActivityDetailsProps) {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const { setSelectedActivity } = useBooking();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const handleReserve = () => {
    setSelectedActivity(activity);

    if (isLoggedIn) {
      router.push(`/booking/date/${activity.id}`);
    } else {
      router.push('/register');
    }
  };

  const allMedia = [
    ...(activity.media?.photos || [activity.image]),
    ...(activity.media?.videos || []),
  ];

  return (
    <main className="min-h-screen bg-background">
      {/* Mobile Layout */}
      <div className="lg:hidden">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 p-4 text-foreground hover:text-primary"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="font-medium">Volver</span>
        </button>

        <div className="relative">
          <div className="relative h-[300px] w-full">
            <Image
              src={allMedia[currentImageIndex] || '/placeholder.svg'}
              alt={activity.name}
              fill
              className="object-cover"
            />
            {activity.trending && (
              <div className="absolute right-4 top-4 rounded bg-secondary px-4 py-2 text-sm font-bold text-secondary-foreground">
                TRENDING
              </div>
            )}
          </div>

          {allMedia.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-2">
              {allMedia.map((media, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentImageIndex(index)}
                  className={`relative h-16 w-16 flex-shrink-0 overflow-hidden rounded border-2 ${
                    currentImageIndex === index
                      ? 'border-primary'
                      : 'border-border'
                  }`}
                >
                  <Image
                    src={media || '/placeholder.svg'}
                    alt={`Media ${index + 1}`}
                    fill
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4">
          <h1 className="mb-2 text-2xl font-bold text-foreground">
            {activity.name}
          </h1>

          <div className="mb-4 flex items-center gap-4">
            <div className="flex items-center gap-1">
              <span className="text-lg font-semibold text-foreground">
                {activity.rating}
              </span>
              <span className="text-lg text-secondary">★</span>
              <span className="text-sm text-muted-foreground">
                ({activity.reviews} reseñas)
              </span>
            </div>
            <span className="rounded-full bg-tertiary px-3 py-1 text-sm font-medium text-tertiary-foreground">
              {activity.type}
            </span>
          </div>

          <div className="mb-6">
            <h2 className="mb-2 text-lg font-bold text-foreground">
              Descripción
            </h2>
            <p className="leading-relaxed text-muted-foreground">
              {activity.description}
            </p>
          </div>

          <div className="mb-6">
            <h2 className="mb-2 text-lg font-bold text-foreground">Precio</h2>
            <p className="text-2xl font-bold text-primary">
              ${activity.price.toLocaleString()}
            </p>
            <p className="text-sm text-muted-foreground">por persona</p>
          </div>

          <div className="mb-6">
            <h2 className="mb-2 text-lg font-bold text-foreground">Horarios</h2>
            <p className="text-muted-foreground">{activity.schedule}</p>
          </div>

          <div className="mb-6">
            <h2 className="mb-3 text-lg font-bold text-foreground">
              Ubicación
            </h2>
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
                <div>
                  <p className="text-muted-foreground">
                    {activity.location.address}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {activity.location.neighborhood}, {activity.location.city}
                  </p>
                  {activity.location.reference && (
                    <p className="mt-1 text-sm italic text-muted-foreground">
                      {activity.location.reference}
                    </p>
                  )}
                </div>
              </div>

              {activity.location.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-5 w-5 text-primary" />
                  <a
                    href={`tel:${activity.location.phone}`}
                    className="text-muted-foreground hover:text-primary"
                  >
                    {activity.location.phone}
                  </a>
                </div>
              )}

              {activity.location.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-primary" />
                  <a
                    href={`mailto:${activity.location.email}`}
                    className="text-muted-foreground hover:text-primary"
                  >
                    {activity.location.email}
                  </a>
                </div>
              )}
            </div>
          </div>

          {activity.reviewsList && activity.reviewsList.length > 0 && (
            <div className="mb-6">
              <h2 className="mb-3 text-lg font-bold text-foreground">
                Reseñas
              </h2>

              <div className="mb-4 flex items-center gap-2">
                <span className="text-3xl font-bold text-foreground">
                  {activity.rating}
                </span>
                <span className="text-3xl text-secondary">★</span>
                <span className="text-muted-foreground">
                  ({activity.reviews} reseñas)
                </span>
              </div>

              <div className="space-y-4">
                {activity.reviewsList.slice(0, 3).map((review, index) => (
                  <div
                    key={index}
                    className="rounded-lg border border-border bg-card p-4"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-semibold text-foreground">
                        {review.userName}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="font-semibold text-foreground">
                          {review.rating}
                        </span>
                        <span className="text-secondary">★</span>
                      </div>
                    </div>

                    {review.title && (
                      <h3 className="mb-1 font-medium text-foreground">
                        {review.title}
                      </h3>
                    )}

                    <p className="mb-2 text-sm leading-relaxed text-muted-foreground">
                      {review.text}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(review.date), {
                        addSuffix: true,
                        locale: es,
                      })}
                    </p>
                  </div>
                ))}
              </div>

              {activity.reviewsList.length > 3 && (
                <Button
                  variant="outline"
                  className="mt-4 w-full bg-transparent"
                >
                  Ver todas las reseñas
                </Button>
              )}
            </div>
          )}

          <Button
            onClick={handleReserve}
            className="h-12 w-full rounded-md bg-primary text-base font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Reservar
          </Button>
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden lg:block">
        <div className="mx-auto max-w-7xl px-8 py-8">
          <button
            onClick={() => router.back()}
            className="mb-6 flex items-center gap-2 text-foreground hover:text-primary"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="font-medium">Volver</span>
          </button>

          <div className="grid grid-cols-[60%_40%] gap-8">
            {/* Left Column */}
            <div>
              <div className="mb-6">
                <div className="relative mb-4 h-[400px] overflow-hidden rounded-lg">
                  <Image
                    src={allMedia[currentImageIndex] || '/placeholder.svg'}
                    alt={activity.name}
                    fill
                    className="object-cover"
                  />
                  {activity.trending && (
                    <div className="absolute right-6 top-6 rounded bg-secondary px-4 py-2 font-bold text-secondary-foreground">
                      TRENDING
                    </div>
                  )}
                </div>

                {allMedia.length > 1 && (
                  <div className="flex gap-3">
                    {allMedia.map((media, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentImageIndex(index)}
                        className={`relative h-20 w-20 flex-shrink-0 overflow-hidden rounded border-2 ${
                          currentImageIndex === index
                            ? 'border-primary'
                            : 'border-border'
                        }`}
                      >
                        <Image
                          src={media || '/placeholder.svg'}
                          alt={`Media ${index + 1}`}
                          fill
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mb-8">
                <h2 className="mb-3 text-2xl font-bold text-foreground">
                  Descripción
                </h2>
                <p className="text-lg leading-relaxed text-muted-foreground">
                  {activity.description}
                </p>
              </div>

              <div className="mb-8">
                <h2 className="mb-3 text-2xl font-bold text-foreground">
                  Precio
                </h2>
                <p className="text-3xl font-bold text-primary">
                  ${activity.price.toLocaleString()}
                </p>
                <p className="text-muted-foreground">por persona</p>
              </div>

              <div className="mb-8">
                <h2 className="mb-3 text-2xl font-bold text-foreground">
                  Horarios
                </h2>
                <p className="text-lg text-muted-foreground">
                  {activity.schedule}
                </p>
              </div>

              <div className="mb-8">
                <h2 className="mb-4 text-2xl font-bold text-foreground">
                  Ubicación
                </h2>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-1 h-6 w-6 flex-shrink-0 text-primary" />
                    <div>
                      <p className="text-lg text-muted-foreground">
                        {activity.location.address}
                      </p>
                      <p className="text-muted-foreground">
                        {activity.location.neighborhood},{' '}
                        {activity.location.city}
                      </p>
                      {activity.location.reference && (
                        <p className="mt-1 italic text-muted-foreground">
                          {activity.location.reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {activity.location.phone && (
                    <div className="flex items-center gap-3">
                      <Phone className="h-6 w-6 text-primary" />
                      <a
                        href={`tel:${activity.location.phone}`}
                        className="text-lg text-muted-foreground hover:text-primary"
                      >
                        {activity.location.phone}
                      </a>
                    </div>
                  )}

                  {activity.location.email && (
                    <div className="flex items-center gap-3">
                      <Mail className="h-6 w-6 text-primary" />
                      <a
                        href={`mailto:${activity.location.email}`}
                        className="text-lg text-muted-foreground hover:text-primary"
                      >
                        {activity.location.email}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {activity.reviewsList && activity.reviewsList.length > 0 && (
                <div className="mb-8">
                  <h2 className="mb-4 text-2xl font-bold text-foreground">
                    Reseñas
                  </h2>

                  <div className="mb-6 flex items-center gap-3">
                    <span className="text-4xl font-bold text-[#333333]">
                      {activity.rating}
                    </span>
                    <span className="text-4xl text-[#FFD166]">★</span>
                    <span className="text-lg text-[#666666]">
                      ({activity.reviews} reseñas)
                    </span>
                  </div>

                  <div className="space-y-4">
                    {activity.reviewsList.slice(0, 5).map((review, index) => (
                      <div
                        key={index}
                        className="rounded-lg border border-border bg-card p-6"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-lg font-semibold text-foreground">
                            {review.userName}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-lg font-semibold text-foreground">
                              {review.rating}
                            </span>
                            <span className="text-lg text-secondary">★</span>
                          </div>
                        </div>

                        {review.title && (
                          <h3 className="mb-2 text-lg font-medium text-foreground">
                            {review.title}
                          </h3>
                        )}

                        <p className="mb-3 leading-relaxed text-muted-foreground">
                          {review.text}
                        </p>

                        <p className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(review.date), {
                            addSuffix: true,
                            locale: es,
                          })}
                        </p>
                      </div>
                    ))}
                  </div>

                  {activity.reviewsList.length > 5 && (
                    <Button
                      variant="outline"
                      className="mt-6 w-full bg-transparent"
                    >
                      Ver todas las reseñas
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Right Column */}
            <div className="sticky top-8 h-fit rounded-lg border border-gray-200 p-6 shadow-lg">
              <h1 className="mb-4 text-3xl font-bold text-foreground">
                {activity.name}
              </h1>

              <div className="mb-4 flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <span className="text-xl font-semibold text-foreground">
                    {activity.rating}
                  </span>
                  <span className="text-xl text-secondary">★</span>
                  <span className="text-muted-foreground">
                    ({activity.reviews} reseñas)
                  </span>
                </div>
              </div>

              <span className="mb-6 inline-block rounded-full bg-tertiary px-4 py-2 font-medium text-tertiary-foreground">
                {activity.type}
              </span>

              <Button
                onClick={handleReserve}
                className="h-14 w-full rounded-md bg-primary text-lg font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                Reservar
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
