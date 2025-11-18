'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CircleAlert, CircleCheck, X, Plus, XCircle, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getErrorMessage } from '@/lib/error-handler';
import { tourService, type TourIn, type AppTour } from '@/services/tourService';
import TourMediaUpload from '@/components/tour/tour-media-upload';
import TourMediaManager from '@/components/tour/tour-media-manager';
import type { TourImageOut } from '@/services/tourMediaService';
import { establishmentService } from '@/services/establishmentService';
import { Checkbox } from '@/components/ui/checkbox';
import LocationMap from '@/components/business/location-map';

interface TourFormProps {
  token: string;
  initialData?: AppTour;
  tourId?: number;
  onSuccess?: (tour: AppTour) => void;
  agencyId?: number;
}

interface HorarioBloque {
  dias: string[];
  inicio: string;
  fin: string;
}

export default function TourForm({ token, initialData, tourId, onSuccess, agencyId: propAgencyId }: TourFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState<TourIn>({
    title: '',
    description: '',
    price: undefined,
    capacity: undefined,
    duration: undefined,
    // Location fields
    country: 'Argentina',
    locality: '',
    place_id: '',
    postal_code: '',
    additional_info: '',
    formatted_address: '',
    latitude: 0,
    longitude: 0,
  });
  const [createdTourId, setCreatedTourId] = useState<number | undefined>(tourId);
  const [tourImages, setTourImages] = useState<TourImageOut[]>([]);
  const [agencyId, setAgencyId] = useState<number | null>(null);
  const [addressInputActive, setAddressInputActive] = useState(false);
  const [agencyLocation, setAgencyLocation] = useState<{
    country: string;
    locality: string;
    place_id: string;
    postal_code: string;
    additional_info: string;
    formatted_address: string;
    latitude: number;
    longitude: number;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [horarios, setHorarios] = useState<HorarioBloque[]>([]);
  const [horarioErrors, setHorarioErrors] = useState<Record<number, string>>({});

  // Días de la semana para horarios
  const diasSemana = [
    "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
  ];

  // Helper function to check if a day is already used in other blocks
  const isDayUsedInOtherBlock = (dia: string, currentBlockIdx: number): boolean => {
    return horarios.some((h, idx) => idx !== currentBlockIdx && h.dias.includes(dia));
  };

  // Funciones para gestionar horarios
  const addHorario = () => {
    setHorarios(prev => [
      ...prev,
      { dias: [], inicio: "09:00", fin: "18:00" }
    ]);
  };

  const removeHorario = (index: number) => {
    setHorarios(prev => prev.filter((_, idx) => idx !== index));
    setHorarioErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[index];
      // Reindex errors for remaining horarios
      const reindexed: Record<number, string> = {};
      Object.entries(newErrors).forEach(([key, value]) => {
        const idx = parseInt(key);
        if (idx > index) {
          reindexed[idx - 1] = value;
        } else if (idx < index) {
          reindexed[idx] = value;
        }
      });
      return reindexed;
    });
  };

  const handleDiasChange = (horarioIdx: number, dia: string) => {
    setHorarios(prev => prev.map((h, idx) => {
      if (idx !== horarioIdx) return h;
      const diasActuales = Array.isArray(h.dias) ? h.dias : [];
      const nuevaLista = diasActuales.includes(dia)
        ? diasActuales.filter(d => d !== dia)
        : [...diasActuales, dia];
      return { ...h, dias: nuevaLista };
    }));
  };

  const handleHorarioChange = (horarioIdx: number, field: "inicio" | "fin", value: string) => {
    setHorarios(prev => {
      const newHorarios = [...prev];
      // Extract only the hour part (00-23), ignore minutes
      const hour = parseInt(value.split(':')[0], 10);
      if (isNaN(hour) || hour < 0 || hour > 23) {
        return prev; // Invalid hour, don't update
      }
      // Store as HH:00 format (only full hours)
      newHorarios[horarioIdx][field] = `${hour.toString().padStart(2, '0')}:00`;
      
      // Validate closing hour > opening hour
      const inicioHour = parseInt(newHorarios[horarioIdx].inicio.split(':')[0], 10);
      const finHour = parseInt(newHorarios[horarioIdx].fin.split(':')[0], 10);
      
      setHorarioErrors(prevErrors => {
        const newErrors = { ...prevErrors };
        if (finHour <= inicioHour) {
          newErrors[horarioIdx] = 'La hora de cierre debe ser mayor que la hora de apertura';
        } else {
          delete newErrors[horarioIdx];
        }
        return newErrors;
      });
      
      return newHorarios;
    });
  };

  useEffect(() => {
    const fetchAgencyData = async () => {
      // If agencyId is provided via props, use it directly
      if (propAgencyId) {
        setAgencyId(propAgencyId);
        
        // Fetch agency location data for fallback
        try {
          const currentUser = await establishmentService.getCurrentUser(token);
          if (currentUser?.id) {
            const agencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
            const agency = agencies.find(a => a.id === propAgencyId);
            if (agency) {
              setAgencyLocation({
                country: agency.country || 'Argentina',
                locality: agency.locality || '',
                place_id: agency.place_id || '',
                postal_code: agency.postal_code || '',
                additional_info: agency.additional_info || '',
                formatted_address: agency.formatted_address || '',
                latitude: agency.latitude || 0,
                longitude: agency.longitude || 0,
              });
            }
          }
        } catch (error) {
          console.warn('⚠️ Could not fetch agency location data:', error);
        }
        return;
      }
      
      // If editing existing tour, use the tour's agency
      if (initialData) {
        setAgencyId(initialData.agency_id);
        setAgencyLocation({
          country: initialData.location.country,
          locality: initialData.location.city,
          place_id: '',
          postal_code: '',
          additional_info: initialData.location.neighborhood,
          formatted_address: initialData.location.address,
          latitude: initialData.location.coordinates.lat,
          longitude: initialData.location.coordinates.lng,
        });
        return;
      }
      
      // Fallback: fetch first agency (legacy behavior)
      if (token && !initialData) {
        try {
          const currentUser = await establishmentService.getCurrentUser(token);
          console.log('👤 Current user:', currentUser);
          
          if (!currentUser?.id) {
            setErrorMessage('No se pudo identificar el usuario.');
            return;
          }
          
          const agencies = await establishmentService.getOwnerToursAgencies(currentUser.id);
          console.log('🏢 Tours agencies:', agencies);
          
          if (agencies.length === 0) {
            setErrorMessage('No tienes ninguna agencia de tours registrada. Primero debes crear una agencia.');
            return;
          }
          
          // Use the first agency as fallback
          const agency = agencies[0];
          setAgencyId(agency.id);
          
          setAgencyLocation({
            country: agency.country || 'Argentina',
            locality: agency.locality || '',
            place_id: agency.place_id || '',
            postal_code: agency.postal_code || '',
            additional_info: agency.additional_info || '',
            formatted_address: agency.formatted_address || '',
            latitude: agency.latitude || 0,
            longitude: agency.longitude || 0,
          });
        } catch (error) {
          console.error('❌ Error fetching agency data:', error);
          setErrorMessage('No se pudo obtener la información de la agencia. Verifica que tienes una agencia de tours creada.');
        }
      }
    };
    fetchAgencyData();
  }, [token, initialData, propAgencyId]);

  useEffect(() => {
    const loadAvailability = async () => {
      if (initialData && tourId && token) {
        setFormData({
          title: initialData.name,
          description: initialData.description || '',
          price: initialData.price,
          capacity: initialData.capacity,
          duration: initialData.duration,
          // Load location from tour
          country: initialData.location.country,
          locality: initialData.location.city,
          place_id: '',
          postal_code: '',
          additional_info: initialData.location.neighborhood,
          formatted_address: initialData.location.address,
          latitude: initialData.location.coordinates.lat,
          longitude: initialData.location.coordinates.lng,
        });
        
        // Load availability from backend
        try {
          const availability = await tourService.getAvailability(tourId, token);
          if (availability) {
            // Convert backend format to horarios format
            const diasMap: Record<string, string> = {
              "monday": "Lunes",
              "tuesday": "Martes",
              "wednesday": "Miércoles",
              "thursday": "Jueves",
              "friday": "Viernes",
              "saturday": "Sábado",
              "sunday": "Domingo"
            };

            // Set capacity and duration from availability
            setFormData(prev => ({
              ...prev,
              capacity: availability.capacity,
              duration: availability.duration * 60, // Convert hours to minutes
            }));

            // Group days by same hours
            const bloques: Record<string, { dias: string[], inicio: string, fin: string }> = {};
            
            Object.keys(diasMap).forEach(dayKey => {
              if (availability[dayKey]) {
                const opening = availability[dayKey].opening_hour;
                const closing = availability[dayKey].closing_hour;
                const inicio = `${opening.toString().padStart(2, '0')}:00`;
                const fin = `${closing.toString().padStart(2, '0')}:00`;
                const key = `${inicio}-${fin}`;
                
                if (!bloques[key]) {
                  bloques[key] = { dias: [], inicio, fin };
                }
                bloques[key].dias.push(diasMap[dayKey]);
              }
            });

            setHorarios(Object.values(bloques));
          }
        } catch (error) {
          console.warn('No availability data found for tour:', error);
        }
      }
    };
    
    loadAvailability();
  }, [initialData, tourId, token]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) {
      newErrors.title = 'El título es obligatorio';
    } else if (formData.title.length > 500) {
      newErrors.title = 'El título no puede exceder 500 caracteres';
    }
    if (formData.description && formData.description.length > 2000) {
      newErrors.description = 'La descripción no puede exceder 2000 caracteres';
    }
    if (formData.price !== undefined && formData.price < 0) {
      newErrors.price = 'El precio debe ser mayor o igual a 0';
    }
    if (formData.capacity !== undefined && formData.capacity < 1) {
      newErrors.capacity = 'La capacidad debe ser al menos 1';
    }
    if (formData.duration !== undefined && formData.duration < 1) {
      newErrors.duration = 'La duración debe ser al menos 1 minuto';
    }
    // Validate location
    if (!formData.formatted_address || !formData.formatted_address.trim()) {
      newErrors.location = 'La dirección es obligatoria';
    }
    if (!formData.latitude || !formData.longitude || (formData.latitude === 0 && formData.longitude === 0)) {
      newErrors.coordinates = 'Debes marcar la ubicación en el mapa';
    }
    // Validate horarios if they exist
    if (horarios && horarios.length > 0) {
      const hasDaysSelected = horarios.some(h => h.dias && h.dias.length > 0);
      if (!hasDaysSelected) {
        newErrors.horarios = 'Si configuras horarios, debes seleccionar al menos un día';
      }
      
      // Check for existing horario errors (e.g., closing hour <= opening hour)
      if (Object.keys(horarioErrors).length > 0) {
        newErrors.horarios = 'Corrige los errores en los horarios antes de continuar';
      }
      
      // Validate each horario block
      for (let i = 0; i < horarios.length; i++) {
        const horario = horarios[i];
        
        // Extract hour values
        const inicioHour = parseInt(horario.inicio.split(':')[0], 10);
        const finHour = parseInt(horario.fin.split(':')[0], 10);
        
        // Check that closing hour is not smaller than opening hour
        if (finHour <= inicioHour) {
          newErrors.horarios = `Horario ${i + 1}: La hora de cierre debe ser mayor que la hora de apertura`;
          break;
        }
      }
      
      // Check for duplicate days across different blocks
      const allDaysUsed: string[] = [];
      for (let i = 0; i < horarios.length; i++) {
        const horario = horarios[i];
        for (const dia of horario.dias) {
          if (allDaysUsed.includes(dia)) {
            newErrors.horarios = `El día ${dia} está configurado en más de un bloque de horario`;
            break;
          }
          allDaysUsed.push(dia);
        }
        if (newErrors.horarios) break;
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!validateForm()) return;

    if (!tourId && !agencyId) {
      setErrorMessage('No se pudo identificar la agencia.');
      return;
    }

    setLoading(true);

    try {
      let result: AppTour;
      let finalTourId: number;
      
      // Create tour data with its own location
      const tourData: TourIn = {
        title: formData.title,
        description: formData.description,
        price: formData.price,
        capacity: formData.capacity,
        country: formData.country,
        locality: formData.locality,
        place_id: formData.place_id,
        postal_code: formData.postal_code,
        additional_info: formData.additional_info,
        formatted_address: formData.formatted_address,
        latitude: formData.latitude,
        longitude: formData.longitude,
      };
      
      if (tourId) {
        const updatedTour = await tourService.updateTour(tourId, tourData, token);
        finalTourId = updatedTour.id;
      } else {
        if (!agencyId) throw new Error('No se pudo identificar la agencia');
        const newTour = await tourService.createTour(tourData, agencyId, token);
        finalTourId = newTour.id;
        setCreatedTourId(finalTourId);
      }

      // Save availability separately if duration and horarios are provided
      if (formData.duration && horarios.length > 0) {
        const hasValidHorarios = horarios.some(h => h.dias && h.dias.length > 0);
        
        if (hasValidHorarios) {
          // Convert horarios to the backend format
          const diasMap: Record<string, string> = {
            "Lunes": "monday",
            "Martes": "tuesday",
            "Miércoles": "wednesday",
            "Jueves": "thursday",
            "Viernes": "friday",
            "Sábado": "saturday",
            "Domingo": "sunday"
          };

          const availabilityPayload: Record<string, any> = {
            capacity: formData.capacity || 1,
            duration: Math.floor(formData.duration / 60) || 1, // Convert minutes to hours
          };

          horarios.forEach((bloque) => {
            const inicioHour = parseInt(bloque.inicio.split(':')[0]) || 9;
            const finHour = parseInt(bloque.fin.split(':')[0]) || 18;
            
            bloque.dias.forEach((diaNombre) => {
              const diaKey = diasMap[diaNombre];
              if (diaKey) {
                availabilityPayload[diaKey] = {
                  opening_hour: inicioHour,
                  closing_hour: finHour
                };
              }
            });
          });

          // Save availability using the backend API
          await tourService.saveAvailability(finalTourId, availabilityPayload, token);
        }
      }

      // Fetch the complete tour data
      result = await tourService.fetchAppTourById(finalTourId);
      
      setSuccessMessage(tourId ? "El tour se ha actualizado exitosamente." : "El tour se ha creado exitosamente.");
      setTimeout(() => {
        if (onSuccess) onSuccess(result);
        else router.push(tourId ? `/tour/${result.id}` : `/tours-agency/${agencyId}/tours`);
      }, 1500);
    } catch (err) {
      console.error('Error al procesar tour:', err);
      setErrorMessage(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {successMessage && (
        <Alert variant="success" appearance="light" close={true} onClose={() => setSuccessMessage(null)}>
          <AlertIcon><CircleCheck /></AlertIcon>
          <AlertTitle>{successMessage}</AlertTitle>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive" appearance="light" close={true} onClose={() => setErrorMessage(null)}>
          <AlertIcon><CircleAlert /></AlertIcon>
          <AlertTitle>{errorMessage}</AlertTitle>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="title">Título <span className="text-destructive">*</span></Label>
        <Input
          id="title"
          type="text"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          maxLength={500}
          placeholder="Ej: Tour de Aventura en Patagonia"
          className={errors.title ? 'border-destructive' : ''}
        />
        {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
        <p className="text-xs text-muted-foreground">{formData.title.length}/500 caracteres</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <Textarea
          id="description"
          value={formData.description || ''}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          maxLength={2000}
          rows={5}
          placeholder="Describe tu tour en detalle..."
          className={errors.description ? 'border-destructive' : ''}
        />
        {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
        <p className="text-xs text-muted-foreground">{formData.description?.length || 0}/2000 caracteres</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">Precio (USD)</Label>
          <Input
            id="price"
            type="number"
            min="0"
            step="0.1"
            value={formData.price ?? ''}
            onChange={(e) => setFormData({ ...formData, price: e.target.value ? parseFloat(e.target.value) : undefined })}
            placeholder="Ej: 150.00"
            className={errors.price ? 'border-destructive' : ''}
          />
          {errors.price && <p className="text-sm text-destructive">{errors.price}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="capacity">Capacidad (personas)</Label>
          <Input
            id="capacity"
            type="number"
            min="1"
            step="1"
            value={formData.capacity ?? ''}
            onChange={(e) => {
              const value = e.target.value;
              if (!value) {
                setFormData({ ...formData, capacity: undefined });
                return;
              }
              const num = parseInt(value, 10);
              if (!isNaN(num) && num >= 1) {
                setFormData({ ...formData, capacity: num });
              }
            }}
            onBlur={(e) => {
              // Al perder foco, normalizar el valor
              if (e.target.value && formData.capacity) {
                e.target.value = String(formData.capacity);
              }
            }}
            placeholder="Ej: 20"
            className={errors.capacity ? 'border-destructive' : ''}
          />
          {errors.capacity && <p className="text-sm text-destructive">{errors.capacity}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="duration">Duración (minutos)</Label>
          <Input
            id="duration"
            type="number"
            min="1"
            step="1"
            value={formData.duration ?? ''}
            onChange={(e) => setFormData({ ...formData, duration: e.target.value ? parseInt(e.target.value) : undefined })}
            placeholder="Ej: 120"
            className={errors.duration ? 'border-destructive' : ''}
          />
          {errors.duration && <p className="text-sm text-destructive">{errors.duration}</p>}
        </div>
      </div>

      <div className="border-t border-border pt-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <Label className="flex items-center gap-2">
            <span className="text-lg">🕒</span>
            Horarios (opcional)
          </Label>
          {horarios && horarios.length > 0 && (
            <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
              ✓ {horarios.length} horario{horarios.length !== 1 ? 's' : ''}
            </Badge>
          )}
        </div>
        
        {(!horarios || horarios.length === 0) && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              💡 Agregá los horarios para que tus clientes sepan cuándo pueden reservar.
            </p>
          </div>
        )}
        
        <div className="flex flex-col gap-4">
          {horarios?.map((horario: { dias: string[], inicio: string, fin: string }, idx: number) => (
            <div key={idx} className="flex flex-col gap-3 border rounded-lg p-4 bg-gradient-to-br from-muted/30 to-muted/10 shadow-sm">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Horario {idx + 1}</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeHorario(idx)}
                  className="h-7 px-2 text-destructive hover:text-destructive hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Eliminar
                </Button>
              </div>
              
              <div>
                <Label className="text-xs text-muted-foreground mb-2 block">Días de la semana:</Label>
                <div className="flex flex-wrap gap-2">
                  {diasSemana.map((dia) => {
                    const seleccionado = horario.dias.includes(dia);
                    const yaUsadoEnOtroBloque = isDayUsedInOtherBlock(dia, idx);
                    const deshabilitado = yaUsadoEnOtroBloque && !seleccionado;
                    return (
                      <button
                        type="button"
                        key={dia}
                        disabled={deshabilitado}
                        className={[
                          "px-3 py-1.5 rounded-md text-xs font-medium border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1",
                          seleccionado
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : deshabilitado
                            ? "bg-muted border-muted text-muted-foreground/40 cursor-not-allowed opacity-50"
                            : "bg-background border-border text-muted-foreground hover:bg-primary/10 hover:border-primary/50"
                        ].join(" ")}
                        onClick={function(e) {
                          e.preventDefault();
                          if (!deshabilitado) {
                            handleDiasChange(idx, dia);
                          }
                        }}
                        aria-pressed={seleccionado}
                        title={deshabilitado ? `${dia} ya está configurado en otro bloque` : ''}
                      >
                        {dia.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>
              
              <div className="flex gap-3 items-center pt-2">
                <div className="flex-1">
                  <Label htmlFor={`inicio-${idx}`} className="text-xs text-muted-foreground mb-1.5 block">Desde:</Label>
                  <Input
                    id={`inicio-${idx}`}
                    type="time"
                    value={horario.inicio}
                    onChange={(e) => handleHorarioChange(idx, "inicio", e.target.value)}
                    step="3600"
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Solo horas completas (00-23)</p>
                </div>
                <div className="flex-1">
                  <Label htmlFor={`fin-${idx}`} className="text-xs text-muted-foreground mb-1.5 block">Hasta:</Label>
                  <Input
                    id={`fin-${idx}`}
                    type="time"
                    value={horario.fin}
                    onChange={(e) => handleHorarioChange(idx, "fin", e.target.value)}
                    step="3600"
                    className={horarioErrors[idx] ? 'border-destructive' : 'w-full'}
                  />
                  <p className="text-xs text-muted-foreground mt-1">Solo horas completas (00-23)</p>
                </div>
              </div>
              {horarioErrors[idx] && (
                <div className="flex items-center gap-2 p-2 bg-destructive/10 border border-destructive/20 rounded-md">
                  <CircleAlert className="h-4 w-4 text-destructive flex-shrink-0" />
                  <p className="text-sm text-destructive">{horarioErrors[idx]}</p>
                </div>
              )}
            </div>
          ))}
          
          <Button
            type="button"
            variant="outline"
            onClick={addHorario}
            className="w-full gap-2 border-dashed hover:border-primary hover:bg-primary/5"
          >
            <span className="text-lg">+</span>
            Agregar nuevo horario
          </Button>
        </div>
      </div>

      {/* Location Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <MapPin className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Ubicación del Tour <span className="text-destructive">*</span></h3>
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="address">Dirección o punto de encuentro <span className="text-destructive">*</span></Label>
          <Input
            id="address"
            value={formData.formatted_address || ''}
            onChange={(e) => {
              setFormData({ ...formData, formatted_address: e.target.value });
              setAddressInputActive(true);
            }}
            onFocus={() => setAddressInputActive(true)}
            onBlur={() => setTimeout(() => setAddressInputActive(false), 300)}
            placeholder="Ej: Av. Corrientes 1234, Buenos Aires"
            className={errors.location ? 'border-destructive' : ''}
          />
          {errors.location && (
            <p className="text-sm text-destructive">{errors.location}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Ingresá la dirección donde inicia el tour o el punto de encuentro
          </p>
        </div>

        <div className="space-y-2">
          <Label>Marca la ubicación en el mapa <span className="text-destructive">*</span></Label>
          <div className="overflow-hidden rounded-lg border border-border">
            <LocationMap
              coordinates={{
                lat: formData.latitude || 0,
                lng: formData.longitude || 0,
              }}
              onCoordinatesChange={(coords) => {
                setFormData({
                  ...formData,
                  latitude: coords.lat,
                  longitude: coords.lng,
                });
              }}
              onAddressChange={(address) => {
                if (!addressInputActive) {
                  setFormData({ ...formData, formatted_address: address });
                }
              }}
              onLocationDataChange={(locationData) => {
                setFormData({
                  ...formData,
                  place_id: locationData.place_id,
                  formatted_address: locationData.formatted_address,
                  country: locationData.country,
                  locality: locationData.locality,
                  postal_code: locationData.postal_code,
                  additional_info: locationData.additional_info,
                  latitude: locationData.latitude,
                  longitude: locationData.longitude,
                });
              }}
              addressInput={formData.formatted_address || ''}
              addressInputActive={addressInputActive}
              onAddressInputActiveChange={setAddressInputActive}
            />
          </div>
          {errors.coordinates && (
            <p className="text-sm text-destructive">{errors.coordinates}</p>
          )}
          <p className="text-xs text-muted-foreground">
            📍 Hacé click en el mapa para marcar la ubicación exacta donde inicia el tour
          </p>
          {formData.latitude && formData.longitude && formData.latitude !== 0 && formData.longitude !== 0 && (
            <p className="text-xs text-green-600 font-medium">
              ✓ Coordenadas: {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
            </p>
          )}
        </div>
      </div>

      <div className="pt-4 border-t border-border">
        {tourId ? (
          <>
            <h3 className="text-lg font-semibold mb-4">Gestión de Imágenes y Videos</h3>
            <TourMediaManager tourId={tourId} token={token} disabled={loading} />
          </>
        ) : (
          <TourMediaUpload tourId={createdTourId} token={token} onImagesChange={setTourImages} disabled={loading} />
        )}
      </div>

      <div className="flex gap-4">
        <Button type="submit" disabled={loading} className="flex-1">
          {loading ? (
            <>
              <Spinner className="mr-2 size-4" />
              {tourId ? 'Guardando...' : 'Creando...'}
            </>
          ) : (
            tourId ? 'Guardar Cambios' : 'Crear Tour'
          )}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
