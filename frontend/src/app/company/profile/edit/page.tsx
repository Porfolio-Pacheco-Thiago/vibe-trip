'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ownerService, type OwnerUpdateData, type OwnerLocation } from '@/services/ownerService';
import { establishmentService } from '@/services/establishmentService';
import { useAuth } from '@/contexts/auth-context';
import { BackButton } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { 
  Building2, 
  Upload, 
  Save, 
  Eye,
  Mail,
  Phone,
  Globe,
  MapPin,
  FileText,
  Loader2,
  Share2,
  Plus,
  X
} from 'lucide-react';
import dynamic from 'next/dynamic';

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

export default function EditCompanyProfilePage() {
  const router = useRouter();
  const { user, isLoggedIn, token, loading: authLoading } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [ownerId, setOwnerId] = useState<number | null>(null);
  
  // Datos generales
  const [formData, setFormData] = useState({
    name: '',
    contact_email: '',
    contact_phone: '',
    website: '',
    description: '',
    social_networks: [] as string[],
  });
  
  // Logo
  const [currentLogo, setCurrentLogo] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  
  // Ubicación
  const [locationData, setLocationData] = useState<OwnerLocation>({
    place_id: null,
    formatted_address: null,
    latitude: null,
    longitude: null,
    country: null,
    locality: null,
    postal_code: null,
    additional_info: null,
  });
  
  const [addressInput, setAddressInput] = useState('');
  const [addressInputActive, setAddressInputActive] = useState(false);
  
  // Establecimientos para mostrar en el mapa
  const [establishments, setEstablishments] = useState<any[]>([]);

  // Protección de ruta y carga de datos
  useEffect(() => {
    if (!authLoading) {
      if (!isLoggedIn || user?.role !== 'company') {
        router.push('/auth/login');
        return;
      }
      
      if (token) {
        loadOwnerData();
      }
    }
  }, [authLoading, isLoggedIn, user, token, router]);

  const loadOwnerData = async () => {
    if (!token) return;
    
    try {
      setLoading(true);
      
      // Obtener datos del owner actual
      const ownerData = await ownerService.getCurrentOwner(token);
      setOwnerId(ownerData.id);
      
      // Cargar datos generales
      setFormData({
        name: ownerData.name || '',
        contact_email: ownerData.contact_email || ownerData.email || '',
        contact_phone: ownerData.contact_phone || '',
        website: ownerData.website || '',
        description: ownerData.description || '',
        social_networks: ownerData.social_networks || [],
      });
      
      // Cargar logo actual (construir URL completa)
      const logoUrl = ownerService.getOwnerProfilePictureUrl(ownerData.profile_picture_url);
      setCurrentLogo(logoUrl || ''); // Siempre establecer, incluso si es vacío
      
      // Cargar ubicación
      try {
        const location = await ownerService.getOwnerLocation(ownerData.id, token);
        setLocationData(location);
        setAddressInput(location.formatted_address || '');
      } catch (err) {
        // Si no hay ubicación guardada, no es un error crítico
        console.warn('No location data found');
      }
      
      // Cargar establecimientos del owner para mostrar en el mapa
      const [restaurants, agencies] = await Promise.all([
        establishmentService.getOwnerRestaurants(ownerData.id).catch(() => []),
        establishmentService.getOwnerToursAgencies(ownerData.id).catch(() => [])
      ]);
      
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
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo cargar la información",
        variant: "destructive",
      });
      router.push('/company/profile');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAddSocialNetwork = () => {
    setFormData(prev => ({
      ...prev,
      social_networks: [...prev.social_networks, '']
    }));
  };

  const handleRemoveSocialNetwork = (index: number) => {
    setFormData(prev => ({
      ...prev,
      social_networks: prev.social_networks.filter((_, i) => i !== index)
    }));
  };

  const handleSocialNetworkChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      social_networks: prev.social_networks.map((sn, i) => i === index ? value : sn)
    }));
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
      
      // Validar tipo
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Tipo de archivo inválido",
          description: "Solo se permiten imágenes",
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

  const handleSaveGeneral = async () => {
    if (!ownerId || !token) return;
    
    setSaving(true);
    try {
      const updateData: OwnerUpdateData = {
        name: formData.name,
        contact_email: formData.contact_email,
        contact_phone: formData.contact_phone,
        website: formData.website || undefined,
        description: formData.description || undefined,
        social_networks: formData.social_networks.length > 0 ? formData.social_networks : undefined,
      };
      
      if (logoFile) {
        updateData.profile_picture = logoFile;
      }
      
      await ownerService.updateOwner(ownerId, updateData, token);
      
      toast({
        title: "Información actualizada",
        description: "Los datos generales se guardaron correctamente.",
      });
      
      // Limpiar estados de preview antes de recargar
      setLogoFile(null);
      setLogoPreview(null);
      
      // Recargar datos
      await loadOwnerData();
      
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo actualizar la información.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLocation = async () => {
    if (!ownerId || !token) return;
    
    if (!locationData.latitude || !locationData.longitude) {
      toast({
        title: "Ubicación incompleta",
        description: "Por favor selecciona una ubicación en el mapa",
        variant: "destructive",
      });
      return;
    }
    
    setSaving(true);
    try {
      await ownerService.updateOwnerLocation(ownerId, locationData, token);
      
      toast({
        title: "Ubicación actualizada",
        description: "La ubicación se guardó correctamente.",
      });
      
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo actualizar la ubicación.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleViewPublicProfile = () => {
    if (ownerId) {
      router.push(`/company/${ownerId}`);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <Skeleton className="h-8 w-64 mb-8" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  const logoUrl = logoPreview || currentLogo;

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-gray-50/50 to-white dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <BackButton to="/company/profile" />
          <div className="flex items-center justify-between mt-6">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2">
                Editar Perfil de Empresa
              </h1>
              <p className="text-muted-foreground dark:text-gray-300">
                Gestiona la información de tu empresa y ubicación
              </p>
            </div>
          <Button
            onClick={handleViewPublicProfile}
            variant="outline"
            className="gap-2"
          >
            <Eye className="w-4 h-4" />
            Ver Perfil Público
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="general">Información General</TabsTrigger>
          <TabsTrigger value="location">Ubicación</TabsTrigger>
        </TabsList>

        {/* TAB: Información General */}
        <TabsContent value="general">
          <Card className="p-8">
            <div className="space-y-6">
              {/* Logo Upload */}
              <div className="space-y-3">
                <Label>Logo de la empresa</Label>
                <div className="flex items-start gap-6">
                  <div className="relative w-32 h-32 rounded-xl overflow-hidden bg-muted border-2 border-border flex items-center justify-center flex-shrink-0">
                    {logoUrl ? (
                      <Image
                        src={logoUrl}
                        alt="Company logo"
                        fill
                        className="object-cover"
                        sizes="128px"
                      />
                    ) : (
                      <Building2 className="w-16 h-16 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1">
                    <Label 
                      htmlFor="logo-upload" 
                      className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-colors border border-primary/20"
                    >
                      <Upload className="w-4 h-4" />
                      {logoUrl ? 'Cambiar logo' : 'Subir logo'}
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
                    {logoPreview && (
                      <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                        ✓ Nueva imagen seleccionada (se guardará al hacer clic en Guardar)
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Nombre */}
                <div className="space-y-2">
                  <Label htmlFor="name">
                    <Building2 className="w-4 h-4 inline mr-2" />
                    Nombre de la empresa *
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="Ej: Mi Empresa S.A."
                    required
                  />
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <Label htmlFor="email">
                    <Mail className="w-4 h-4 inline mr-2" />
                    Email de contacto *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.contact_email}
                    onChange={(e) => handleInputChange('contact_email', e.target.value)}
                    placeholder="contacto@empresa.com"
                    required
                  />
                </div>

                {/* Teléfono */}
                <div className="space-y-2">
                  <Label htmlFor="phone">
                    <Phone className="w-4 h-4 inline mr-2" />
                    Teléfono
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.contact_phone}
                    onChange={(e) => handleInputChange('contact_phone', e.target.value)}
                    placeholder="+54 9 11 1234-5678"
                  />
                </div>

                {/* Sitio web */}
                <div className="space-y-2">
                  <Label htmlFor="website">
                    <Globe className="w-4 h-4 inline mr-2" />
                    Sitio web
                  </Label>
                  <Input
                    id="website"
                    type="url"
                    value={formData.website}
                    onChange={(e) => handleInputChange('website', e.target.value)}
                    placeholder="https://www.empresa.com"
                  />
                </div>
              </div>

              {/* Descripción */}
              <div className="space-y-2">
                <Label htmlFor="description">
                  <FileText className="w-4 h-4 inline mr-2" />
                  Descripción
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Describe tu empresa, servicios y valores..."
                  rows={5}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  Esta descripción aparecerá en tu perfil público
                </p>
              </div>

              {/* Redes Sociales */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>
                    <Share2 className="w-4 h-4 inline mr-2" />
                    Redes Sociales
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddSocialNetwork}
                    className="gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar Red Social
                  </Button>
                </div>
                {formData.social_networks.length > 0 ? (
                  <div className="space-y-2">
                    {formData.social_networks.map((socialNetwork, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input
                          value={socialNetwork}
                          onChange={(e) => handleSocialNetworkChange(index, e.target.value)}
                          placeholder="https://www.instagram.com/tuempresa"
                          type="url"
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveSocialNetwork(index)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No hay redes sociales agregadas. Click en &quot;Agregar Red Social&quot; para agregar enlaces.
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Agrega enlaces a tus perfiles en redes sociales (Instagram, Facebook, Twitter, LinkedIn, etc.)
                </p>
              </div>

              {/* Botón guardar */}
              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={handleSaveGeneral}
                  disabled={saving || !formData.name || !formData.contact_email}
                  className="gap-2"
                >
                  {saving ? (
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
            </div>
          </Card>
        </TabsContent>

        {/* TAB: Ubicación */}
        <TabsContent value="location">
          <Card className="p-8">
            <div className="space-y-6">
              {/* Campo de dirección */}
              <div className="space-y-2">
                <Label htmlFor="address">Dirección *</Label>
                <Input
                  id="address"
                  value={addressInput}
                  onChange={(e) => {
                    setAddressInput(e.target.value);
                    setAddressInputActive(true);
                  }}
                  onFocus={() => setAddressInputActive(true)}
                  onBlur={() => setTimeout(() => setAddressInputActive(false), 300)}
                  placeholder="Ej: Av. Corrientes 1234, Ciudad Autónoma de Buenos Aires"
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  💡 Escribí la dirección o seleccioná en el mapa
                </p>
              </div>

              {/* Mapa */}
              <div className="space-y-2">
                <Label>Ubicación en el mapa *</Label>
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
                    onAddressChange={(address) => {
                      // Solo autocompletar si el usuario no está escribiendo
                      if (!addressInputActive) {
                        setAddressInput(address);
                      }
                    }}
                    onLocationDataChange={(data) => {
                      setLocationData({
                        place_id: data.place_id || null,
                        formatted_address: data.formatted_address,
                        latitude: data.latitude,
                        longitude: data.longitude,
                        country: data.country || null,
                        locality: data.locality || null,
                        postal_code: data.postal_code || null,
                        additional_info: locationData.additional_info,
                      });
                      // Solo actualizar el input si el usuario no está escribiendo
                      if (!addressInputActive) {
                        setAddressInput(data.formatted_address);
                      }
                    }}
                    addressInput={addressInput}
                    addressInputActive={addressInputActive}
                    onAddressInputActiveChange={setAddressInputActive}
                  />
                </div>
                <div className="mt-2 space-y-1">
                  <p className="text-xs text-muted-foreground">
                    📍 Hacé clic en el mapa para marcar la ubicación exacta de tu empresa
                  </p>
                  {locationData.latitude && locationData.longitude && locationData.latitude !== 0 && locationData.longitude !== 0 && (
                    <p className="text-xs text-green-600 font-medium">
                      ✓ Coordenadas: {locationData.latitude.toFixed(6)}, {locationData.longitude.toFixed(6)}
                    </p>
                  )}
                </div>
              </div>

              {/* Detalles de ubicación */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="country">País</Label>
                  <Input
                    id="country"
                    value={locationData.country || ''}
                    readOnly
                    placeholder="Se completa automáticamente"
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    Se detecta del mapa
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="locality">Ciudad</Label>
                  <Input
                    id="locality"
                    value={locationData.locality || ''}
                    readOnly
                    placeholder="Se completa automáticamente"
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    Se detecta del mapa
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="postal_code">Código Postal</Label>
                  <Input
                    id="postal_code"
                    value={locationData.postal_code || ''}
                    readOnly
                    placeholder="Se completa automáticamente"
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    Se detecta del mapa
                  </p>
                </div>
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
                <p className="text-xs text-muted-foreground">
                  Ej: Piso 5, Departamento B, Timbre 3
                </p>
              </div>

              {/* Botón guardar */}
              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={handleSaveLocation}
                  disabled={saving || !locationData.latitude || !locationData.longitude}
                  className="gap-2"
                >
                  {saving ? (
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
            </div>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
}
