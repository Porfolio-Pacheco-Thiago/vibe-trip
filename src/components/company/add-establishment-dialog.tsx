'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Building2, MapPin } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { EstablishmentType } from '@/types/company';

interface AddEstablishmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (establishment: NewEstablishment) => void;
}

export interface NewEstablishment {
  name: string;
  type: EstablishmentType;
  description: string;
  address: string;
  city: string;
  country: string;
}

export default function AddEstablishmentDialog({ 
  open, 
  onOpenChange,
  onAdd 
}: AddEstablishmentDialogProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<NewEstablishment>({
    name: '',
    type: 'tour_agency',
    description: '',
    address: '',
    city: '',
    country: 'Argentina',
  });

  const handleInputChange = (field: keyof NewEstablishment, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleTypeChange = (value: string) => {
    setFormData(prev => ({ ...prev, type: value as EstablishmentType }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1500));

      onAdd(formData);

      toast({
        title: "Establecimiento creado",
        description: `${formData.name} se agregó correctamente a tu empresa.`,
        variant: "default",
      });

      // Reset form
      setFormData({
        name: '',
        type: 'tour_agency',
        description: '',
        address: '',
        city: '',
        country: 'Argentina',
      });

      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo crear el establecimiento. Intenta nuevamente.",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const establishmentTypeLabels: Record<EstablishmentType, string> = {
    tour_agency: 'Agencia de Turismo',
    restaurant: 'Restaurante',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-bold">Agregar establecimiento</DialogTitle>
              <DialogDescription>
                Crea un nuevo establecimiento para tu empresa
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          {/* Establishment Name */}
          <div className="space-y-2">
            <Label htmlFor="establishment-name">Nombre del establecimiento *</Label>
            <Input
              id="establishment-name"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Ej: Sucursal Centro"
              required
              className="transition-all focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Establishment Type */}
          <div className="space-y-2">
            <Label htmlFor="establishment-type">Tipo de establecimiento *</Label>
            <Select value={formData.type} onValueChange={handleTypeChange}>
              <SelectTrigger id="establishment-type" className="transition-all focus:ring-2 focus:ring-primary/20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tour_agency">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    Agencia de Turismo
                  </div>
                </SelectItem>
                <SelectItem value="restaurant">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    Restaurante
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Selecciona el tipo que mejor describa tu establecimiento
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Descripción *</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Describe tu establecimiento, servicios que ofrece, horarios especiales, etc."
              rows={4}
              required
              className="transition-all focus:ring-2 focus:ring-primary/20 resize-none"
            />
            <p className="text-xs text-muted-foreground">
              Mínimo 20 caracteres
            </p>
          </div>

          {/* Location Information */}
          <div className="space-y-4 p-4 rounded-lg bg-muted/30 border border-border">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <MapPin className="w-4 h-4 text-primary" />
              Ubicación
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">Ciudad *</Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => handleInputChange('city', e.target.value)}
                  placeholder="Ej: Buenos Aires"
                  required
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="country">País *</Label>
                <Input
                  id="country"
                  value={formData.country}
                  onChange={(e) => handleInputChange('country', e.target.value)}
                  placeholder="Ej: Argentina"
                  required
                  className="transition-all focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Dirección completa *</Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                placeholder="Ej: Av. Corrientes 1234, Piso 5"
                required
                className="transition-all focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          {/* Mock Badge */}
          <Badge variant="outline" className="bg-amber-500/10 text-amber-700 border-amber-500/20 w-full justify-center">
            ⚠️ Modo demostración - El establecimiento no se guardará en el servidor
          </Badge>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isCreating}
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={isCreating || formData.description.length < 20}
              className="gap-2"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creando...
                </>
              ) : (
                <>
                  <Building2 className="w-4 h-4" />
                  Crear establecimiento
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
