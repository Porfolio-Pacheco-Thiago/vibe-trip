'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { getErrorMessage } from '@/lib/error-handler';
import { activityService, type ActivityIn, type AppActivity } from '@/services/activityService';
import ActivityMediaUpload from '@/components/activities/activity-media-upload';
import ActivityMediaManager from '@/components/activities/activity-media-manager';
import type { ActivityImageOut } from '@/services/activityMediaService';

interface ActivityFormProps {
  token: string;
  initialData?: AppActivity;
  activityId?: number;
  onSuccess?: (activity: AppActivity) => void;
}

/**
 * Reusable Activity Form Component
 * Handles both Create and Edit modes:
 * - Create mode: empty fields, uploads queued until activity is created
 * - Edit mode: pre-filled fields, can manage existing media immediately
 */

export default function ActivityForm({ token, initialData, activityId, onSuccess }: ActivityFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState<ActivityIn>({
    titulo: '',
    descripcion: '',
    tipo: 'experiencia',
    ubicacion: '',
    precio: undefined,
  });
  const [createdActivityId, setCreatedActivityId] = useState<number | undefined>(activityId);
  const [activityImages, setActivityImages] = useState<ActivityImageOut[]>([]);

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize form with initial data when provided
  useEffect(() => {
    if (initialData) {
      setFormData({
        titulo: initialData.name,
        descripcion: initialData.description || '',
        tipo: initialData.type as 'alojamiento' | 'experiencia' | 'culinario',
        ubicacion: initialData.location.address,
        precio: initialData.price,
      });
    }
  }, [initialData]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.titulo.trim()) {
      newErrors.titulo = 'El título es obligatorio';
    } else if (formData.titulo.length > 500) {
      newErrors.titulo = 'El título no puede exceder 500 caracteres';
    }

    if (!formData.descripcion.trim()) {
      newErrors.descripcion = 'La descripción es obligatoria';
    } else if (formData.descripcion.length > 2000) {
      newErrors.descripcion = 'La descripción no puede exceder 2000 caracteres';
    }

    if (!formData.tipo) {
      newErrors.tipo = 'El tipo es obligatorio';
    }

    if (formData.precio !== undefined && formData.precio < 0) {
      newErrors.precio = 'El precio debe ser mayor o igual a 0';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      let result: AppActivity;
      
      if (activityId) {
        // Update existing activity
        const updatedActivity = await activityService.updateActivity(activityId, formData, token);
        result = await activityService.fetchAppActivityById(updatedActivity.id);

        setSuccessMessage("La actividad se ha actualizado exitosamente.");

        setTimeout(() => {
          if (onSuccess) {
            onSuccess(result);
          } else {
            router.push(`/activity/${result.id}`);
          }
        }, 1500);
      } else {
        // Create new activity
        const newActivity = await activityService.createActivity(formData, token);
        result = await activityService.fetchAppActivityById(newActivity.id);
        
        // Set the created activity ID to enable image uploads
        setCreatedActivityId(result.id);
        
        setSuccessMessage("La actividad se ha creado exitosamente.");
        
        // Redirect to the activity view after creation
        setTimeout(() => {
          if (onSuccess) {
            onSuccess(result);
          } else {
            router.push(`/activity/${result.id}`);
          }
        }, 1500);
      }
    } catch (err) {
      console.error('Error al procesar actividad:', err);
      const errorMsg = getErrorMessage(err);
      setErrorMessage(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Alerta de éxito */}
      {successMessage && (
        <Alert variant="success" appearance="light" close={true} onClose={() => setSuccessMessage(null)}>
          <AlertIcon>
            <CircleCheck />
          </AlertIcon>
          <AlertTitle>{successMessage}</AlertTitle>
        </Alert>
      )}

      {/* Alerta de error */}
      {errorMessage && (
        <Alert variant="destructive" appearance="light" close={true} onClose={() => setErrorMessage(null)}>
          <AlertIcon>
            <CircleAlert />
          </AlertIcon>
          <AlertTitle>{errorMessage}</AlertTitle>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="titulo">
          Título <span className="text-destructive">*</span>
        </Label>
        <Input
          id="titulo"
          type="text"
          value={formData.titulo}
          onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
          maxLength={500}
          placeholder="Ej: Tour Gastronómico por Palermo"
          className={errors.titulo ? 'border-destructive' : ''}
        />
        {errors.titulo && (
          <p className="text-sm text-destructive">{errors.titulo}</p>
        )}
        <p className="text-xs text-muted-foreground">
          {formData.titulo.length}/500 caracteres
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="descripcion">
          Descripción <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id="descripcion"
          value={formData.descripcion}
          onChange={(e) =>
            setFormData({ ...formData, descripcion: e.target.value })
          }
          maxLength={2000}
          rows={5}
          placeholder="Describe tu actividad en detalle..."
          className={errors.descripcion ? 'border-destructive' : ''}
        />
        {errors.descripcion && (
          <p className="text-sm text-destructive">{errors.descripcion}</p>
        )}
        <p className="text-xs text-muted-foreground">
          {formData.descripcion.length}/2000 caracteres
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="tipo">
          Tipo <span className="text-destructive">*</span>
        </Label>
        <Select
          value={formData.tipo}
          onValueChange={(value: 'alojamiento' | 'experiencia' | 'culinario') =>
            setFormData({ ...formData, tipo: value })
          }
        >
          <SelectTrigger className={errors.tipo ? 'border-destructive' : ''}>
            <SelectValue placeholder="Selecciona un tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="experiencia">Experiencia</SelectItem>
            <SelectItem value="alojamiento">Alojamiento</SelectItem>
            <SelectItem value="culinario">Culinario</SelectItem>
          </SelectContent>
        </Select>
        {errors.tipo && (
          <p className="text-sm text-destructive">{errors.tipo}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="ubicacion">Ubicación</Label>
        <Input
          id="ubicacion"
          type="text"
          value={formData.ubicacion || ''}
          onChange={(e) =>
            setFormData({ ...formData, ubicacion: e.target.value })
          }
          placeholder="Ej: Palermo, Buenos Aires"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="precio">Precio (USD)</Label>
        <Input
          id="precio"
          type="number"
          min="0"
          step="0.01"
          value={formData.precio ?? ''}
          onChange={(e) =>
            setFormData({
              ...formData,
              precio: e.target.value ? parseFloat(e.target.value) : undefined,
            })
          }
          placeholder="Ej: 5000.00"
          className={errors.precio ? 'border-destructive' : ''}
        />
        {errors.precio && (
          <p className="text-sm text-destructive">{errors.precio}</p>
        )}
      </div>

      {/* Media Management Section */}
      <div className="pt-4 border-t border-border">
        {activityId ? (
          // Edit mode: Use ActivityMediaManager for existing activities
          <>
            <h3 className="text-lg font-semibold mb-4">Gestión de Imágenes y Videos</h3>
            <ActivityMediaManager
              activityId={activityId}
              token={token}
              disabled={loading}
            />
          </>
        ) : (
          // Create mode: Use ActivityMediaUpload that queues uploads
          <ActivityMediaUpload
            activityId={createdActivityId}
            token={token}
            onImagesChange={setActivityImages}
            disabled={loading}
          />
        )}
      </div>

      <div className="flex gap-4">
        <Button type="submit" disabled={loading} className="flex-1">
          {loading ? (
            <>
              <Spinner className="mr-2 size-4" />
              {activityId ? 'Guardando...' : 'Creando...'}
            </>
          ) : (
            activityId ? 'Guardar Cambios' : 'Crear Actividad'
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={loading}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
