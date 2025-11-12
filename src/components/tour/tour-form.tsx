'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { getErrorMessage } from '@/lib/error-handler';
import { tourService, type TourIn, type AppTour } from '@/services/tourService';
import TourMediaUpload from '@/components/tour/tour-media-upload';
import TourMediaManager from '@/components/tour/tour-media-manager';
import type { TourImageOut } from '@/services/tourMediaService';
import { establishmentService } from '@/services/establishmentService';

interface TourFormProps {
  token: string;
  initialData?: AppTour;
  tourId?: number;
  onSuccess?: (tour: AppTour) => void;
}

export default function TourForm({ token, initialData, tourId, onSuccess }: TourFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState<TourIn>({
    title: '',
    description: '',
    price: undefined,
    capacity: undefined,
  });
  const [createdTourId, setCreatedTourId] = useState<number | undefined>(tourId);
  const [tourImages, setTourImages] = useState<TourImageOut[]>([]);
  const [agencyId, setAgencyId] = useState<number | null>(null);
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

  useEffect(() => {
    const fetchAgencyData = async () => {
      if (token && !initialData) {
        try {
          const profile = await establishmentService.getCurrentUser(token);
          setAgencyId(profile?.id || null);
          
          // Fetch agency location data
          if (profile?.id) {
            const agency = await establishmentService.getToursAgency(profile.id, token);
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
        } catch (error) {
          console.error('Error fetching agency data:', error);
          setErrorMessage('No se pudo obtener la información de la agencia.');
        }
      } else if (initialData) {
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
      }
    };
    fetchAgencyData();
  }, [token, initialData]);

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.name,
        description: initialData.description || '',
        price: initialData.price,
        capacity: initialData.capacity,
      });
    }
  }, [initialData]);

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

    if (!agencyLocation) {
      setErrorMessage('No se pudo obtener la ubicación de la agencia.');
      return;
    }

    setLoading(true);

    try {
      let result: AppTour;
      
      // Create tour data with agency location
      const tourData: TourIn = {
        ...formData,
        ...agencyLocation,
      };
      
      if (tourId) {
        const updatedTour = await tourService.updateTour(tourId, tourData, token);
        result = await tourService.fetchAppTourById(updatedTour.id);
        setSuccessMessage("El tour se ha actualizado exitosamente.");
        setTimeout(() => {
          if (onSuccess) onSuccess(result);
          else router.push(`/tour/${result.id}`);
        }, 1500);
      } else {
        if (!agencyId) throw new Error('No se pudo identificar la agencia');
        const newTour = await tourService.createTour(tourData, agencyId, token);
        result = await tourService.fetchAppTourById(newTour.id);
        setCreatedTourId(result.id);
        setSuccessMessage("El tour se ha creado exitosamente.");
        setTimeout(() => {
          if (onSuccess) onSuccess(result);
          else router.push(`/tours-agency/${agencyId}/tours`);
        }, 1500);
      }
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
            onChange={(e) => setFormData({ ...formData, capacity: e.target.value ? parseInt(e.target.value) : undefined })}
            placeholder="Ej: 20"
            className={errors.capacity ? 'border-destructive' : ''}
          />
          {errors.capacity && <p className="text-sm text-destructive">{errors.capacity}</p>}
        </div>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/20 p-4">
        <div className="flex gap-3">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-blue-600 dark:text-blue-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100">Ubicación automática</h3>
            <p className="mt-1 text-sm text-blue-700 dark:text-blue-300">
              La ubicación de este tour se toma automáticamente de la dirección registrada en tu agencia.
            </p>
          </div>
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
