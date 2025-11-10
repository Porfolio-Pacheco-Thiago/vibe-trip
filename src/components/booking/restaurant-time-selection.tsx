'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Clock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { type RestaurantOut } from '@/services/establishmentService';
import { useBooking } from '@/contexts/booking-context';

interface TimeSlot {
  time: string;
  availableSpots: number;
  maxCapacity: number;
}

interface RestaurantTimeSelectionProps {
  restaurant: RestaurantOut;
}

export default function RestaurantTimeSelection({ restaurant }: RestaurantTimeSelectionProps) {
  const router = useRouter();
  const { setSelectedRestaurant, setSelectedDate: setBookingDate, setSelectedTime } = useBooking();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Mock data para horarios disponibles - En producción esto vendría de una API
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([
    { time: '12:00', availableSpots: 5, maxCapacity: 8 },
    { time: '12:30', availableSpots: 3, maxCapacity: 8 },
    { time: '13:00', availableSpots: 1, maxCapacity: 8 },
    { time: '13:30', availableSpots: 6, maxCapacity: 8 },
    { time: '14:00', availableSpots: 0, maxCapacity: 8 },
    { time: '14:30', availableSpots: 4, maxCapacity: 8 },
    { time: '19:00', availableSpots: 8, maxCapacity: 8 },
    { time: '19:30', availableSpots: 2, maxCapacity: 8 },
    { time: '20:00', availableSpots: 0, maxCapacity: 8 },
    { time: '20:30', availableSpots: 7, maxCapacity: 8 },
    { time: '21:00', availableSpots: 3, maxCapacity: 8 },
    { time: '21:30', availableSpots: 5, maxCapacity: 8 },
  ]);

  // Configurar fecha por defecto (hoy o mañana si ya es muy tarde)
  useEffect(() => {
    const now = new Date();
    const currentHour = now.getHours();
    
    // Si es después de las 22:00, usar mañana por defecto
    if (currentHour >= 22) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setSelectedDate(tomorrow);
      setCurrentMonth(tomorrow);
    } else {
      setSelectedDate(now);
      setCurrentMonth(now);
    }
  }, []);

  // Simular carga de horarios basada en la fecha seleccionada
  useEffect(() => {
    // En producción, aquí harías una llamada a la API para obtener los horarios disponibles
    // Por ahora, generamos datos mock diferentes según el día
    const dayOfWeek = selectedDate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    if (isWeekend) {
      // Horarios de fin de semana con más disponibilidad
      setTimeSlots([
        { time: '11:00', availableSpots: 4, maxCapacity: 8 },
        { time: '11:30', availableSpots: 6, maxCapacity: 8 },
        { time: '12:00', availableSpots: 2, maxCapacity: 8 },
        { time: '12:30', availableSpots: 8, maxCapacity: 8 },
        { time: '13:00', availableSpots: 1, maxCapacity: 8 },
        { time: '13:30', availableSpots: 0, maxCapacity: 8 },
        { time: '14:00', availableSpots: 3, maxCapacity: 8 },
        { time: '19:00', availableSpots: 5, maxCapacity: 8 },
        { time: '19:30', availableSpots: 7, maxCapacity: 8 },
        { time: '20:00', availableSpots: 0, maxCapacity: 8 },
        { time: '20:30', availableSpots: 4, maxCapacity: 8 },
        { time: '21:00', availableSpots: 6, maxCapacity: 8 },
        { time: '21:30', availableSpots: 2, maxCapacity: 8 },
        { time: '22:00', availableSpots: 8, maxCapacity: 8 },
      ]);
    } else {
      // Horarios de días laborables
      setTimeSlots([
        { time: '12:00', availableSpots: 5, maxCapacity: 8 },
        { time: '12:30', availableSpots: 3, maxCapacity: 8 },
        { time: '13:00', availableSpots: 1, maxCapacity: 8 },
        { time: '13:30', availableSpots: 6, maxCapacity: 8 },
        { time: '14:00', availableSpots: 0, maxCapacity: 8 },
        { time: '14:30', availableSpots: 4, maxCapacity: 8 },
        { time: '19:00', availableSpots: 8, maxCapacity: 8 },
        { time: '19:30', availableSpots: 2, maxCapacity: 8 },
        { time: '20:00', availableSpots: 0, maxCapacity: 8 },
        { time: '20:30', availableSpots: 7, maxCapacity: 8 },
        { time: '21:00', availableSpots: 3, maxCapacity: 8 },
        { time: '21:30', availableSpots: 5, maxCapacity: 8 },
      ]);
    }
  }, [selectedDate]);

  const handleContinue = () => {
    if (selectedTimeSlot) {
      // Guardar la información en el contexto de booking
      setSelectedRestaurant(restaurant);
      setBookingDate(selectedDate);
      setSelectedTime(selectedTimeSlot);
      
      // Navegar a la siguiente página de reserva con los datos seleccionados
      const searchParams = new URLSearchParams({
        restaurantId: restaurant.id.toString(),
        date: selectedDate.toISOString().split('T')[0],
        time: selectedTimeSlot
      });
      router.push(`/booking/confirm?${searchParams.toString()}`);
    }
  };

  // Funciones del calendario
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
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];

  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  const previousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  const isDateSelected = (date: Date) => {
    return selectedDate.toDateString() === date.toDateString();
  };

  const handleDateClick = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (date >= today) {
      setSelectedDate(date);
      setSelectedTimeSlot(null); // Reset selected time when date changes
    }
  };

  const formatSelectedDate = (date: Date) => {
    const day = date.getDate();
    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();
    return `${day} de ${month} de ${year}`;
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
        <BackButton variant="minimal" className="mb-6" />

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Reservar Mesa
        </h1>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Restaurant Summary */}
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <div className="flex gap-4">
              <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-md lg:h-32 lg:w-32">
                <Image
                  src="/placeholder.svg"
                  alt={restaurant.title}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="flex-1">
                <h2 className="mb-2 font-bold text-foreground lg:text-lg">
                  {restaurant.title}
                </h2>
                <p className="mb-2 text-sm text-muted-foreground">
                  {restaurant.description}
                </p>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>Capacidad: {restaurant.capacity || 'No especificada'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Calendar */}
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                Seleccionar Fecha
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                </span>
                <div className="flex gap-1">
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
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-2 mb-6">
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
                const selected = isDateSelected(date);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const isPast = date < today;

                return (
                  <button
                    key={day}
                    onClick={() => handleDateClick(date)}
                    disabled={isPast}
                    className={`
                      aspect-square rounded-md p-2 text-sm transition-colors
                      ${selected ? 'bg-primary font-bold text-primary-foreground' : ''}
                      ${!selected && !isPast ? 'hover:bg-accent text-foreground' : ''}
                      ${isPast ? 'cursor-not-allowed text-muted-foreground/30' : ''}
                    `}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Selected Date Display */}
            <div className="mb-4 rounded-lg bg-tertiary/20 p-4">
              <p className="text-center text-foreground">
                <span className="font-medium">Fecha seleccionada: </span>
                <span className="font-bold">
                  {formatSelectedDate(selectedDate)}
                </span>
              </p>
            </div>
          </div>

          {/* Time Slots */}
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm lg:col-span-2">
            <h2 className="mb-4 text-lg font-bold text-foreground flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Horarios Disponibles
            </h2>
            
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {timeSlots.map((slot) => {
                const isAvailable = slot.availableSpots > 0;
                const isSelected = selectedTimeSlot === slot.time;
                
                return (
                  <button
                    key={slot.time}
                    onClick={() => isAvailable && setSelectedTimeSlot(slot.time)}
                    disabled={!isAvailable}
                    className={`
                      relative p-3 rounded-lg border transition-all
                      ${isSelected 
                        ? 'bg-primary text-primary-foreground border-primary' 
                        : isAvailable 
                          ? 'bg-card hover:bg-accent border-border text-foreground' 
                          : 'bg-muted border-border text-muted-foreground cursor-not-allowed opacity-60'
                      }
                      ${!isAvailable ? 'line-through' : ''}
                    `}
                  >
                    <div className="text-center">
                      <div className="font-semibold text-lg mb-1">
                        {slot.time}
                      </div>
                      <div className="text-xs">
                        {isAvailable 
                          ? `${slot.availableSpots} ${slot.availableSpots === 1 ? 'lugar disponible' : 'lugares disponibles'}`
                          : 'Lleno'
                        }
                      </div>
                    </div>
                    {!isAvailable && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-full h-0.5 bg-muted-foreground transform rotate-12"></div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            
            {timeSlots.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Clock className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No hay horarios disponibles para esta fecha</p>
              </div>
            )}
          </div>
        </div>

        {/* Selected Time Display */}
        {selectedTimeSlot && (
          <div className="mt-6 rounded-lg bg-green-50 border border-green-200 p-4">
            <p className="text-center text-green-800">
              <span className="font-medium">Horario seleccionado: </span>
              <span className="font-bold">
                {selectedTimeSlot} - {formatSelectedDate(selectedDate)}
              </span>
            </p>
          </div>
        )}

        {/* Continue Button */}
        <div className="mt-6">
          <Button
            onClick={handleContinue}
            disabled={!selectedTimeSlot}
            className="h-12 w-full rounded-md bg-primary text-base font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 lg:h-14 lg:text-lg"
          >
            Continuar con la Reserva
          </Button>
        </div>
      </div>
    </main>
  );
}
