'use client';

import type { Activity } from '@/lib/activities-data';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useBooking } from '@/contexts/booking-context';
import { ArrowLeft, MapPin, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { activityMediaService, type ActivityImageOut, type ActivityVideoOut } from '@/services/activityMediaService';

interface ActivityDetailsProps {
  activity: Activity;
}

type MediaItem = {
  type: 'image' | 'video';
  url: string;
  id?: number;
};

export default function ActivityDetails({ activity }: ActivityDetailsProps) {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const { setSelectedActivity } = useBooking();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [activityImages, setActivityImages] = useState<ActivityImageOut[]>([]);
  const [activityVideos, setActivityVideos] = useState<ActivityVideoOut[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(true);

  // Fetch activity images and videos
  useEffect(() => {
    const fetchMedia = async () => {
      try {
        const [images, videos] = await Promise.all([
          activityMediaService.getImages(activity.id),
          activityMediaService.getVideos(activity.id),
        ]);
        setActivityImages(images);
        setActivityVideos(videos);
      } catch (error) {
        console.error('Error fetching activity media:', error);
        // Continue with default image if there's an error
      } finally {
        setLoadingMedia(false);
      }
    };

    fetchMedia();
  }, [activity.id]);

  const handleReserve = () => {
    setSelectedActivity(activity);

    if (isLoggedIn) {
      router.push(`/booking/date/${activity.id}`);
    } else {
      router.push('/register');
    }
  };

  // Prepare media array with both images and videos
  const mediaItems: MediaItem[] = [
    // Add API images
    ...activityImages.map((img) => ({
      type: 'image' as const,
      url: activityMediaService.getImageFileUrl(activity.id, img.id),
      id: img.id,
    })),
    // Add API videos
    ...activityVideos.map((vid) => ({
      type: 'video' as const,
      url: activityMediaService.getVideoFileUrl(activity.id, vid.id),
      id: vid.id,
    })),
  ];
  
  // If no API media, use fallback from activity object
  const allMedia = mediaItems.length > 0 
    ? mediaItems
    : [
        ...(activity.media?.photos || [activity.image]).map(url => ({ type: 'image' as const, url })),
        ...(activity.media?.videos || []).map(url => ({ type: 'video' as const, url })),
      ];

  return (
    <main className="min-h-screen bg-white">
      {/* Mobile Layout */}
      <div className="lg:hidden">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 p-4 text-[#333333]"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="font-medium">Volver</span>
        </button>

        <div className="relative">
          <div className="relative h-[300px] w-full">
            {allMedia[currentImageIndex]?.type === 'video' ? (
              <video
                src={allMedia[currentImageIndex]?.url || ''}
                controls
                className="h-full w-full object-cover"
              />
            ) : (
              <Image
                src={allMedia[currentImageIndex]?.url || '/placeholder.svg'}
                alt={activity.name}
                fill
                className="object-cover"
              />
            )}
            {activity.trending && (
              <div className="absolute right-4 top-4 rounded bg-[#FFD166] px-4 py-2 text-sm font-bold text-[#333333]">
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
                      ? 'border-[#30CFCF]'
                      : 'border-gray-300'
                  }`}
                >
                  {media.type === 'video' ? (
                    <video
                      src={media.url}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Image
                      src={media.url || '/placeholder.svg'}
                      alt={`Media ${index + 1}`}
                      fill
                      className="object-cover"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4">
          <h1 className="mb-2 text-2xl font-bold text-[#333333]">
            {activity.name}
          </h1>

          <div className="mb-4 flex items-center gap-4">
            <div className="flex items-center gap-1">
              <span className="text-lg font-semibold text-[#333333]">
                {activity.rating}
              </span>
              <span className="text-lg text-[#FFD166]">★</span>
              <span className="text-sm text-[#666666]">
                ({activity.reviews} reseñas)
              </span>
            </div>
            <span className="rounded-full bg-[#BFA2FF] px-3 py-1 text-sm font-medium text-[#333333]">
              {activity.type}
            </span>
          </div>

          <div className="mb-6">
            <h2 className="mb-2 text-lg font-bold text-[#333333]">
              Descripción
            </h2>
            <p className="leading-relaxed text-[#666666]">
              {activity.description}
            </p>
          </div>

          <div className="mb-6">
            <h2 className="mb-2 text-lg font-bold text-[#333333]">Precio</h2>
            <p className="text-2xl font-bold text-[#30CFCF]">
              ${activity.price.toLocaleString()}
            </p>
            <p className="text-sm text-[#666666]">por persona</p>
          </div>

          <div className="mb-6">
            <h2 className="mb-2 text-lg font-bold text-[#333333]">Horarios</h2>
            <p className="text-[#666666]">{activity.schedule}</p>
          </div>

          <div className="mb-6">
            <h2 className="mb-3 text-lg font-bold text-[#333333]">Ubicación</h2>
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#30CFCF]" />
                <div>
                  <p className="text-[#666666]">{activity.location.address}</p>
                  <p className="text-sm text-[#666666]">
                    {activity.location.neighborhood}, {activity.location.city}
                  </p>
                  {activity.location.reference && (
                    <p className="mt-1 text-sm italic text-[#999999]">
                      {activity.location.reference}
                    </p>
                  )}
                </div>
              </div>

              {activity.location.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-5 w-5 text-[#30CFCF]" />
                  <a
                    href={`tel:${activity.location.phone}`}
                    className="text-[#666666] hover:text-[#30CFCF]"
                  >
                    {activity.location.phone}
                  </a>
                </div>
              )}

              {activity.location.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-[#30CFCF]" />
                  <a
                    href={`mailto:${activity.location.email}`}
                    className="text-[#666666] hover:text-[#30CFCF]"
                  >
                    {activity.location.email}
                  </a>
                </div>
              )}
            </div>
          </div>

          {activity.reviewsList && activity.reviewsList.length > 0 && (
            <div className="mb-6">
              <h2 className="mb-3 text-lg font-bold text-[#333333]">Reseñas</h2>

              <div className="mb-4 flex items-center gap-2">
                <span className="text-3xl font-bold text-[#333333]">
                  {activity.rating}
                </span>
                <span className="text-3xl text-[#FFD166]">★</span>
                <span className="text-[#666666]">
                  ({activity.reviews} reseñas)
                </span>
              </div>

              <div className="space-y-4">
                {activity.reviewsList.slice(0, 3).map((review, index) => (
                  <div
                    key={index}
                    className="rounded-lg border border-gray-200 p-4"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-semibold text-[#333333]">
                        {review.userName}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="font-semibold text-[#333333]">
                          {review.rating}
                        </span>
                        <span className="text-[#FFD166]">★</span>
                      </div>
                    </div>

                    {review.title && (
                      <h3 className="mb-1 font-medium text-[#333333]">
                        {review.title}
                      </h3>
                    )}

                    <p className="mb-2 text-sm leading-relaxed text-[#666666]">
                      {review.text}
                    </p>

                    <p className="text-xs text-[#999999]">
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
            className="h-12 w-full rounded-md bg-[#30CFCF] text-base font-semibold text-white hover:bg-[#28b5b5]"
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
            className="mb-6 flex items-center gap-2 text-[#333333] hover:text-[#30CFCF]"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="font-medium">Volver</span>
          </button>

          <div className="grid grid-cols-[60%_40%] gap-8">
            {/* Left Column */}
            <div>
              <div className="mb-6">
                <div className="relative mb-4 h-[400px] overflow-hidden rounded-lg">
                  {allMedia[currentImageIndex]?.type === 'video' ? (
                    <video
                      src={allMedia[currentImageIndex]?.url || ''}
                      controls
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Image
                      src={allMedia[currentImageIndex]?.url || '/placeholder.svg'}
                      alt={activity.name}
                      fill
                      className="object-cover"
                    />
                  )}
                  {activity.trending && (
                    <div className="absolute right-6 top-6 rounded bg-[#FFD166] px-4 py-2 font-bold text-[#333333]">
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
                            ? 'border-[#30CFCF]'
                            : 'border-gray-300'
                        }`}
                      >
                        {media.type === 'video' ? (
                          <video
                            src={media.url}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Image
                            src={media.url || '/placeholder.svg'}
                            alt={`Media ${index + 1}`}
                            fill
                            className="object-cover"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mb-8">
                <h2 className="mb-3 text-2xl font-bold text-[#333333]">
                  Descripción
                </h2>
                <p className="text-lg leading-relaxed text-[#666666]">
                  {activity.description}
                </p>
              </div>

              <div className="mb-8">
                <h2 className="mb-3 text-2xl font-bold text-[#333333]">
                  Precio
                </h2>
                <p className="text-3xl font-bold text-[#30CFCF]">
                  ${activity.price.toLocaleString()} USD
                </p>
                <p className="text-[#666666]">por persona</p>
              </div>

              <div className="mb-8">
                <h2 className="mb-3 text-2xl font-bold text-[#333333]">
                  Horarios
                </h2>
                <p className="text-lg text-[#666666]">{activity.schedule}</p>
              </div>

              <div className="mb-8">
                <h2 className="mb-4 text-2xl font-bold text-[#333333]">
                  Ubicación
                </h2>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-1 h-6 w-6 flex-shrink-0 text-[#30CFCF]" />
                    <div>
                      <p className="text-lg text-[#666666]">
                        {activity.location.address}
                      </p>
                      <p className="text-[#666666]">
                        {activity.location.neighborhood},{' '}
                        {activity.location.city}
                      </p>
                      {activity.location.reference && (
                        <p className="mt-1 italic text-[#999999]">
                          {activity.location.reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {activity.location.phone && (
                    <div className="flex items-center gap-3">
                      <Phone className="h-6 w-6 text-[#30CFCF]" />
                      <a
                        href={`tel:${activity.location.phone}`}
                        className="text-lg text-[#666666] hover:text-[#30CFCF]"
                      >
                        {activity.location.phone}
                      </a>
                    </div>
                  )}

                  {activity.location.email && (
                    <div className="flex items-center gap-3">
                      <Mail className="h-6 w-6 text-[#30CFCF]" />
                      <a
                        href={`mailto:${activity.location.email}`}
                        className="text-lg text-[#666666] hover:text-[#30CFCF]"
                      >
                        {activity.location.email}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {activity.reviewsList && activity.reviewsList.length > 0 && (
                <div className="mb-8">
                  <h2 className="mb-4 text-2xl font-bold text-[#333333]">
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
                        className="rounded-lg border border-gray-200 p-6"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-lg font-semibold text-[#333333]">
                            {review.userName}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-lg font-semibold text-[#333333]">
                              {review.rating}
                            </span>
                            <span className="text-lg text-[#FFD166]">★</span>
                          </div>
                        </div>

                        {review.title && (
                          <h3 className="mb-2 text-lg font-medium text-[#333333]">
                            {review.title}
                          </h3>
                        )}

                        <p className="mb-3 leading-relaxed text-[#666666]">
                          {review.text}
                        </p>

                        <p className="text-sm text-[#999999]">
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
              <h1 className="mb-4 text-3xl font-bold text-[#333333]">
                {activity.name}
              </h1>

              <div className="mb-4 flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <span className="text-xl font-semibold text-[#333333]">
                    {activity.rating}
                  </span>
                  <span className="text-xl text-[#FFD166]">★</span>
                  <span className="text-[#666666]">
                    ({activity.reviews} reseñas)
                  </span>
                </div>
              </div>

              <span className="mb-6 inline-block rounded-full bg-[#BFA2FF] px-4 py-2 font-medium text-[#333333]">
                {activity.type}
              </span>

              <Button
                onClick={handleReserve}
                className="h-14 w-full rounded-md bg-[#30CFCF] text-lg font-semibold text-white hover:bg-[#28b5b5]"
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
