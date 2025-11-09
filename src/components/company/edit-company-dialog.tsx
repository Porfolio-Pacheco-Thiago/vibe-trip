'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Upload, Building2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { CompanyProfile } from '@/types/company';
import Image from 'next/image';

interface EditCompanyDialogProps {
  company: CompanyProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (updatedCompany: Partial<CompanyProfile>) => Promise<void>;
}

export default function EditCompanyDialog({ 
  company, 
  open, 
  onOpenChange,
  onSave 
}: EditCompanyDialogProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: company.name,
    email: company.contact.email,
    phone: company.contact.phone,
    address: company.contact.address,
    website: company.contact.website || '',
    description: company.description || '',
  });
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      const updatedCompany: Partial<CompanyProfile> & { logoFile?: File } = {
        name: formData.name,
        description: formData.description || undefined,
        contact: {
          email: formData.email,
          phone: formData.phone,
          address: formData.address,
          website: formData.website || undefined,
        },
        // Pasar el File object si fue seleccionado
        ...(logoFile && { logoFile }),
      };

      // Llamar a onSave que ejecuta la actualización en el backend
      await onSave(updatedCompany);

      toast({
        title: "Perfil actualizado",
        description: "Los cambios se guardaron correctamente.",
        variant: "default",
      });

      onOpenChange(false);
    } catch (error) {
      console.error('Error saving company:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo actualizar el perfil. Intenta nuevamente.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Editar información de la empresa</DialogTitle>
          <DialogDescription>
            Actualiza los datos de tu empresa. Los cambios se reflejarán en tu perfil público.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Logo Upload */}
          <div className="space-y-3">
            <Label htmlFor="logo">Logo de la empresa</Label>
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-muted border-2 border-border flex items-center justify-center">
                {(logoPreview || (company.logo && company.logo.trim() !== '' && (company.logo.startsWith('http://') || company.logo.startsWith('https://')))) ? (
                  <Image
                    src={logoPreview || company.logo}
                    alt="Company logo"
                    fill
                    className="object-cover"
                    sizes="96px"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                    }}
                  />
                ) : (
                  <Building2 className="w-10 h-10 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1">
                <Label 
                  htmlFor="logo-upload" 
                  className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-colors border border-primary/20"
                >
                  <Upload className="w-4 h-4" />
                  Cambiar logo
                </Label>
                <Input
                  id="logo-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoChange}
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Formatos: JPG, PNG. Tamaño máximo: 2MB
                </p>
              </div>
            </div>
          </div>

          {/* Company Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Nombre de la empresa *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Ej: VibeTrip Tours"
              required
              className="transition-all focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Contact Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email de contacto *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="contacto@empresa.com"
                required
                className="transition-all focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Teléfono *</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                placeholder="+54 11 1234-5678"
                required
                className="transition-all focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          {/* Address */}
          <div className="space-y-2">
            <Label htmlFor="address">Dirección *</Label>
            <Input
              id="address"
              value={formData.address}
              onChange={(e) => handleInputChange('address', e.target.value)}
              placeholder="Av. Corrientes 1234, Buenos Aires"
              required
              className="transition-all focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Website */}
          <div className="space-y-2">
            <Label htmlFor="website">Sitio web</Label>
            <Input
              id="website"
              type="url"
              value={formData.website}
              onChange={(e) => handleInputChange('website', e.target.value)}
              placeholder="https://www.miempresa.com"
              className="transition-all focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              value={formData.description || ''}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Describe tu empresa, servicios y lo que te hace único..."
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground">
              Esta descripción aparecerá en el perfil público de tu empresa
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={isSaving}
              className="gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                'Guardar cambios'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
