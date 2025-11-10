'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Upload, Building2, MapPin, Save, X } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { CompanyProfile } from '@/types/company';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { ownerService, type OwnerLocation } from '@/services/ownerService';
import { establishmentService } from '@/services/establishmentService';

// Importar el mapa dinámicamente
const LocationMap = dynamic(
  () => import('@/components/business/location-map'),
  { 
    ssr: false,
    loading: () => (
      <div className="h-[400px] w-full rounded-lg border border-border bg-muted/20 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full bg-muted animate-pulse mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando mapa...</p>
        </div>
      </div>
    )
  }
);

interface EditCompanyProfileProps {
  company: CompanyProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: () => Promise<void>;
  token: string;
  ownerId: number;
}

export default function EditCompanyProfile({ 
  company, 
  open, 
  onOpenChange,
  onSave,
  token,
  ownerId
}: EditCompanyProfileProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  
  // Datos generales
  const [formData, setFormData] = useState({
    name: company.name,
    email: company.contact.email,
    phone: company.contact.phone,
    website: company.contact.website || '',
    description: company.description || '',
  });
  
  // Logo
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  
  // Ubicación
  const [locationData, setLocationData] = useState<OwnerLocation>({
    place_id: null,
    formatted_address: company.contact.address || null,
    latitude: null,
    longitude: null,
    country: null,
    locality: null,
    postal_code: null,
    additional_info: null,
  });
  
  // Establecimientos para mostrar en el mapa
  const [establishments, setEstablishments] = useState<any[]>([]);

  // Cargar ubicación y establecimientos al abrir
  useEffect(() => {
    if (open && ownerId && token) {
      loadLocationAndEstablishments();
    }
  }, [open, ownerId, token]);

  const loadLocationAndEstablishments = async () => {
    try {
      // Cargar ubicación actual
      const location = await ownerService.getOwnerLocation(ownerId, token);
      setLocationData(location);
      
      // Cargar establecimientos del owner
      const [restaurants, agencies] = await Promise.all([
        establishmentService.getOwnerRestaurants(ownerId).catch(() => []),
        establishmentService.getOwnerToursAgencies(ownerId).catch(() => [])
      ]);
      
      // Combinar todos los establecimientos
      const allEstablishments = [
        ...restaurants.map(r => ({
          id: r.id,
          name: r.title,
          type: 'restaurant',
          latitude: r.latitude,
          longitude: r.longitude,
        })),
        ...agencies.map(a => ({
          id: a.id,
          name: a.title,
          type: 'agency',
          latitude: a.latitude,
          longitude: a.longitude,
        }))
      ].filter(e => e.latitude && e.longitude);
      
      setEstablishments(allEstablishments);
    } catch (error) {
      console.error('Error loading location and establishments:', error);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validar tamaño (2MB máximo)
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "Archivo muy grande",
          description: "El logo debe ser menor a 2MB",
          variant: "destructive",
        });
        return;
      }
      
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLocationSelect = (location: { lat: number; lng: number; address: string }) => {
    setLocationData(prev => ({
      ...prev,
      latitude: location.lat,
      longitude: location.lng,
      formatted_address: location.address,
    }));
  };

  const handleSaveGeneral = async () => {
    setIsSaving(true);
    try {
      // Actualizar datos generales del owner
      await ownerService.updateOwner(
        ownerId,
        {
          name: formData.name,
          contact_email: formData.email,
          contact_phone: formData.phone,
          website: formData.website || undefined,
          description: formData.description || undefined,
          profile_picture: logoFile || undefined,
        },
        token
      );

      toast({
        title: "Información actualizada",
        description: "Los datos generales se guardaron correctamente.",
        variant: "default",
      });

      await onSave();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo actualizar la información.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveLocation = async () => {
    setIsSaving(true);
    try {
      // Actualizar ubicación del owner
      await ownerService.updateOwnerLocation(
        ownerId,
        locationData,
        token
      );

      toast({
        title: "Ubicación actualizada",
        description: "La ubicación se guardó correctamente.",
        variant: "default",
      });

      await onSave();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo actualizar la ubicación.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold flex items-center gap-2">
            <Building2 className="w-6 h-6 text-primary" />
            Editar Perfil de Empresa
          </DialogTitle>
          <DialogDescription>
            Gestiona toda la información de tu empresa: datos generales, ubicación y establecimientos.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="general">Información General</TabsTrigger>
            <TabsTrigger value="location">Ubicación y Mapa</TabsTrigger>
          </TabsList>

          {/* TAB: Información General */}
          <TabsContent value="general" className="space-y-6 mt-6">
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

            {/* Nombre de la empresa */}
            <div className="space-y-2">
              <Label htmlFor="name">Nombre de la empresa *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="Ej: Mi Empresa S.A."
                required
              />
            </div>

            {/* Email de contacto */}
            <div className="space-y-2">
              <Label htmlFor="email">Email de contacto *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="contacto@empresa.com"
                required
              />
            </div>

            {/* Teléfono */}
            <div className="space-y-2">
              <Label htmlFor="phone">Teléfono</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                placeholder="+54 9 11 1234-5678"
              />
            </div>

            {/* Sitio web */}
            <div className="space-y-2">
              <Label htmlFor="website">Sitio web</Label>
              <Input
                id="website"
                type="url"
                value={formData.website}
                onChange={(e) => handleInputChange('website', e.target.value)}
                placeholder="https://www.empresa.com"
              />
            </div>

            {/* Descripción */}
            <div className="space-y-2">
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Describe tu empresa, servicios y valores..."
                rows={4}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground">
                Esta descripción aparecerá en tu perfil público
              </p>
            </div>

            {/* Botones de acción */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                <X className="w-4 h-4 mr-2" />
                Cancelar
              </Button>
              <Button
                onClick={handleSaveGeneral}
                disabled={isSaving || !formData.name || !formData.email}
                className="gap-2"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Guardar cambios
                  </>
                )}
              </Button>
            </div>
          </TabsContent>

          {/* TAB: Ubicación y Mapa */}
          <TabsContent value="location" className="space-y-6 mt-6">
            <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <div className="flex gap-3">
                <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
                    Ubicación de tu empresa
                  </h4>
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    Esta ubicación se mostrará como la sede principal de tu empresa. 
                    También puedes ver todos tus establecimientos en el mapa.
                  </p>
                </div>
              </div>
            </div>

            {/* Dirección formateada */}
            <div className="space-y-2">
              <Label htmlFor="address">Dirección</Label>
              <Input
                id="address"
                value={locationData.formatted_address || ''}
                onChange={(e) => setLocationData(prev => ({ ...prev, formatted_address: e.target.value }))}
                placeholder="Busca o ingresa una dirección"
              />
              <p className="text-xs text-muted-foreground">
                Haz clic en el mapa para seleccionar una ubicación precisa
              </p>
            </div>

            {/* Mapa */}
            <div className="space-y-2">
              <Label>Mapa interactivo</Label>
              <div className="rounded-lg overflow-hidden border-2 border-border">
                <LocationMap
                  coordinates={
                    locationData.latitude && locationData.longitude
                      ? { lat: locationData.latitude, lng: locationData.longitude }
                      : { lat: -34.603722, lng: -58.381592 } // Buenos Aires por defecto
                  }
                  onCoordinatesChange={(coords) => {
                    setLocationData(prev => ({
                      ...prev,
                      latitude: coords.lat,
                      longitude: coords.lng,
                    }));
                  }}
                  onLocationDataChange={(data) => {
                    setLocationData(prev => ({
                      ...prev,
                      place_id: data.place_id || null,
                      formatted_address: data.formatted_address,
                      latitude: data.latitude,
                      longitude: data.longitude,
                      country: data.country || null,
                      locality: data.locality || null,
                      postal_code: data.postal_code || null,
                      additional_info: prev.additional_info,
                    }));
                  }}
                  addressInput={locationData.formatted_address || ''}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {establishments.length > 0 
                  ? `Se encontraron ${establishments.length} establecimiento(s) asociado(s)`
                  : 'No hay establecimientos registrados aún'}
              </p>
            </div>

            {/* Información adicional */}
            <div className="space-y-2">
              <Label htmlFor="additional_info">Información adicional</Label>
              <Textarea
                id="additional_info"
                value={locationData.additional_info || ''}
                onChange={(e) => setLocationData(prev => ({ ...prev, additional_info: e.target.value }))}
                placeholder="Piso, departamento, referencias adicionales..."
                rows={2}
                className="resize-none"
              />
            </div>

            {/* Coordenadas (solo lectura) */}
            {locationData.latitude && locationData.longitude && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Latitud</Label>
                  <Input
                    value={locationData.latitude.toFixed(6)}
                    readOnly
                    className="bg-muted"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Longitud</Label>
                  <Input
                    value={locationData.longitude.toFixed(6)}
                    readOnly
                    className="bg-muted"
                  />
                </div>
              </div>
            )}

            {/* Botones de acción */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                <X className="w-4 h-4 mr-2" />
                Cancelar
              </Button>
              <Button
                onClick={handleSaveLocation}
                disabled={isSaving}
                className="gap-2"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Guardar ubicación
                  </>
                )}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
