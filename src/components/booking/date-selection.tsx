'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { type Activity, getAvailableDates } from '@/lib/activities-data';
import { useBooking } from '@/contexts/booking-context';
import Image from 'next/image';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DateSelectionProps {
  activity: Activity;
}

export default function DateSelection({ activity }: DateSelectionProps) {
  const router = useRouter();
  const { setSelectedDate } = useBooking();
  const [selectedDate, setLocalSelectedDate] = useState<Date | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const availableDates = getAvailableDates(activity.id);

  const isDateAvailable = (date: Date) => {
    return availableDates.some((availableDate) => {
      const available =
        typeof availableDate === 'string'
          ? new Date(availableDate)
          : availableDate;
      return available.toDateString() === date.toDateString();
    });
  };

  const isDateSelected = (date: Date) => {
    return selectedDate?.toDateString() === date.toDateString();
  };

  const handleDateClick = (date: Date) => {
    if (isDateAvailable(date)) {
      setLocalSelectedDate(date);
    }
  };

  const handleContinue = () => {
    if (selectedDate) {
      setSelectedDate(selectedDate);
      router.push(`/booking/confirm/${activity.id}`);
    }
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek };
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentMonth);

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

  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  const previousMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1)
    );
  };

  const nextMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1)
    );
  };

  const formatSelectedDate = (date: Date) => {
    const day = date.getDate();
    const month = monthNames[date.getMonth()].slice(0, 3);
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center gap-2 text-foreground hover:text-primary"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="font-medium">Volver</span>
        </button>

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Seleccionar Fecha
        </h1>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Activity Summary */}
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <div className="flex gap-4">
              <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-md lg:h-32 lg:w-32">
                <Image
                  src={activity.image || '/placeholder.svg'}
                  alt={activity.name}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="flex-1">
                <h2 className="mb-2 font-bold text-foreground lg:text-lg">
                  {activity.name}
                </h2>
                <span className="mb-2 inline-block rounded-full bg-tertiary px-3 py-1 text-xs font-medium text-tertiary-foreground">
                  {activity.type}
                </span>
                <p className="text-lg font-bold text-primary">
                  ${activity.price.toLocaleString()} USD
                </p>
              </div>
            </div>
          </div>

          {/* Calendar */}
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                {monthNames[currentMonth.getMonth()]}{' '}
                {currentMonth.getFullYear()}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={previousMonth}
                  className="rounded-md p-2 hover:bg-accent"
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  onClick={nextMonth}
                  className="rounded-md p-2 hover:bg-accent"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-2">
              {/* Day Names */}
              {dayNames.map((day) => (
                <div
                  key={day}
                  className="py-2 text-center text-sm font-medium text-muted-foreground"
                >
                  {day}
                </div>
              ))}

              {/* Empty cells for days before month starts */}
              {Array.from({ length: startingDayOfWeek }).map((_, index) => (
                <div key={`empty-${index}`} />
              ))}

              {/* Calendar days */}
              {Array.from({ length: daysInMonth }).map((_, index) => {
                const day = index + 1;
                const date = new Date(
                  currentMonth.getFullYear(),
                  currentMonth.getMonth(),
                  day
                );
                const available = isDateAvailable(date);
                const selected = isDateSelected(date);
                const isPast = date < new Date(new Date().setHours(0, 0, 0, 0));

                return (
                  <button
                    key={day}
                    onClick={() => handleDateClick(date)}
                    disabled={!available || isPast}
                    className={`
                      aspect-square rounded-md p-2 text-sm transition-colors
                      ${selected ? 'bg-primary font-bold text-primary-foreground' : ''}
                      ${available && !selected && !isPast ? 'hover:bg-accent' : ''}
                      ${!available || isPast ? 'cursor-not-allowed text-muted-foreground/30' : 'text-foreground'}
                    `}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Date Display */}
        {selectedDate && (
          <div className="mt-6 rounded-lg bg-tertiary/20 p-4">
            <p className="text-center text-foreground">
              <span className="font-medium">Fecha seleccionada: </span>
              <span className="font-bold">
                {formatSelectedDate(selectedDate)}
              </span>
            </p>
          </div>
        )}

        {/* Continue Button */}
        <div className="mt-6">
          <Button
            onClick={handleContinue}
            disabled={!selectedDate}
            className="h-12 w-full rounded-md bg-primary text-base font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 lg:h-14 lg:text-lg"
          >
            Continuar
          </Button>
        </div>

        {availableDates.length === 0 && (
          <div className="mt-6 rounded-lg bg-destructive-muted p-4 text-center text-destructive">
            No es posible reservar - sin fechas disponibles
          </div>
        )}
      </div>
    </main>
  );
}
