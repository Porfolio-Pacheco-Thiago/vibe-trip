'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Clock, Users, MapPin, DollarSign, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/shared';
import { bookingService, type BookingEntity, type ProcessedTimeSlot } from '@/services/bookingService';
import { useBooking } from '@/contexts/booking-context';
import { useAuth } from '@/contexts/auth-context';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface BookingTimeSelectionProps {
  entity: BookingEntity;
}

export default function BookingTimeSelection({ entity }: BookingTimeSelectionProps) {
  const router = useRouter();
  const { user, isLoggedIn } = useAuth();
  const { setSelectedRestaurant, setSelectedDate: setBookingDate, setSelectedTime } = useBooking();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [timeSlots, setTimeSlots] = useState<ProcessedTimeSlot[]>([]);
  const [mainImageUrl, setMainImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openingHours, setOpeningHours] = useState<any>(null);
  const [loadingHours, setLoadingHours] = useState(true);
  const [showAuthWarning, setShowAuthWarning] = useState(false);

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

  // Actualizar fecha seleccionada si no está disponible después de cargar horarios
  useEffect(() => {
    if (!loadingHours && openingHours) {
      // Verificar si la fecha seleccionada está disponible
      if (!bookingService.isDayOpen(selectedDate, openingHours)) {
        console.log('⚠️ [Booking] Fecha seleccionada no disponible, buscando próximo día abierto...');
        // Buscar el próximo día disponible
        const maxDaysToCheck = 30;
        let nextDate = new Date(selectedDate);
        
        for (let i = 0; i < maxDaysToCheck; i++) {
          nextDate.setDate(nextDate.getDate() + 1);
          if (bookingService.isDayOpen(nextDate, openingHours)) {
            console.log('✅ [Booking] Próximo día disponible encontrado:', nextDate);
            setSelectedDate(new Date(nextDate));
            setCurrentMonth(new Date(nextDate));
            break;
          }
        }
      }
    }
  }, [loadingHours, openingHours]);

  // Cargar imagen principal
  useEffect(() => {
    const loadMainImage = async () => {
      try {
        const imageUrl = await bookingService.getMainImageUrl(entity.type, entity.id);
        setMainImageUrl(imageUrl);
      } catch (error) {
        console.warn('No se pudo cargar la imagen principal:', error);
      }
    };

    loadMainImage();
  }, [entity]);

  // Cargar horarios de apertura del establecimiento
  useEffect(() => {
    const loadOpeningHours = async () => {
      try {
        setLoadingHours(true);
        const hours = await bookingService.getOpeningHours(entity.type, entity.id);
        setOpeningHours(hours);
        console.log('🕐 [Booking] Horarios de apertura cargados:', hours);
      } catch (error) {
        console.warn('⚠️ [Booking] No se pudieron cargar horarios de apertura:', error);
      } finally {
        setLoadingHours(false);
      }
    };

    loadOpeningHours();
  }, [entity]);

  // Cargar horarios disponibles cuando cambia la fecha
  useEffect(() => {
    const loadAvailability = async () => {
      if (!bookingService.isValidBookingDate(selectedDate)) {
        setTimeSlots([]);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        
        const dateStr = bookingService.formatDateForAPI(selectedDate);
        console.log(`📅 [Booking] Cargando horarios para ${entity.type} ${entity.id} - Fecha: ${dateStr}`);
        
        const availability = await bookingService.getAvailability(entity.type, entity.id, dateStr);
        const processedSlots = bookingService.processTimeSlots(availability);
        
        console.log('⏰ [Booking] Horarios procesados:', processedSlots);
        setTimeSlots(processedSlots);
        
        // Reset selected time when date changes
        setSelectedTimeSlot(null);
      } catch (err) {
        console.error('❌ [Booking] Error cargando horarios:', err);
        setError(err instanceof Error ? err.message : 'Error cargando horarios');
        setTimeSlots([]);
      } finally {
        setLoading(false);
      }
    };

    loadAvailability();
  }, [selectedDate, entity]);

  const handleContinue = () => {
    // Verificar autenticación antes de continuar
    if (!isLoggedIn) {
      setShowAuthWarning(true);
      return;
    }

    if (selectedTimeSlot) {
      // Guardar la información en el contexto de booking
      if (entity.type === 'restaurant' && entity.restaurant_data) {
        setSelectedRestaurant(entity.restaurant_data);
      }
      setBookingDate(selectedDate);
      setSelectedTime(selectedTimeSlot);
      
      // Navegar a la siguiente página de reserva
      const searchParams = new URLSearchParams({
        [`${entity.type}Id`]: entity.id.toString(),
        date: bookingService.formatDateForAPI(selectedDate),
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
    if (isDateAvailable(date)) {
      setSelectedDate(date);
      setSelectedTimeSlot(null); // Reset selected time when date changes
    }
  };

  // Función para verificar si una fecha está disponible
  const isDateAvailable = (date: Date): boolean => {
    // Debe ser fecha futura
    if (!bookingService.isValidBookingDate(date)) {
      return false;
    }
    
    // Debe estar abierto ese día de la semana
    if (!bookingService.isDayOpen(date, openingHours)) {
      return false;
    }
    
    return true;
  };

  const formatSelectedDate = (date: Date) => {
    const day = date.getDate();
    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();
    return `${day} de ${month} de ${year}`;
  };

  const getEntityTypeLabel = () => {
    return entity.type === 'restaurant' ? 'Reservar Mesa' : 'Reservar Tour';
  };

  const getCapacityLabel = () => {
    if (entity.type === 'restaurant') {
      return `Capacidad: ${entity.capacity || '8 personas por mesa'}`;
    } else {
      return `Capacidad máxima: ${entity.capacity || 'No especificada'} personas`;
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-6 lg:py-8">
        <BackButton variant="minimal" className="mb-6" />

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          {getEntityTypeLabel()}
        </h1>

        {/* Entity Summary - Full Width */}
        <div className="mb-6 rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="flex gap-6">
            <div className="relative h-32 w-32 flex-shrink-0 overflow-hidden rounded-lg lg:h-40 lg:w-40">
              <Image
                src={mainImageUrl || '/placeholder.svg'}
                alt={entity.title}
                fill
                className="object-cover"
                priority
              />
            </div>
            <div className="flex-1">
              <div className="mb-2 flex items-center gap-2">
                <h2 className="text-xl font-bold text-foreground lg:text-2xl">
                  {entity.title}
                </h2>
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                  {entity.type === 'restaurant' ? 'Restaurante' : 'Tour'}
                </span>
              </div>
              
              <p className="mb-3 text-base text-muted-foreground leading-relaxed">
                {entity.description || 'Disfruta de una experiencia única.'}
              </p>
              
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>{getCapacityLabel()}</span>
                </div>
                
                {entity.formatted_address && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>{entity.formatted_address}</span>
                  </div>
                )}
                
                {entity.price && (
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    <span>${entity.price} USD</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Calendar - Full Width */}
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
                const isOpen = bookingService.isDayOpen(date, openingHours);
                const isDisabled = isPast || !isOpen;

                return (
                  <button
                    key={day}
                    onClick={() => handleDateClick(date)}
                    disabled={isDisabled}
                    className={`
                      aspect-square rounded-lg p-3 text-sm font-medium transition-all hover:scale-105
                      ${selected 
                        ? 'bg-primary text-primary-foreground shadow-lg ring-2 ring-primary/20' 
                        : !isDisabled 
                          ? 'bg-card hover:bg-accent text-foreground border border-border hover:border-primary/50' 
                          : 'cursor-not-allowed text-muted-foreground/30 bg-muted/50'
                      }
                      ${isToday && !selected && !isDisabled ? 'ring-2 ring-blue-200 bg-blue-50' : ''}
                    `}
                    title={!isOpen && !isPast ? 'Cerrado este día' : isPast ? 'Fecha pasada' : ''}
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

          {/* Leyenda del calendario */}
          {openingHours && (
            <div className="mt-4 rounded-lg bg-muted/30 border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground mb-2">Horarios de apertura:</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                  const daySchedule = openingHours[day];
                  const dayLabel = {
                    monday: 'Lun',
                    tuesday: 'Mar',
                    wednesday: 'Mié',
                    thursday: 'Jue',
                    friday: 'Vie',
                    saturday: 'Sáb',
                    sunday: 'Dom'
                  }[day];
                  
                  return (
                    <div key={day} className="flex items-center gap-1">
                      <span className={`font-medium ${daySchedule ? 'text-green-600' : 'text-red-600'}`}>
                        {daySchedule ? '✓' : '✗'}
                      </span>
                      <span className="text-muted-foreground">{dayLabel}</span>
                      {daySchedule && (
                        <span className="text-xs text-muted-foreground">
                          ({daySchedule.opening_hour}:00-{daySchedule.closing_hour}:00)
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Time Slots - Full Width */}
        <div className="mb-6 rounded-lg border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-bold text-foreground flex items-center gap-2">
            <Clock className="h-6 w-6" />
            Horarios Disponibles para {formatSelectedDate(selectedDate)}
          </h2>
          
          {loading ? (
            <div className="text-center py-12">
              <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
              <p className="text-muted-foreground">Cargando horarios...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-destructive">
              <p className="mb-2">⚠️ {error}</p>
              <p className="text-sm text-muted-foreground">Intenta seleccionar otra fecha</p>
            </div>
          ) : timeSlots.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Clock className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg">No hay horarios disponibles para esta fecha</p>
              <p className="text-sm">Por favor, selecciona otra fecha</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Separar horarios por categorías para restaurantes */}
              {entity.type === 'restaurant' ? (
                <>
                  {/* Horarios de Almuerzo */}
                  {timeSlots.filter(slot => parseInt(slot.time.split(':')[0]) < 18).length > 0 && (
                    <div>
                      <h3 className="mb-3 text-base font-semibold text-foreground">Almuerzo</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                        {timeSlots
                          .filter(slot => parseInt(slot.time.split(':')[0]) < 18)
                          .map((slot) => (
                            <TimeSlotButton
                              key={slot.time}
                              slot={slot}
                              isSelected={selectedTimeSlot === slot.time}
                              onClick={() => slot.isAvailable && setSelectedTimeSlot(slot.time)}
                            />
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Horarios de Cena */}
                  {timeSlots.filter(slot => parseInt(slot.time.split(':')[0]) >= 18).length > 0 && (
                    <div>
                      <h3 className="mb-3 text-base font-semibold text-foreground">Cena</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                        {timeSlots
                          .filter(slot => parseInt(slot.time.split(':')[0]) >= 18)
                          .map((slot) => (
                            <TimeSlotButton
                              key={slot.time}
                              slot={slot}
                              isSelected={selectedTimeSlot === slot.time}
                              onClick={() => slot.isAvailable && setSelectedTimeSlot(slot.time)}
                            />
                          ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Horarios de Tour - Sin separación */
                <div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {timeSlots.map((slot) => (
                      <TimeSlotButton
                        key={slot.time}
                        slot={slot}
                        isSelected={selectedTimeSlot === slot.time}
                        onClick={() => slot.isAvailable && setSelectedTimeSlot(slot.time)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected Time Display */}
        {selectedTimeSlot && (
          <div className="mb-6 rounded-lg bg-green-50 border border-green-200 p-4">
            <p className="text-center text-green-800">
              <span className="font-medium">⏰ Horario seleccionado: </span>
              <span className="font-bold">
                {selectedTimeSlot} - {formatSelectedDate(selectedDate)}
              </span>
            </p>
          </div>
        )}

        {/* Auth Warning Alert */}
        {showAuthWarning && !isLoggedIn && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Inicio de sesión requerido</AlertTitle>
            <AlertDescription className="mt-2">
              <p className="mb-3">Debes iniciar sesión para continuar con la reserva.</p>
              <div className="flex gap-3">
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => router.push(`/auth/login?redirect=/booking/date?${entity.type}Id=${entity.id}`)}
                  className="bg-white hover:bg-gray-50"
                >
                  Iniciar Sesión
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => router.push(`/auth/register?redirect=/booking/date?${entity.type}Id=${entity.id}`)}
                  className="bg-white hover:bg-gray-50"
                >
                  Registrarse
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {/* Continue Button */}
        <div>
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

// Componente para botones de horario
interface TimeSlotButtonProps {
  slot: ProcessedTimeSlot;
  isSelected: boolean;
  onClick: () => void;
}

function TimeSlotButton({ slot, isSelected, onClick }: TimeSlotButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={!slot.isAvailable}
      className={`
        relative p-4 rounded-lg border transition-all hover:scale-105
        ${isSelected 
          ? 'bg-primary text-primary-foreground border-primary shadow-lg ring-2 ring-primary/20' 
          : slot.isAvailable 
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
          {slot.isAvailable 
            ? `${slot.availableSpots} ${slot.availableSpots === 1 ? 'lugar' : 'lugares'}`
            : 'Lleno'
          }
        </div>
      </div>
      {!slot.isAvailable && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-full h-px bg-destructive"></div>
        </div>
      )}
    </button>
  );
}
