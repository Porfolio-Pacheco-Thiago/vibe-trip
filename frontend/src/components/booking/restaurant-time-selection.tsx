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
      <div className="mx-auto max-w-6xl px-4 py-6 lg:py-8">
        <BackButton variant="minimal" className="mb-6" />

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Reservar Mesa
        </h1>

        {/* Restaurant Summary - Full Width */}
        <div className="mb-6 rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="flex gap-6">
            <div className="relative h-32 w-32 flex-shrink-0 overflow-hidden rounded-lg lg:h-40 lg:w-40">
              <Image
                src="/placeholder.svg"
                alt={restaurant.title}
                fill
                className="object-cover"
                priority
              />
            </div>
            <div className="flex-1">
              <h2 className="mb-3 text-xl font-bold text-foreground lg:text-2xl">
                {restaurant.title}
              </h2>
              <p className="mb-3 text-base text-muted-foreground leading-relaxed">
                {restaurant.description || 'Disfruta de una experiencia gastronómica única en nuestro restaurante.'}
              </p>
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>Capacidad: {restaurant.capacity || '8 personas por mesa'}</span>
                </div>
                {restaurant.formatted_address && (
                  <div className="flex items-center gap-2">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>{restaurant.formatted_address}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>        {/* Calendar - Full Width */}
        <div className="mb-6 rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-bold text-foreground">
              Seleccionar Fecha
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-base font-medium text-muted-foreground">
                {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={previousMonth}
                  className="rounded-lg p-2 hover:bg-accent transition-colors"
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  onClick={nextMonth}
                  className="rounded-lg p-2 hover:bg-accent transition-colors"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="mb-6">
            <div className="grid grid-cols-7 gap-2 mb-2">
              {/* Day Names */}
              {dayNames.map((day) => (
                <div
                  key={day}
                  className="py-3 text-center text-sm font-semibold text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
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
                const isToday = date.toDateString() === today.toDateString();

                return (
                  <button
                    key={day}
                    onClick={() => handleDateClick(date)}
                    disabled={isPast}
                    className={`
                      aspect-square rounded-lg p-3 text-sm font-medium transition-all hover:scale-105
                      ${selected 
                        ? 'bg-primary text-primary-foreground shadow-lg ring-2 ring-primary/20' 
                        : !isPast 
                          ? 'bg-card hover:bg-accent text-foreground border border-border hover:border-primary/50' 
                          : 'cursor-not-allowed text-muted-foreground/30 bg-muted/50'
                      }
                      ${isToday && !selected ? 'ring-2 ring-blue-200 bg-blue-50' : ''}
                    `}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Display */}
          <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
            <p className="text-center text-blue-800">
              <span className="font-medium">📅 Fecha seleccionada: </span>
              <span className="font-bold">
                {formatSelectedDate(selectedDate)}
              </span>
            </p>
          </div>
        </div>

        {/* Time Slots - Full Width */}
        <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-bold text-foreground flex items-center gap-2">
            <Clock className="h-6 w-6" />
            Horarios Disponibles para {formatSelectedDate(selectedDate)}
          </h2>
          
          {/* Separar horarios por categorías */}
          <div className="space-y-6">
            {/* Horarios de Almuerzo */}
            <div>
              <h3 className="mb-3 text-base font-semibold text-foreground">Almuerzo</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {timeSlots
                  .filter(slot => parseInt(slot.time.split(':')[0]) < 16)
                  .map((slot) => {
                    const isAvailable = slot.availableSpots > 0;
                    const isSelected = selectedTimeSlot === slot.time;
                    
                    return (
                      <button
                        key={slot.time}
                        onClick={() => isAvailable && setSelectedTimeSlot(slot.time)}
                        disabled={!isAvailable}
                        className={`
                          relative p-4 rounded-lg border transition-all hover:scale-105
                          ${isSelected 
                            ? 'bg-primary text-primary-foreground border-primary shadow-lg ring-2 ring-primary/20' 
                            : isAvailable 
                              ? 'bg-card hover:bg-accent border-border text-foreground hover:border-primary/50' 
                              : 'bg-muted border-border text-muted-foreground cursor-not-allowed opacity-50'
                          }
                        `}
                      >
                        <div className="text-center">
                          <div className="font-bold text-lg mb-1">
                            {slot.time}
                          </div>
                          <div className="text-xs font-medium">
                            {isAvailable 
                              ? `${slot.availableSpots} ${slot.availableSpots === 1 ? 'lugar' : 'lugares'}`
                              : 'Lleno'
                            }
                          </div>
                        </div>
                        {!isAvailable && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-full h-px bg-destructive"></div>
                          </div>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Horarios de Cena */}
            <div>
              <h3 className="mb-3 text-base font-semibold text-foreground">Cena</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {timeSlots
                  .filter(slot => parseInt(slot.time.split(':')[0]) >= 16)
                  .map((slot) => {
                    const isAvailable = slot.availableSpots > 0;
                    const isSelected = selectedTimeSlot === slot.time;
                    
                    return (
                      <button
                        key={slot.time}
                        onClick={() => isAvailable && setSelectedTimeSlot(slot.time)}
                        disabled={!isAvailable}
                        className={`
                          relative p-4 rounded-lg border transition-all hover:scale-105
                          ${isSelected 
                            ? 'bg-primary text-primary-foreground border-primary shadow-lg ring-2 ring-primary/20' 
                            : isAvailable 
                              ? 'bg-card hover:bg-accent border-border text-foreground hover:border-primary/50' 
                              : 'bg-muted border-border text-muted-foreground cursor-not-allowed opacity-50'
                          }
                        `}
                      >
                        <div className="text-center">
                          <div className="font-bold text-lg mb-1">
                            {slot.time}
                          </div>
                          <div className="text-xs font-medium">
                            {isAvailable 
                              ? `${slot.availableSpots} ${slot.availableSpots === 1 ? 'lugar' : 'lugares'}`
                              : 'Lleno'
                            }
                          </div>
                        </div>
                        {!isAvailable && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-full h-px bg-destructive"></div>
                          </div>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
          
          {timeSlots.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Clock className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg">No hay horarios disponibles para esta fecha</p>
              <p className="text-sm">Por favor, selecciona otra fecha</p>
            </div>
          )}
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
