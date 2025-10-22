'use client';

import { useState } from 'react';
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
import { activityService, type ActivityIn } from '@/services/activityService';

interface ActivityFormProps {
  token: string;
}

export default function ActivityForm({ token }: ActivityFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<ActivityIn>({
    titulo: '',
    descripcion: '',
    tipo: 'experiencia',
    ubicacion: '',
    precio: undefined,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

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
    setError(null);

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const newActivity = await activityService.createActivity(formData, token);
      router.push(`/activity/${newActivity.id}`);
    } catch (err) {
      console.error('Error al crear actividad:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-lg bg-destructive/10 p-4 text-destructive">
          <p className="font-semibold">Error al crear actividad</p>
          <p className="text-sm">{error}</p>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="titulo">
          Título <span className="text-destructive">*</span>
        </Label>
        <Input
          id="titulo"
          type="text"
          value={formData.titulo}
          onChange={(e) =>
            setFormData({ ...formData, titulo: e.target.value })
          }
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
        <Label htmlFor="precio">Precio (ARS)</Label>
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

      <div className="flex gap-4">
        <Button
          type="submit"
          disabled={loading}
          className="flex-1"
        >
          {loading ? 'Creando...' : 'Crear Actividad'}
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
