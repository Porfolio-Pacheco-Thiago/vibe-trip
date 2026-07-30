'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BackButton } from '@/components/shared';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Building2, 
  MapPin, 
  Globe, 
  Phone, 
  Mail, 
  Users,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import { getEstablishmentRoute } from '@/lib/establishment-routes';
import LocationMap, { LocationData } from '@/components/business/location-map';
import { 
  establishmentService, 
  type RestaurantCreate, 
  type ToursAgencyCreate 
} from '@/services/establishmentService';
import { ownerService } from '@/services/ownerService';

type EstablishmentType = 'restaurant' | 'tours_agency';

interface FormData {
  // Básico
  type: EstablishmentType;
  title: string;
  description: string;
  capacity: number; // Requerido para restaurantes
  
  // Contacto
  contact_email: string;
  contact_phone: string;
  website: string;
  instagram: string;
  facebook: string;
  twitter: string;
  
  // Ubicación
  formatted_address: string;
  locality: string;
  postal_code: string;
  country: string;
  additional_info: string;
  place_id: string;
  latitude: number;
  longitude: number;
  
}

export default function CreateEstablishmentPage() {
  const router = useRouter();
  const { token, user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState<'basic' | 'contact' | 'location'>('basic');
  
  const [formData, setFormData] = useState<FormData>({
    type: 'restaurant',
    title: '',
    description: '',
    capacity: 50, // Valor por defecto para restaurantes
    contact_email: user?.email || '', // Pre-llenar con email del dueño/empresa
    contact_phone: '',
    website: '',
    instagram: '',
    facebook: '',
    twitter: '',
    formatted_address: '',
    locality: '',
    postal_code: '',
    country: 'Argentina',
    additional_info: '',
    place_id: '',
    latitude: 0,
    longitude: 0,
  });
  
  // Actualizar email si el usuario cambia
  useEffect(() => {
    if (user?.email && !formData.contact_email) {
      setFormData(prev => ({ ...prev, contact_email: user.email || '' }));
    }
  }, [user?.email, formData.contact_email]);

  // Estado para coordenadas del mapa (sin ubicación inicial hasta que el usuario seleccione)
  const [mapCoordinates, setMapCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 0,
    lng: 0
  });

  // Estado para controlar si el usuario está editando manualmente
  const [isManualEditing, setIsManualEditing] = useState(false);

  const handleChange = (field: keyof FormData, value: string) => {
    // Manejar campos numéricos especialmente
    if (field === 'capacity') {
      const numValue = parseInt(value, 10);
      setFormData(prev => ({ ...prev, [field]: isNaN(numValue) ? 0 : numValue }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
    // Si el usuario está editando campos de ubicación manualmente, marcarlo
    if (['formatted_address', 'locality', 'postal_code', 'country', 'additional_info'].includes(field)) {
      setIsManualEditing(true);
    }
  };

  const handleLocationDataChange = (locationData: LocationData) => {
    // Solo actualizar si no está editando manualmente
    if (!isManualEditing) {
      setFormData(prev => ({
        ...prev,
        formatted_address: locationData.formatted_address,
        locality: locationData.locality || prev.locality,
        postal_code: locationData.postal_code || prev.postal_code,
        country: locationData.country || prev.country,
        additional_info: locationData.additional_info || prev.additional_info,
        place_id: locationData.place_id || prev.place_id,
        latitude: locationData.latitude,
        longitude: locationData.longitude,
      }));
    } else {
      // Si está editando manualmente, solo actualizar las coordenadas
      setFormData(prev => ({
        ...prev,
        latitude: locationData.latitude,
        longitude: locationData.longitude,
      }));
    }
    setMapCoordinates({ lat: locationData.latitude, lng: locationData.longitude });
  };

  // Handler para cuando el usuario hace clic en el mapa
  const handleMapClick = (coords: { lat: number; lng: number }) => {
    setMapCoordinates(coords);
    setIsManualEditing(false); // Permitir que el reverse geocoding actualice los campos
  };

  const validateBasicInfo = () => {
    // Título es obligatorio para ambos tipos
    if (!formData.title.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar el título del establecimiento',
        variant: 'destructive',
      });
      return false;
    }
    if (formData.title.trim().length < 3) {
      toast({
        title: 'Título muy corto',
        description: 'El título del establecimiento debe tener al menos 3 caracteres',
        variant: 'destructive',
      });
      return false;
    }
    
    // Descripción es obligatoria para ambos tipos
    if (!formData.description.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar una descripción del establecimiento',
        variant: 'destructive',
      });
      return false;
    }
    
    // Capacidad es obligatoria solo para restaurantes
    if (formData.type === 'restaurant') {
      if (!formData.capacity || formData.capacity < 1) {
        toast({
          title: 'Campo obligatorio faltante',
          description: 'Debes especificar la capacidad del restaurante (mínimo 1 persona)',
          variant: 'destructive',
        });
        return false;
      }
      if (formData.capacity > 1000) {
        toast({
          title: 'Capacidad muy alta',
          description: 'La capacidad no puede ser superior a 1000 personas',
          variant: 'destructive',
        });
        return false;
      }
    }
    
    return true;
  };

  const validateContactInfo = () => {
    // Email es obligatorio (sugerido: email del dueño/empresa)
    if (!formData.contact_email.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar un email de contacto',
        variant: 'destructive',
      });
      return false;
    }
    
    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.contact_email)) {
      toast({
        title: 'Email inválido',
        description: 'Por favor ingresa un email válido (ejemplo: contacto@ejemplo.com)',
        variant: 'destructive',
      });
      return false;
    }

    // Teléfono es opcional - no validar si está vacío
    // Website es opcional - validar formato solo si se ingresó
    if (formData.website.trim()) {
      try {
        const url = new URL(formData.website);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          toast({
            title: 'URL inválida',
            description: 'El sitio web debe comenzar con http:// o https://. Ejemplo: https://www.tuestablecimiento.com',
            variant: 'destructive',
          });
          return false;
        }
        if (!url.hostname.includes('.')) {
          toast({
            title: 'URL incompleta',
            description: 'La URL debe ser completa. Ejemplo: https://www.tuestablecimiento.com',
            variant: 'destructive',
          });
          return false;
        }
      } catch {
        toast({
          title: 'URL inválida',
          description: 'El sitio web debe ser una URL válida que comience con http:// o https://. Ejemplo: https://www.tuestablecimiento.com',
          variant: 'destructive',
        });
        return false;
      }
    }

    // Validar redes sociales si se ingresaron
    const validateSocialUrl = (url: string, platform: string) => {
      if (!url.trim()) return true; // Vacío es válido
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return false;
        }
        if (!parsed.hostname.includes('.')) {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    };

    if (formData.facebook && !validateSocialUrl(formData.facebook, 'Facebook')) {
      toast({
        title: 'URL de Facebook inválida',
        description: 'Debe ser una URL completa. Ejemplo: https://www.facebook.com/tunegocio',
        variant: 'destructive',
      });
      return false;
    }

    if (formData.instagram && !validateSocialUrl(formData.instagram, 'Instagram')) {
      toast({
        title: 'URL de Instagram inválida',
        description: 'Debe ser una URL completa. Ejemplo: https://www.instagram.com/tunegocio',
        variant: 'destructive',
      });
      return false;
    }

    if (formData.twitter && !validateSocialUrl(formData.twitter, 'Twitter')) {
      toast({
        title: 'URL de Twitter inválida',
        description: 'Debe ser una URL completa. Ejemplo: https://twitter.com/tunegocio',
        variant: 'destructive',
      });
      return false;
    }

    return true;
  };

  const validateLocationInfo = () => {
    // Ubicación es obligatoria - debe tener dirección y coordenadas
    if (!formData.formatted_address.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar la dirección del establecimiento',
        variant: 'destructive',
      });
      return false;
    }

    // Coordenadas son obligatorias (latitud y longitud)
    if (formData.latitude === 0 && formData.longitude === 0) {
      toast({
        title: 'Ubicación no seleccionada',
        description: 'Por favor selecciona una ubicación en el mapa o ingresa una dirección válida',
        variant: 'destructive',
      });
      return false;
    }

    // País es parte de la ubicación y debe estar presente
    if (!formData.country.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar el país',
        variant: 'destructive',
      });
      return false;
    }

    // Locality es obligatorio según la API
    if (!formData.locality.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar la ciudad/localidad',
        variant: 'destructive',
      });
      return false;
    }

    // postal_code, additional_info son requeridos por la API
    if (!formData.postal_code.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar el código postal',
        variant: 'destructive',
      });
      return false;
    }

    if (!formData.additional_info.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'Debes ingresar información adicional de ubicación',
        variant: 'destructive',
      });
      return false;
    }

    // place_id es requerido por la API
    if (!formData.place_id.trim()) {
      toast({
        title: 'Campo obligatorio faltante',
        description: 'El Place ID es requerido. Por favor selecciona una ubicación en el mapa.',
        variant: 'destructive',
      });
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validar todos los pasos
    if (!validateBasicInfo()) {
      setCurrentStep('basic');
      return;
    }
    if (!validateContactInfo()) {
      setCurrentStep('contact');
      return;
    }
    if (!validateLocationInfo()) {
      setCurrentStep('location');
      return;
    }

    if (!token) {
      toast({
        title: 'Error de autenticación',
        description: 'No se encontró el token de sesión. Por favor inicia sesión nuevamente.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Obtener datos del owner actual
      const ownerData = await ownerService.getCurrentOwner(token);
      const ownerId = ownerData.id;

      // Parsear redes sociales
      const socialNetworks = [
        formData.instagram,
        formData.facebook,
        formData.twitter
      ]
        .map(s => s.trim())
        .filter(s => s.length > 0);

      let createdEstablishment: { id: number };

      if (formData.type === 'restaurant') {
        const restaurantData: RestaurantCreate = {
          owner_id: ownerId,
          title: formData.title,
          description: formData.description.trim(), // Required - validated in validateBasicInfo
          capacity: formData.capacity, // Required - validated in validateBasicInfo
          contact_email: formData.contact_email.trim(), // Required - validated in validateContactInfo
          // Ubicación - Required by API
          formatted_address: formData.formatted_address.trim(),
          locality: formData.locality.trim(),
          postal_code: formData.postal_code.trim(),
          country: formData.country.trim(),
          additional_info: formData.additional_info.trim(),
          place_id: formData.place_id.trim(),
          latitude: formData.latitude,
          longitude: formData.longitude,
          // Opcionales
          contact_phone: formData.contact_phone.trim() || undefined,
          website: formData.website.trim() || undefined,
          social_networks: socialNetworks.length > 0 ? socialNetworks : undefined,
        };

        console.log('📤 Datos del restaurante a enviar:', restaurantData);
        createdEstablishment = await establishmentService.createRestaurant(restaurantData, token);
      } else {
        const toursAgencyData: ToursAgencyCreate = {
          owner_id: ownerId,
          title: formData.title,
          description: formData.description.trim(), // Required - validated in validateBasicInfo
          contact_email: formData.contact_email.trim(), // Required - validated in validateContactInfo
          // Ubicación - Required by API
          formatted_address: formData.formatted_address.trim(),
          locality: formData.locality.trim(),
          postal_code: formData.postal_code.trim(),
          country: formData.country.trim(),
          additional_info: formData.additional_info.trim(),
          place_id: formData.place_id.trim(),
          latitude: formData.latitude,
          longitude: formData.longitude,
        };

        console.log('📤 Datos de la agencia de tours a enviar:', toursAgencyData);
        createdEstablishment = await establishmentService.createToursAgency(toursAgencyData, token);
      }

      toast({
        title: '¡Establecimiento creado!',
        description: `${formData.title} se creó exitosamente. Ahora puedes agregar imágenes, videos y más detalles.`,
        variant: 'default',
      });

      // Redirigir a la página de edición para agregar imágenes, videos y menú
      // Usar el tipo de establecimiento para generar la ruta correcta
      const establishmentType = formData.type === 'restaurant' ? 'restaurant' : 'tours_agency';
      router.push(getEstablishmentRoute(createdEstablishment.id, establishmentType, '/profile/edit?new=true'));
    } catch (error) {
      console.error('❌ Error creating establishment:', error);
      
      let errorTitle = 'Error al crear establecimiento';
      let errorDescription = 'No se pudo crear el establecimiento. Por favor intenta nuevamente.';
      
      if (error instanceof Error) {
        // Primero mostramos el mensaje exacto del backend
        errorDescription = error.message;
        
        // Luego intentamos mejorar el título según el tipo de error
        if (error.message.toLowerCase().includes('email')) {
          errorTitle = 'Error en el email';
        } else if (error.message.toLowerCase().includes('title') || error.message.toLowerCase().includes('nombre')) {
          errorTitle = 'Error en el nombre';
        } else if (error.message.toLowerCase().includes('owner') || error.message.toLowerCase().includes('permisos')) {
          errorTitle = 'Error de permisos';
        } else if (error.message.toLowerCase().includes('network') || error.message.toLowerCase().includes('servidor')) {
          errorTitle = 'Error de conexión';
        } else if (error.message.includes('422')) {
          errorTitle = 'Error de validación';
          // El mensaje del backend ya tiene la información detallada
        } else if (error.message.includes('400')) {
          errorTitle = 'Datos inválidos';
        } else if (error.message.includes('401') || error.message.includes('403')) {
          errorTitle = 'Sesión expirada';
          errorDescription = 'Tu sesión ha expirado. Por favor inicia sesión nuevamente.';
        } else if (error.message.includes('500')) {
          errorTitle = 'Error del servidor';
          errorDescription = 'Hubo un problema en el servidor. Intenta nuevamente en unos minutos.';
        }
        
        console.error('🔴 Error title:', errorTitle);
        console.error('🔴 Error description:', errorDescription);
      }
      
      toast({
        title: errorTitle,
        description: errorDescription,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepIndicators = [
    { id: 'basic', label: 'Información Básica', icon: Building2 },
    { id: 'contact', label: 'Contacto', icon: Phone },
    { id: 'location', label: 'Ubicación', icon: MapPin },
  ] as const;

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-gray-50/50 to-white dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <BackButton />
        
        {/* Header */}
        <div className="mt-6 mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent mb-2">
            Crear Nuevo Establecimiento
          </h1>
          <p className="text-muted-foreground dark:text-gray-300">
            Completa la información de tu establecimiento. Los campos marcados con * son obligatorios.
          </p>
        </div>

        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex justify-between items-center">
            {stepIndicators.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id;
              const isCompleted = 
                (step.id === 'basic' && (currentStep === 'contact' || currentStep === 'location')) ||
                (step.id === 'contact' && currentStep === 'location');
              
              return (
                <div key={step.id} className="flex items-center flex-1">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(step.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                      isActive 
                        ? 'bg-primary text-primary-foreground shadow-lg' 
                        : isCompleted
                        ? 'bg-primary/20 text-primary'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                    <span className="hidden sm:inline font-medium">{step.label}</span>
                  </button>
                  {index < stepIndicators.length - 1 && (
                    <div className={`flex-1 h-1 mx-2 ${
                      isCompleted ? 'bg-primary' : 'bg-muted'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <Card className="p-8 shadow-xl border-border/50">
            <Tabs value={currentStep} onValueChange={(v) => setCurrentStep(v as typeof currentStep)}>
              <TabsList className="hidden">
                <TabsTrigger value="basic">Básico</TabsTrigger>
                <TabsTrigger value="contact">Contacto</TabsTrigger>
                <TabsTrigger value="location">Ubicación</TabsTrigger>
              </TabsList>

              {/* TAB 1: Información Básica */}
              <TabsContent value="basic" className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                    <Building2 className="w-6 h-6 text-primary" />
                    Información Básica
                  </h2>
                  
                  {/* Tipo de Establecimiento */}
                  <div className="space-y-2 mb-6">
                    <Label htmlFor="type" className="flex items-center gap-2">
                      Tipo de Establecimiento 
                      <span className="text-red-500">*</span>
                    </Label>
                    <Select 
                      value={formData.type}
                      onValueChange={(value) => handleChange('type', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona el tipo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="restaurant">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4" />
                            <span>Restaurante</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="tours_agency">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4" />
                            <span>Agencia de Tours</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">Obligatorio</p>
                  </div>

                  {/* Nombre */}
                  <div className="space-y-2 mb-6">
                    <Label htmlFor="title" className="flex items-center gap-2">
                      Nombre del Establecimiento 
                      <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => handleChange('title', e.target.value)}
                      placeholder="Ej: Restaurante El Buen Sabor"
                      required
                      className="text-base"
                    />
                    <p className="text-xs text-muted-foreground">Obligatorio • Mínimo 3 caracteres</p>
                  </div>

                  {/* Descripción */}
                  <div className="space-y-2 mb-6">
                    <Label htmlFor="description" className="flex items-center gap-2">
                      Descripción
                      <span className="text-red-500">*</span>
                    </Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => handleChange('description', e.target.value)}
                      placeholder="Describe tu establecimiento, servicios, especialidades..."
                      rows={4}
                      className="resize-none"
                      required
                    />
                    <p className="text-xs text-muted-foreground">Obligatorio • Ayuda a los usuarios a conocer tu establecimiento</p>
                    <p className="text-xs text-muted-foreground">
                      Esta descripción aparecerá en el perfil público de tu establecimiento
                    </p>
                  </div>

                  {/* Capacidad - Solo para Restaurantes */}
                  {formData.type === 'restaurant' && (
                    <div className="space-y-2 mb-6">
                      <Label htmlFor="capacity" className="flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        Capacidad
                        <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="capacity"
                        type="number"
                        min="1"
                        max="1000"
                        value={formData.capacity}
                        onChange={(e) => handleChange('capacity', e.target.value)}
                        placeholder="Ej: 50"
                        required
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">
                        Obligatorio • Número de personas que puede atender el restaurante simultáneamente
                      </p>
                    </div>
                  )}

                </div>

                <div className="flex justify-end">
                  <Button 
                    type="button"
                    onClick={() => {
                      if (validateBasicInfo()) setCurrentStep('contact');
                    }}
                    size="lg"
                  >
                    Siguiente: Contacto
                  </Button>
                </div>
              </TabsContent>

              {/* TAB 2: Información de Contacto */}
              <TabsContent value="contact" className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                    <Phone className="w-6 h-6 text-primary" />
                    Información de Contacto
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Email */}
                    <div className="space-y-2">
                      <Label htmlFor="contact_email" className="flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        Email de Contacto
                        <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="contact_email"
                        type="email"
                        value={formData.contact_email}
                        onChange={(e) => handleChange('contact_email', e.target.value)}
                        placeholder="contacto@establecimiento.com"
                        required
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">Obligatorio • Para que los clientes puedan contactarte</p>
                    </div>

                    {/* Teléfono */}
                    <div className="space-y-2">
                      <Label htmlFor="contact_phone" className="flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        Teléfono
                        <span className="text-xs text-muted-foreground ml-2">(Opcional)</span>
                      </Label>
                      <Input
                        id="contact_phone"
                        type="tel"
                        value={formData.contact_phone}
                        onChange={(e) => handleChange('contact_phone', e.target.value)}
                        placeholder="+54 11 1234-5678"
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">Opcional</p>
                    </div>

                    {/* Website */}
                    <div className="space-y-2">
                      <Label htmlFor="website" className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Sitio Web
                        <span className="text-xs text-muted-foreground ml-2">(Opcional)</span>
                      </Label>
                      <Input
                        id="website"
                        type="url"
                        value={formData.website}
                        onChange={(e) => handleChange('website', e.target.value)}
                        placeholder="https://www.miestablecimiento.com"
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">Debe comenzar con https:// o http://</p>
                    </div>

                    {/* Instagram */}
                    <div className="space-y-2">
                      <Label htmlFor="instagram" className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>
                        </svg>
                        Instagram
                        <span className="text-xs text-muted-foreground ml-2">(Opcional)</span>
                      </Label>
                      <Input
                        id="instagram"
                        value={formData.instagram}
                        onChange={(e) => handleChange('instagram', e.target.value)}
                        placeholder="https://www.instagram.com/tu_negocio"
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">URL completa con https://</p>
                    </div>

                    {/* Facebook */}
                    <div className="space-y-2">
                      <Label htmlFor="facebook" className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                        </svg>
                        Facebook
                        <span className="text-xs text-muted-foreground ml-2">(Opcional)</span>
                      </Label>
                      <Input
                        id="facebook"
                        value={formData.facebook}
                        onChange={(e) => handleChange('facebook', e.target.value)}
                        placeholder="https://www.facebook.com/tu_negocio"
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">URL completa con https://</p>
                    </div>

                    {/* Twitter */}
                    <div className="space-y-2">
                      <Label htmlFor="twitter" className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        Twitter / X
                        <span className="text-xs text-muted-foreground ml-2">(Opcional)</span>
                      </Label>
                      <Input
                        id="twitter"
                        value={formData.twitter}
                        onChange={(e) => handleChange('twitter', e.target.value)}
                        placeholder="https://twitter.com/tu_negocio"
                        className="text-base"
                      />
                      <p className="text-xs text-muted-foreground">URL completa con https://</p>
                    </div>
                  </div>
                  
                  <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <p className="text-sm text-blue-800 dark:text-blue-300">
                      💡 <strong>Importante:</strong> Las URLs deben incluir el protocolo completo (https:// o http://)
                    </p>
                    <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                      Ejemplo correcto: https://www.facebook.com/tunegocio
                    </p>
                  </div>
                </div>

                <div className="flex justify-between">
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={() => setCurrentStep('basic')}
                    size="lg"
                  >
                    Anterior
                  </Button>
                  <Button 
                    type="button"
                    onClick={() => {
                      if (validateContactInfo()) setCurrentStep('location');
                    }}
                    size="lg"
                  >
                    Siguiente: Ubicación
                  </Button>
                </div>
              </TabsContent>

              {/* TAB 3: Ubicación */}
              <TabsContent value="location" className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                    <MapPin className="w-6 h-6 text-primary" />
                    Ubicación
                  </h2>

                  <div className="space-y-6">
                    {/* Dirección */}
                    <div className="space-y-2">
                      <Label htmlFor="formatted_address" className="flex items-center gap-2">
                        Dirección Completa
                        <span className="text-red-500">*</span>
                      </Label>
                      <Textarea
                        id="formatted_address"
                        value={formData.formatted_address}
                        onChange={(e) => handleChange('formatted_address', e.target.value)}
                        placeholder="Av. Corrientes 1234, Ciudad Autónoma de Buenos Aires"
                        rows={2}
                        className="resize-none"
                        required
                      />
                      <p className="text-xs text-muted-foreground">Obligatorio • Dirección completa de tu establecimiento</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Ciudad/Localidad */}
                      <div className="space-y-2">
                        <Label htmlFor="locality" className="flex items-center gap-2">
                          Ciudad/Localidad
                          <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="locality"
                          value={formData.locality}
                          onChange={(e) => handleChange('locality', e.target.value)}
                          placeholder="Buenos Aires"
                          className="text-base"
                          required
                        />
                        <p className="text-xs text-muted-foreground">Obligatorio • Se completa automáticamente desde el mapa</p>
                      </div>

                      {/* Código Postal */}
                      <div className="space-y-2">
                        <Label htmlFor="postal_code" className="flex items-center gap-2">
                          Código Postal
                          <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="postal_code"
                          value={formData.postal_code}
                          onChange={(e) => handleChange('postal_code', e.target.value)}
                          placeholder="C1043"
                          className="text-base"
                          required
                        />
                        <p className="text-xs text-muted-foreground">Obligatorio • Se completa automáticamente desde el mapa</p>
                      </div>

                      {/* País */}
                      <div className="space-y-2">
                        <Label htmlFor="country" className="flex items-center gap-2">
                          País
                          <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="country"
                          value={formData.country}
                          onChange={(e) => handleChange('country', e.target.value)}
                          placeholder="Argentina"
                          className="text-base"
                          required
                        />
                        <p className="text-xs text-muted-foreground">Obligatorio • Se completa automáticamente desde el mapa</p>
                      </div>

                      {/* Place ID (Google) */}
                      <div className="space-y-2">
                        <Label htmlFor="place_id" className="flex items-center gap-2">
                          Place ID (Google)
                          <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          id="place_id"
                          value={formData.place_id}
                          onChange={(e) => handleChange('place_id', e.target.value)}
                          placeholder="ChIJ..."
                          className="text-base"
                          required
                        />
                        <p className="text-xs text-muted-foreground">
                          Obligatorio • Se completa automáticamente desde el mapa
                        </p>
                      </div>
                    </div>



                    {/* Información Adicional */}
                    <div className="space-y-2">
                      <Label htmlFor="additional_info" className="flex items-center gap-2">
                        Información Adicional de Ubicación
                        <span className="text-red-500">*</span>
                      </Label>
                      <Textarea
                        id="additional_info"
                        value={formData.additional_info}
                        onChange={(e) => handleChange('additional_info', e.target.value)}
                        placeholder="Piso, departamento, referencias, etc."
                        rows={2}
                        className="resize-none"
                        required
                      />
                      <p className="text-xs text-muted-foreground">Obligatorio • Puede ser un texto descriptivo si no aplica</p>
                    </div>

                    {/* Mapa Interactivo */}
                    <div className="space-y-2">
                      <Label>
                        Ubicación en el Mapa
                        {formData.latitude !== 0 && formData.longitude !== 0 && (
                          <span className="ml-2 text-xs text-green-600">
                            ✓ Coordenadas capturadas
                          </span>
                        )}
                      </Label>
                      <p className="text-sm text-muted-foreground mb-2">
                        {mapCoordinates.lat === 0 && mapCoordinates.lng === 0 
                          ? '⚠️ Escribe una dirección arriba para buscar en el mapa, o haz clic en el mapa para seleccionar una ubicación'
                          : 'Puedes hacer clic en el mapa para ajustar la ubicación exacta'}
                      </p>
                      <div className="h-[400px] w-full rounded-lg overflow-hidden border border-border">
                        <LocationMap
                          coordinates={mapCoordinates}
                          onCoordinatesChange={handleMapClick}
                          onLocationDataChange={handleLocationDataChange}
                          addressInput={formData.formatted_address}
                          addressInputActive={isManualEditing}
                          onAddressInputActiveChange={setIsManualEditing}
                        />
                      </div>
                      {formData.latitude !== 0 && formData.longitude !== 0 && (
                        <p className="text-xs text-muted-foreground">
                          📍 Lat: {formData.latitude.toFixed(6)}, Lng: {formData.longitude.toFixed(6)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={() => setCurrentStep('contact')}
                    size="lg"
                    disabled={isSubmitting}
                  >
                    Anterior
                  </Button>
                  <Button 
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creando...
                      </>
                    ) : (
                      'Crear Establecimiento'
                    )}
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </form>
      </div>
    </div>
  );
}
