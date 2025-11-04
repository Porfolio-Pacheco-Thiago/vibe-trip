'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Activity } from '@/lib/activities-data';
import { useBooking } from '@/contexts/booking-context';
import Image from 'next/image';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CircleCheck } from 'lucide-react';

interface BookingConfirmationProps {
  activity: Activity;
}

export default function BookingConfirmation({
  activity,
}: BookingConfirmationProps) {
  const router = useRouter();
  const { selectedDate, clearBooking } = useBooking();
  const [availableSpots] = useState(activity.capacity || 12);
  const [isBooked, setIsBooked] = useState(false);

  const serviceFee = Math.round(activity.price * 0.1);
  const total = activity.price + serviceFee;

  const handleReserve = () => {
    setIsBooked(true);
    setTimeout(() => {
      clearBooking();
      router.push('/');
    }, 2000);
  };

  const formatDate = (date: Date) => {
    const day = date.getDate();
    const monthNames = [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ];
    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const hasAvailability = availableSpots > 0;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-6 lg:py-8">
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center gap-2 text-foreground hover:text-primary"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="font-medium">Volver</span>
        </button>

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Confirmar Reserva
        </h1>

        {isBooked && (
          <div className="mb-6">
            <Alert variant="success" appearance="light">
              <AlertIcon>
                <CircleCheck />
              </AlertIcon>
              <AlertTitle>¡Reserva confirmada! Redirigiendo...</AlertTitle>
            </Alert>
          </div>
        )}

        <div className="rounded-lg border border-border bg-card shadow-md">
          {/* Mobile Layout */}
          <div className="p-6 lg:hidden">
            <div className="mb-6 flex gap-4">
              <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-md">
                <Image
                  src={activity.image || '/placeholder.svg'}
                  alt={activity.name}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="flex-1">
                <h2 className="mb-2 font-bold text-foreground">
                  {activity.name}
                </h2>
                <span className="inline-block rounded-full bg-tertiary px-3 py-1 text-xs font-medium text-tertiary-foreground">
                  {activity.type}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="mb-1 font-semibold text-foreground">
                  Fecha seleccionada
                </h3>
                <p className="text-muted-foreground">
                  {selectedDate ? formatDate(selectedDate) : 'No seleccionada'}
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold text-foreground">
                  Disponibilidad
                </h3>
                <p
                  className={
                    hasAvailability ? 'text-success' : 'text-destructive'
                  }
                >
                  {hasAvailability
                    ? `${availableSpots} cupos disponibles`
                    : 'Sin cupos disponibles'}
                </p>
              </div>

              <div className="border-t border-border pt-4">
                <h3 className="mb-3 font-semibold text-foreground">
                  Desglose de precio
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Precio base</span>
                    <span>${activity.price.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tarifa de servicio</span>
                    <span>${serviceFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-lg font-bold text-foreground">
                    <span>Total</span>
                    <span className="text-primary">
                      ${total.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Layout */}
          <div className="hidden p-6 lg:block">
            <div className="flex gap-6">
              <div className="relative h-48 w-72 flex-shrink-0 overflow-hidden rounded-lg">
                <Image
                  src={activity.image || '/placeholder.svg'}
                  alt={activity.name}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <h2 className="mb-2 text-xl font-bold text-foreground">
                    {activity.name}
                  </h2>
                  <span className="inline-block rounded-full bg-tertiary px-4 py-1 text-sm font-medium text-tertiary-foreground">
                    {activity.type}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="mb-1 font-semibold text-foreground">
                      Fecha seleccionada
                    </h3>
                    <p className="text-muted-foreground">
                      {selectedDate
                        ? formatDate(selectedDate)
                        : 'No seleccionada'}
                    </p>
                  </div>

                  <div>
                    <h3 className="mb-1 font-semibold text-foreground">
                      Disponibilidad
                    </h3>
                    <p
                      className={
                        hasAvailability ? 'text-success' : 'text-destructive'
                      }
                    >
                      {hasAvailability
                        ? `${availableSpots} cupos disponibles`
                        : 'Sin cupos disponibles'}
                    </p>
                  </div>
                </div>

                <div className="border-t border-border pt-4">
                  <h3 className="mb-3 font-semibold text-foreground">
                    Desglose de precio
                  </h3>
                  <div className="space-y-2">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Precio base</span>
                      <span>${activity.price.toLocaleString()} USD</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Tarifa de servicio</span>
                      <span>${serviceFee.toLocaleString()} USD</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 text-xl font-bold text-foreground">
                      <span>Total</span>
                      <span className="text-primary">
                        ${total.toLocaleString()} USD
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div className="border-t border-border p-6">
            {hasAvailability ? (
              <Button
                onClick={handleReserve}
                disabled={isBooked}
                className="h-12 w-full rounded-md bg-primary text-base font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 lg:h-14 lg:w-auto lg:px-12 lg:text-lg"
              >
                {isBooked ? 'Reservando...' : 'Reservar'}
              </Button>
            ) : (
              <div className="space-y-3">
                <Button
                  disabled
                  className="h-12 w-full cursor-not-allowed rounded-md bg-muted text-base font-semibold text-muted-foreground lg:h-14 lg:text-lg"
                >
                  Sin cupos disponibles
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                  Por favor, selecciona otra fecha
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
