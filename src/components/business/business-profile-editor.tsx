"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { useAuthToken } from "@/hooks/use-auth-token"
import { useAlert } from "@/hooks/use-alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Alert, AlertIcon, AlertTitle } from "@/components/ui/alert-1"
import { Badge } from "@/components/ui/badge"
import { CircleAlert, CircleCheck } from "lucide-react"
import {
  Upload,
  MapPin,
  Phone,
  Mail,
  Globe,
  Facebook,
  Instagram,
  Twitter,
  Save,
  XCircle,
  Building2,
  Eye,
  Star,
  Users,
  FileText,
} from "lucide-react"
import MediaGallery from "./media-gallery"
import LocationMap from "./location-map"
import ProfilePreview from "./profile-preview"
import { useAuth } from '@/contexts/auth-context';
import { establishmentService, type RestaurantOut, type ToursAgencyOut } from "@/services/establishmentService";
import { establishmentMediaService } from "@/services/establishmentMediaService";

// --- Validador de URLs tipo Google (debe empezar con http:// o https://) ---
function isValidUrl(url: string): boolean {
  if (!url) return true; // Campo vacío es válido (no obligatorio)
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

type EstablishmentType = 'restaurant' | 'tours_agency';

interface BusinessProfile {
  id: number;
  name: string;
  type: string; // Nombre amigable para mostrar
  establishmentType: EstablishmentType; // Tipo técnico
  description: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  place_id?: string;
  locality?: string;
  postal_code?: string;
  country?: string;
  additional_info?: string;
  latitude: number;
  longitude: number;
  coordinates: { lat: number; lng: number };
  // Datos adicionales de geolocalización
  locationData?: {
    place_id?: string;
    formatted_address?: string;
    country?: string;
    locality?: string;
    postal_code?: string;
    additional_info?: string;
  };
  socialMedia: {
    facebook: string;
    instagram: string;
    twitter: string;
  };
  media: {
    photos: File[];
    videos: File[];
  };
  // Campos específicos de restaurante
  capacity?: number;
  menuPdf?: File | null;
  menuPdfUrl?: string;
  horarios: Array<{
    dias: string[];
    inicio: string;
    fin: string;
  }>;
}

export default function BusinessProfileEditor() {
  const router = useRouter();
  const params = useParams();
  const establishmentId = Number(params.id);
  const { token, user } = useAuth();
  const { showAlert } = useAlert();
  const [showPreview, setShowPreview] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [addressInputActive, setAddressInputActive] = useState(false)
  const [isClient, setIsClient] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isNewEstablishment, setIsNewEstablishment] = useState(false);
  const [profile, setProfile] = useState<BusinessProfile>({
    id: 0,
    name: "",
    type: "Restaurante",
    establishmentType: "restaurant",
    description: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    place_id: "",
    locality: "",
    postal_code: "",
    country: "",
    additional_info: "",
    latitude: 0,
    longitude: 0,
    coordinates: { lat: 0, lng: 0 },
    socialMedia: {
      facebook: "",
      instagram: "",
      twitter: "",
    },
    media: {
      photos: [],
      videos: [],
    },
    capacity: undefined,
    menuPdf: null,
    menuPdfUrl: undefined,
    horarios: [],
  })

  // --- Estados de error para los campos de URL ---
  const [urlErrors, setUrlErrors] = useState({
    website: "",
    facebook: "",
    instagram: "",
    twitter: "",
  });

  const [linkErrors, setLinkErrors] = useState({
    website: "",
    facebook: "",
    instagram: "",
    twitter: "",
  });

  // Validación de URL: debe empezar con http:// o https:// y ser válida
  function isValidUrl(url: string) {
    if (!url) return true; // Campo vacío es válido (no obligatorio)
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  // Validar links cada vez que cambian
  useEffect(() => {
    setLinkErrors({
      website: profile.website && !isValidUrl(profile.website) ? "Debe ser un link válido que comience con http:// o https://" : "",
      facebook: profile.socialMedia.facebook && !isValidUrl(profile.socialMedia.facebook) ? "Debe ser un link válido que comience con http:// o https://" : "",
      instagram: profile.socialMedia.instagram && !isValidUrl(profile.socialMedia.instagram) ? "Debe ser un link válido que comience con http:// o https://" : "",
      twitter: profile.socialMedia.twitter && !isValidUrl(profile.socialMedia.twitter) ? "Debe ser un link válido que comience con http:// o https://" : "",
    });
  }, [profile.website, profile.socialMedia.facebook, profile.socialMedia.instagram, profile.socialMedia.twitter]);

  useEffect(() => {
    setIsClient(true);
    // Detectar si viene de crear un nuevo establecimiento
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('new') === 'true') {
        setIsNewEstablishment(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!isClient || !token || !establishmentId) return;
    
    const fetchProfile = async () => {
      try {
        setLoading(true);
        
        // Intentar cargar desde restaurants primero, luego tours agencies
        let foundEstablishment: RestaurantOut | ToursAgencyOut | null = null;
        let establishmentType: 'restaurant' | 'tours_agency' = 'restaurant';
        
        try {
          const restaurants = await establishmentService.listRestaurants(token);
          foundEstablishment = restaurants.find(r => r.id === establishmentId) || null;
          if (foundEstablishment) establishmentType = 'restaurant';
        } catch (e) {
          console.log('No se encontró como restaurant, intentando tours agency');
        }
        
        if (!foundEstablishment) {
          try {
            const toursAgencies = await establishmentService.listToursAgencies(token);
            foundEstablishment = toursAgencies.find(t => t.id === establishmentId) || null;
            if (foundEstablishment) establishmentType = 'tours_agency';
          } catch (e) {
            console.error('Error al cargar tours agency:', e);
          }
        }
        
        if (!foundEstablishment) {
          showAlert({
            variant: 'destructive',
            title: 'Error',
            description: 'Establecimiento no encontrado',
          });
          router.push('/company');
          return;
        }
        
        const data = foundEstablishment;
        
        // Mapear social_networks array a objeto { facebook, instagram, twitter }
        let socialMedia = { facebook: "", instagram: "", twitter: "" };
        if (Array.isArray(data.social_networks)) {
          data.social_networks.forEach((url: string) => {
            if (typeof url === "string") {
              if (url.includes("facebook.com")) socialMedia.facebook = url;
              else if (url.includes("instagram.com")) socialMedia.instagram = url;
              else if (url.includes("twitter.com")) socialMedia.twitter = url;
            }
          });
        }
        
        const newProfile: BusinessProfile = {
          id: data.id,
          name: data.title,
          email: data.contact_email || "",
          phone: data.contact_phone || "",
          description: data.description || "",
          website: data.website || "",
          address: data.formatted_address || "",
          place_id: data.place_id || "",
          locality: data.locality || "",
          postal_code: data.postal_code || "",
          country: data.country || "",
          additional_info: data.additional_info || "",
          latitude: data.latitude || 0,
          longitude: data.longitude || 0,
          coordinates: { lat: data.latitude || 0, lng: data.longitude || 0 },
          type: establishmentType === 'restaurant' ? 'Restaurante' : 'Agencia de Tours',
          establishmentType,
          socialMedia,
          capacity: establishmentType === 'restaurant' ? (data as RestaurantOut).capacity : undefined,
          menuPdf: null,
          menuPdfUrl: establishmentType === 'restaurant' ? (data as RestaurantOut).menu_pdf_url : undefined,
          media: {
            photos: [],
            videos: [],
          },
          horarios: [],
        };
        
        setProfile(newProfile);
        // --- Precargar horarios ---
        try {
          const horariosData: Record<string, any> = await establishmentService.getOpeningHours(establishmentId);
          const diasSemana = [
            "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
          ];
          const diasMap = [
            "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
          ];
          const bloques: { [key: string]: { dias: string[], inicio: string, fin: string } } = {};
          diasMap.forEach((dia, idx) => {
            const open = horariosData[`${dia}_open_hour`];
            const close = horariosData[`${dia}_close_hour`];
            if (open && close) {
              const inicio = open.length >= 5 ? open.slice(0,5) : "";
              const fin = close.length >= 5 ? close.slice(0,5) : "";
              const key = `${inicio}-${fin}`;
              if (!bloques[key]) {
                bloques[key] = { dias: [diasSemana[idx]], inicio, fin };
              } else {
                bloques[key].dias.push(diasSemana[idx]);
              }
            }
          });
          setProfile((prev) => ({
            ...prev,
            horarios: Object.values(bloques),
          }));
        } catch (e) {
          console.error("[fetchProfile] Error al obtener horarios:", e);
        }
        
        // --- Precargar imágenes ---
        try {
          const imagesList = await establishmentMediaService.getImages(establishmentId);
          const photoFiles: File[] = [];
          for (const img of imagesList) {
            try {
              const url = establishmentMediaService.getImageFileUrl(establishmentId, img.id);
              const fileRes = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (fileRes.ok) {
                const blob = await fileRes.blob();
                const file = new File([blob], img.original_filename || `foto-${img.id}.jpg`, { type: img.mime_type || blob.type });
                photoFiles.push(file);
              }
            } catch (e) {
              console.error('[precarga-fotos] Error al descargar una imagen:', e);
            }
          }
          setProfile((prev) => ({
            ...prev,
            media: { ...prev.media, photos: photoFiles },
          }));
        } catch (e) {
          console.error('[precarga-fotos] Error al precargar imágenes:', e);
        }
        
        // --- Precargar videos ---
        try {
          const videosList = await establishmentMediaService.getVideos(establishmentId);
          const videoFiles: File[] = [];
          for (const vid of videosList) {
            try {
              const url = establishmentMediaService.getVideoFileUrl(establishmentId, vid.id);
              const fileRes = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (fileRes.ok) {
                const blob = await fileRes.blob();
                const file = new File([blob], vid.original_filename || `video-${vid.id}.mp4`, { type: vid.mime_type || blob.type });
                videoFiles.push(file);
              }
            } catch (e) {
              console.error('[precarga-videos] Error al descargar un video:', e);
            }
          }
          setProfile((prev) => ({
            ...prev,
            media: { ...prev.media, videos: videoFiles },
          }));
        } catch (e) {
          console.error('[precarga-videos] Error al precargar videos:', e);
        }
        
      } catch (e) {
        console.error("[fetchProfile] Error general en precarga:", e);
        showAlert({
          variant: 'destructive',
          title: 'Error',
          description: 'Error al cargar el establecimiento',
        });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [isClient, token, establishmentId]);

  // --- Validación de URLs en cada cambio ---
  useEffect(() => {
    setUrlErrors({
      website: profile.website && !isValidUrl(profile.website) ? "Debe ser un enlace válido que comience con http:// o https://" : "",
      facebook: profile.socialMedia.facebook && !isValidUrl(profile.socialMedia.facebook) ? "Debe ser un enlace válido que comience con http:// o https://" : "",
      instagram: profile.socialMedia.instagram && !isValidUrl(profile.socialMedia.instagram) ? "Debe ser un enlace válido que comience con http:// o https://" : "",
      twitter: profile.socialMedia.twitter && !isValidUrl(profile.socialMedia.twitter) ? "Debe ser un enlace válido que comience con http:// o https://" : "",
    });
  }, [profile.website, profile.socialMedia.facebook, profile.socialMedia.instagram, profile.socialMedia.twitter]);

  // Validación para habilitar el botón de guardar cambios
  const isProfileValid =
    profile.name.trim().length > 0 &&
    profile.type.trim().length > 0 &&
    profile.description.trim().length > 0 &&
    (profile.phone.trim().length > 0 || profile.email.trim().length > 0) &&
    profile.address.trim().length > 0 &&
    (profile.coordinates.lat !== 0 || profile.coordinates.lng !== 0) &&
    (profile.media.photos.length > 0 || profile.media.videos.length > 0) &&
    // --- URLs válidas ---
    !urlErrors.website && !urlErrors.facebook && !urlErrors.instagram && !urlErrors.twitter &&
    Object.values(linkErrors).every((err) => !err);

  const handleInputChange = (field: string, value: any) => {
    setProfile((prev) => ({ ...prev, [field]: value }))
    setHasChanges(true)
  }

  const handleSocialMediaChange = (platform: string, value: string) => {
    setProfile((prev) => ({
      ...prev,
      socialMedia: { ...prev.socialMedia, [platform]: value },
    }))
    setHasChanges(true)
  }

  // Funciones para manejar los horarios dinámicos
  const diasSemana = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ]

  const handleHorarioChange = (idx: number, field: "inicio" | "fin", value: string) => {
    setProfile((prev) => {
      const horarios = [...prev.horarios]
      horarios[idx][field] = value
      return { ...prev, horarios }
    })
    setHasChanges(true)
  }

  const handleDiasChange = (idx: number, dia: string) => {
    setProfile((prev) => {
      const horarios = prev.horarios.map((h, i) =>
        i === idx
          ? { ...h, dias: h.dias.includes(dia)
              ? h.dias.filter((d) => d !== dia)
              : [...h.dias, dia] }
          : h
      );
      return { ...prev, horarios };
    });
    setHasChanges(true);
  }

  const addHorario = () => {
    setProfile((prev) => ({
      ...prev,
      horarios: [...prev.horarios, { dias: [], inicio: "", fin: "" }],
    }))
    setHasChanges(true)
  }

  const removeHorario = (idx: number) => {
    setProfile((prev) => {
      const horarios = prev.horarios.filter((_, i) => i !== idx)
      return { ...prev, horarios }
    })
    setHasChanges(true)
  }

  const handleSave = async () => {
    // --- Validar URLs antes de guardar ---
    if (urlErrors.website || urlErrors.facebook || urlErrors.instagram || urlErrors.twitter) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Enlaces inválidos',
        description: 'Corrige los enlaces inválidos antes de guardar.',
      });
      return;
    }
    
    if (!isClient) {
      setErrorMessage("La aplicación aún se está inicializando. Intenta de nuevo en un momento.");
      return;
    }
    
    // Bloquear guardado si hay links inválidos
    if (Object.values(linkErrors).some((err) => err)) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Links inválidos',
        description: 'Corrige los links inválidos antes de guardar.',
      });
      return;
    }

    // Validar campos obligatorios
    if (!profile.name.trim()) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Nombre obligatorio',
        description: 'Debes ingresar el nombre del establecimiento.',
      });
      return;
    }

    if (!profile.type) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Tipo obligatorio',
        description: 'Debes seleccionar el tipo de establecimiento.',
      });
      return;
    }

    if (!profile.description.trim()) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Descripción obligatoria',
        description: 'Debes ingresar una descripción del establecimiento.',
      });
      return;
    }

    if (!profile.phone.trim() && !profile.email.trim()) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Contacto obligatorio',
        description: 'Debes ingresar al menos un teléfono o email de contacto.',
      });
      return;
    }

    if (!profile.address.trim()) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Dirección obligatoria',
        description: 'Debes ingresar la dirección del establecimiento.',
      });
      return;
    }

    if (profile.coordinates.lat === 0 && profile.coordinates.lng === 0) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Ubicación obligatoria',
        description: 'Debes marcar la ubicación en el mapa.',
      });
      return;
    }

    if (profile.media.photos.length === 0 && profile.media.videos.length === 0) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'Multimedia obligatoria',
        description: 'Debes subir al menos una foto o video del establecimiento.',
      });
      return;
    }
    
    setHasChanges(false);
    setSuccessMessage(null);
    setErrorMessage(null);
    setIsSaving(true);

    if (!token) {
      setErrorMessage("No hay sesión activa. Por favor, inicia sesión nuevamente.");
      setIsSaving(false);
      return;
    }
    
    // Usar el establishment ID del profile
    if (!profile.id || isNaN(profile.id)) {
      setErrorMessage("No se pudo obtener el ID del establecimiento");
      setIsSaving(false);
      return;
    }
    
    // Construir payload según el tipo de establecimiento
    const payload: Record<string, any> = {};
    if (profile.phone) payload.contact_phone = profile.phone;
    if (profile.email) payload.contact_email = profile.email;
    if (profile.name) payload.title = profile.name;
    if (profile.website) payload.website = profile.website;
    if (profile.description) payload.description = profile.description;
    
    // Social networks solo si hay alguna
    const social_networks: string[] = [];
    if (profile.socialMedia.facebook) social_networks.push(profile.socialMedia.facebook);
    if (profile.socialMedia.instagram) social_networks.push(profile.socialMedia.instagram);
    if (profile.socialMedia.twitter) social_networks.push(profile.socialMedia.twitter);
    if (social_networks.length > 0) payload.social_networks = social_networks;
    
    // Campos específicos de restaurante
    if (profile.establishmentType === 'restaurant') {
      if (profile.capacity) payload.capacity = profile.capacity;
      // Menu PDF se sube por separado
    }
    
    try {
      await establishmentService.updateEstablishment(profile.id, payload, token);
    } catch (e) {
      console.error("[handleSave] Error en updateEstablishment:", e);
      setErrorMessage("Error al guardar el perfil");
      setIsSaving(false);
      return;
    }
    // Guardar ubicación con TODOS los campos disponibles de geolocalización
    const locationPayload: Record<string, any> = {};
    
    // Datos básicos (siempre presentes)
    if (profile.coordinates && typeof profile.coordinates.lat === 'number') {
      locationPayload.latitude = profile.coordinates.lat;
    }
    if (profile.coordinates && typeof profile.coordinates.lng === 'number') {
      locationPayload.longitude = profile.coordinates.lng;
    }
    
    // Usar datos capturados del mapa (prioritario) o fallback al address manual
    if (profile.locationData?.formatted_address) {
      locationPayload.formatted_address = profile.locationData.formatted_address;
    } else if (profile.address) {
      locationPayload.formatted_address = profile.address;
    }
    
    // Datos adicionales de Nominatim (capturados automáticamente)
    if (profile.locationData?.place_id) {
      locationPayload.place_id = profile.locationData.place_id;
    }
    if (profile.locationData?.country) {
      locationPayload.country = profile.locationData.country;
    }
    if (profile.locationData?.locality) {
      locationPayload.locality = profile.locationData.locality;
    }
    if (profile.locationData?.postal_code) {
      locationPayload.postal_code = profile.locationData.postal_code;
    }
    if (profile.locationData?.additional_info) {
      locationPayload.additional_info = profile.locationData.additional_info;
    }
    
    console.log('📍 Enviando datos de ubicación al backend:', locationPayload);
    
    try {
      await establishmentService.updateEstablishmentLocation(profile.id, locationPayload, token);
    } catch (e) {
      console.error("[handleSave] Error al actualizar ubicación:", e);
      setErrorMessage("Error al guardar la ubicación del establecimiento");
      setIsSaving(false);
      return;
    }
    // Guardar imágenes: borrar todas y subir las nuevas
    try {
      await establishmentMediaService.deleteAllImages(profile.id, token);
      if (profile.media.photos.length > 0) {
        await establishmentMediaService.uploadImages(profile.id, profile.media.photos, token);
      }
    } catch (e) {
      console.error("[handleSave] Error al actualizar imágenes:", e);
      setErrorMessage("Error al guardar las imágenes del establecimiento");
      setIsSaving(false);
      return;
    }
    // Guardar videos: borrar todos y subir los nuevos
    try {
      await establishmentMediaService.deleteAllVideos(profile.id, token);
      if (profile.media.videos.length > 0) {
        await establishmentMediaService.uploadVideos(profile.id, profile.media.videos, token);
      }
    } catch (e) {
      console.error("[handleSave] Error al actualizar videos:", e);
      setErrorMessage("Error al guardar los videos del establecimiento");
      setIsSaving(false);
      return;
    }
    // Guardar horarios de apertura
    try {
      const diasMap = [
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
      ];
      const nombreDias = [
        "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
      ];
      const horariosPayload: Record<string, string | null> = {};
      diasMap.forEach((dia) => {
        horariosPayload[`${dia}_open_hour`] = null;
        horariosPayload[`${dia}_close_hour`] = null;
      });
      // Función para formatear a HH:mm:ss.SSSZ o null
      function toBackendTime(val: string): string | null {
        if (!val) return null;
        if (/^\d{2}:\d{2}$/.test(val)) return `${val}:00.000Z`;
        if (/^\d{2}:\d{2}:\d{2}$/.test(val)) return `${val}.000Z`;
        if (/^\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(val)) return val;
        return val; // fallback
      }
      profile.horarios.forEach((bloque) => {
        bloque.dias.forEach((diaNombre) => {
          const idx = nombreDias.indexOf(diaNombre);
          if (idx !== -1) {
            const diaKey = diasMap[idx];
            const inicio = toBackendTime(bloque.inicio);
            const fin = toBackendTime(bloque.fin);
            horariosPayload[`${diaKey}_open_hour`] = inicio;
            horariosPayload[`${diaKey}_close_hour`] = fin;
          }
        });
      });
      const fullPayload = { establishment_id: profile.id, ...horariosPayload };
      try {
        await establishmentService.updateOpeningHours(profile.id, horariosPayload);
      } catch (err: any) {
        // Si es 404 o el mensaje indica que no existen horarios, intentar crear
        const msg = err?.response?.data?.detail || err?.response?.data?.message || err?.message || "";
        const notFound = (err && (err.status === 404 || err.response?.status === 404)) ||
          (typeof msg === "string" && (
            msg.toLowerCase().includes("no se encontraron horarios") ||
            msg.toLowerCase().includes("horarios no encontrados")
          ));
        if (notFound) {
          try {
            await establishmentService.createOpeningHours(fullPayload);
          } catch (e2: any) {
            let msg2 = e2?.response?.data?.detail || e2?.response?.data?.message || e2?.message;
            if (!msg2 && e2?.response?.data) msg2 = JSON.stringify(e2.response.data);
            setErrorMessage("Error al crear los horarios de apertura: " + (msg2 || "Error desconocido"));
            setIsSaving(false);
            return;
          }
        } else {
          setErrorMessage("Error al guardar los horarios de apertura: " + (msg || ""));
          setIsSaving(false);
          return;
        }
      }
    } catch (e: any) {
      setErrorMessage("Error al guardar los horarios de apertura: " + (e?.response?.data?.detail || e?.message || ""));
      setIsSaving(false);
      return;
    }
    
    // Mostrar mensaje de éxito
    setSuccessMessage("¡Perfil guardado exitosamente!");
    setIsSaving(false);
    
    // Scroll to top para ver el mensaje
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const handleDiscard = () => {
    if (hasChanges) {
      // Recargar los datos originales del servidor
      if (isClient && token && establishmentId) {
        window.location.reload();
      }
      setHasChanges(false);
      setErrorMessage("Cambios descartados");
    }
  }

  // Mostrar loading mientras se cargan los datos
  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
            <p className="mt-4 text-muted-foreground">Cargando datos del establecimiento...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      {/* Alertas de éxito y error */}
      {successMessage && (
        <div className="mb-6">
          <Alert variant="success" appearance="light" close={true} onClose={() => setSuccessMessage(null)}>
            <AlertIcon>
              <CircleCheck />
            </AlertIcon>
            <AlertTitle>{successMessage}</AlertTitle>
          </Alert>
        </div>
      )}

      {errorMessage && (
        <div className="mb-6">
          <Alert variant="destructive" appearance="light" close={true} onClose={() => setErrorMessage(null)}>
            <AlertIcon>
              <CircleAlert />
            </AlertIcon>
            <AlertTitle>{errorMessage}</AlertTitle>
          </Alert>
        </div>
      )}

      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground lg:text-4xl">Editar perfil del establecimiento</h1>
          <p className="mt-2 text-muted-foreground">Gestioná tu perfil público y actualizá la información de tu establecimiento</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setShowPreview(!showPreview)} className="gap-2">
            <Eye className="h-4 w-4 text-foreground" />
            {showPreview ? "Ocultar vista previa" : "Mostrar vista previa"}
          </Button>
        </div>
      </div>

      {/* New Establishment Info Banner */}
      {isNewEstablishment && (
        <Alert className="mb-6 border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950">
          <AlertIcon>
            <CircleCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </AlertIcon>
          <AlertTitle className="text-blue-900 dark:text-blue-100">
            ¡Establecimiento creado exitosamente!
          </AlertTitle>
          <div className="mt-2 text-sm text-blue-800 dark:text-blue-200">
            <p className="mb-2">
              Ahora puedes completar tu perfil agregando:
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Imágenes de tu establecimiento (recomendado)</li>
              <li>Videos promocionales (opcional)</li>
              {profile.type === 'Gastronómico' && <li>Menú en PDF o JPG (opcional)</li>}
              <li>Horarios de atención</li>
            </ul>
          </div>
        </Alert>
      )}

      {/* Preview Banner */}
      {showPreview && (
        <div className="mb-8">
          <ProfilePreview profile={profile} />
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-8 lg:col-span-2">
          {/* Basic Information */}
          <Card className="border-border bg-card p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-100 dark:bg-cyan-900 border border-border shadow">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Información básica</h2>
                <p className="text-sm text-muted-foreground">Actualizá los datos de tu establecimiento</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="business-name">Nombre del establecimiento *</Label>
                <Input
                  id="business-name"
                  value={profile.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  placeholder="Ej: Café Central"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="business-type">Tipo de establecimiento *</Label>
                <Select value={profile.type} onValueChange={(value) => handleInputChange("type", value)}>
                  <SelectTrigger id="business-type" className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Restaurante">Restaurante</SelectItem>
                    <SelectItem value="Hospedaje">Hospedaje</SelectItem>
                    <SelectItem value="Actividad">Actividad</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="description">Descripción *</Label>
                <Textarea
                  id="description"
                  value={profile.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  placeholder="Contale a los clientes sobre tu establecimiento..."
                  rows={4}
                  className="mt-1.5"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">{profile.description.length}/500 caracteres</p>
              </div>
              
              {/* Campos específicos de restaurante */}
              {profile.establishmentType === 'restaurant' && (
                <>
                  <div>
                    <Label htmlFor="capacity">Capacidad (número de personas)</Label>
                    <Input
                      id="capacity"
                      type="number"
                      min="1"
                      value={profile.capacity || ''}
                      onChange={(e) => handleInputChange("capacity", e.target.value ? Number(e.target.value) : undefined)}
                      placeholder="Ej: 50"
                      className="mt-1.5"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">Capacidad máxima del restaurante</p>
                  </div>
                  
                  <div>
                    <Label htmlFor="menuPdf">Menú (PDF)</Label>
                    <div className="mt-1.5">
                      {profile.menuPdfUrl && (
                        <div className="mb-2 p-2 bg-muted rounded flex items-center justify-between">
                          <span className="text-sm">Menú actual</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(profile.menuPdfUrl, '_blank')}
                          >
                            Ver menú
                          </Button>
                        </div>
                      )}
                      <Input
                        id="menuPdf"
                        type="file"
                        accept=".pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleInputChange("menuPdf", file);
                            setHasChanges(true);
                          }
                        }}
                        className="mt-1.5"
                      />
                      <p className="mt-1 text-xs text-muted-foreground">Subí el menú del restaurante en formato PDF</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Contact Details */}
          <Card className="border-border bg-card p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900 border border-border shadow">
                <Phone className="h-5 w-5 text-yellow-700 dark:text-yellow-300" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Datos de contacto</h2>
                <p className="text-sm text-muted-foreground">Cómo pueden contactarte los clientes (al menos uno obligatorio)</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="phone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  Teléfono *
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  placeholder="Ej: +54 11 1234-5678"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  Correo electrónico *
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={profile.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="info@turestaurante.com"
                  className="mt-1.5"
                />
                <p className="mt-1 text-xs text-muted-foreground">* Debes ingresar teléfono o email (o ambos)</p>
              </div>

              <div>
                <Label htmlFor="website" className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  Sitio web
                </Label>
                <Input
                  id="website"
                  type="url"
                  value={profile.website}
                  onChange={(e) => handleInputChange("website", e.target.value)}
                  placeholder="www.turestaurante.com"
                  className="mt-1.5"
                />
                {urlErrors.website && <p className="text-xs text-red-600 mt-1">{urlErrors.website}</p>}
                {linkErrors.website && (
                  <p className="text-xs text-destructive mt-1">{linkErrors.website}</p>
                )}
              </div>

              <div>
                <Label className="flex items-center gap-2 mb-1">
                  <span className="h-4 w-4 text-muted-foreground">🕒</span>
                  Horarios de atención
                </Label>
                <div className="flex flex-col gap-4">
                  {profile.horarios.map((horario: { dias: string[], inicio: string, fin: string }, idx: number) => (
                    <div key={idx} className="flex flex-col gap-2 border rounded p-3 bg-muted/30">
                      <div className="flex flex-wrap gap-2 mb-2">
                        {diasSemana.map((dia) => {
                          const seleccionado = horario.dias.includes(dia);
                          return (
                            <button
                              type="button"
                              key={dia}
                              className={[
                                "px-2 py-1 rounded text-xs border transition-colors duration-100 focus:outline-none",
                                seleccionado
                                  ? "bg-cyan-500 text-white border-cyan-500"
                                  : "bg-background border-border text-muted-foreground hover:bg-cyan-100 hover:text-cyan-900"
                              ].join(" ")}
                              onClick={function(e) {
                                e.preventDefault();
                                handleDiasChange(idx, dia);
                              }}
                              aria-pressed={seleccionado}
                              tabIndex={0}
                            >
                              {dia.slice(0, 3)}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-2 items-center">
                        <Label htmlFor={`inicio-${idx}`}>Desde</Label>
                        <Input
                          id={`inicio-${idx}`}
                          type="time"
                          value={horario.inicio}
                          onChange={(e) => handleHorarioChange(idx, "inicio", e.target.value)}
                          className="w-28"
                        />
                        <Label htmlFor={`fin-${idx}`}>Hasta</Label>
                        <Input
                          id={`fin-${idx}`}
                          type="time"
                          value={horario.fin}
                          onChange={(e) => handleHorarioChange(idx, "fin", e.target.value)}
                          className="w-28"
                        />
                        <button
                          type="button"
                          className="ml-2 text-destructive text-xs underline"
                          onClick={() => removeHorario(idx)}
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="mt-2 px-3 py-1 rounded bg-primary text-primary-foreground text-xs w-fit"
                    onClick={addHorario}
                  >
                    + Agregar horario
                  </button>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <Label className="mb-3 block">Redes sociales</Label>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Facebook className="h-5 w-5 text-blue-600" />
                    <Input
                      value={profile.socialMedia.facebook}
                      onChange={(e) => handleSocialMediaChange("facebook", e.target.value)}
                      placeholder="facebook.com/tunegocio"
                    />
                  </div>
                  {urlErrors.facebook && <p className="text-xs text-red-600 ml-8 mt-1">{urlErrors.facebook}</p>}
                  {linkErrors.facebook && (
                    <p className="text-xs text-destructive ml-8 mt-1">{linkErrors.facebook}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <Instagram className="h-5 w-5 text-pink-500" />
                    <Input
                      value={profile.socialMedia.instagram}
                      onChange={(e) => handleSocialMediaChange("instagram", e.target.value)}
                      placeholder="@tunegocio"
                    />
                  </div>
                  {urlErrors.instagram && <p className="text-xs text-red-600 ml-8 mt-1">{urlErrors.instagram}</p>}
                  {linkErrors.instagram && (
                    <p className="text-xs text-destructive ml-8 mt-1">{linkErrors.instagram}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <Twitter className="h-5 w-5 text-sky-400" />
                    <Input
                      value={profile.socialMedia.twitter}
                      onChange={(e) => handleSocialMediaChange("twitter", e.target.value)}
                      placeholder="@tunegocio"
                    />
                  </div>
                  {urlErrors.twitter && <p className="text-xs text-red-600 ml-8 mt-1">{urlErrors.twitter}</p>}
                  {linkErrors.twitter && (
                    <p className="text-xs text-destructive ml-8 mt-1">{linkErrors.twitter}</p>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Location */}
          <Card className="border-border bg-card p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-lime-100 dark:bg-lime-900 border border-border shadow">
                <MapPin className="h-5 w-5 text-secondary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Ubicación *</h2>
                <p className="text-sm text-muted-foreground">Indicá la dirección de tu establecimiento y marcá en el mapa</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="address">Dirección *</Label>
                <Input
                  id="address"
                  value={profile.address}
                  onChange={(e) => {
                    handleInputChange("address", e.target.value)
                    setAddressInputActive(true)
                  }}
                  onFocus={() => setAddressInputActive(true)}
                  onBlur={() => setTimeout(() => setAddressInputActive(false), 300)}
                  placeholder="Ej: Av. Corrientes 1234, CABA"
                  className="mt-1.5"
                />
                <p className="mt-1 text-xs text-muted-foreground">* Campo obligatorio</p>
              </div>

              <div className="overflow-hidden rounded-lg border border-border">
                <LocationMap
                  coordinates={profile.coordinates}
                  onCoordinatesChange={(coords) => {
                    setProfile((prev) => ({ ...prev, coordinates: coords }))
                    setHasChanges(true)
                  }}
                  onAddressChange={(address) => {
                    // Solo autocompletar si el usuario no está escribiendo
                    if (!addressInputActive) {
                      setProfile((prev) => ({ ...prev, address }))
                      setHasChanges(true)
                    }
                  }}
                  onLocationDataChange={(locationData) => {
                    // Capturar TODOS los datos de geolocalización de Nominatim
                    console.log('📍 Datos de ubicación recibidos en editor:', locationData);
                    setProfile((prev) => ({ 
                      ...prev, 
                      locationData: {
                        place_id: locationData.place_id,
                        formatted_address: locationData.formatted_address,
                        country: locationData.country,
                        locality: locationData.locality,
                        postal_code: locationData.postal_code,
                        additional_info: locationData.additional_info,
                      }
                    }));
                    setHasChanges(true);
                  }}
                  addressInput={profile.address}
                  addressInputActive={addressInputActive}
                  onAddressInputActiveChange={setAddressInputActive}
                />
              </div>
              <p className="text-xs text-muted-foreground">* Hacé click en el mapa para marcar la ubicación exacta (obligatorio)</p>
            </div>
          </Card>

          {/* Media Gallery */}
          <Card className="border-border bg-card p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-100 dark:bg-fuchsia-900 border border-border shadow">
                <Upload className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Fotos y videos *</h2>
                <p className="text-sm text-muted-foreground">Subí al menos una imagen o video de tu establecimiento</p>
              </div>
            </div>

            <MediaGallery
              photos={profile.media.photos}
              videos={profile.media.videos}
              onPhotosChange={(photos) => {
                setProfile((prev) => ({ ...prev, media: { ...prev.media, photos } }))
                setHasChanges(true)
              }}
              onVideosChange={(videos) => {
                setProfile((prev) => ({ ...prev, media: { ...prev.media, videos } }))
                setHasChanges(true)
              }}
            />
          </Card>

          {/* Menu PDF - Solo para restaurantes */}
          {profile.type === 'Gastronómico' && (
            <Card className="border-border bg-card p-6">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-900 border border-border shadow">
                  <Upload className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Menú (Opcional)</h2>
                  <p className="text-sm text-muted-foreground">Subí tu menú en formato PDF o JPG</p>
                </div>
              </div>

              <div className="space-y-4">
                {profile.menuPdfUrl && !profile.menuPdf && (
                  <div className="rounded-lg border border-border p-4 bg-muted/50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded bg-primary/10">
                          <Upload className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Menú actual</p>
                          <p className="text-sm text-muted-foreground">Ya tienes un menú subido</p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(profile.menuPdfUrl, '_blank')}
                      >
                        Ver menú
                      </Button>
                    </div>
                  </div>
                )}

                <div>
                  <Label htmlFor="menu-pdf" className="cursor-pointer">
                    <div className="flex items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg hover:border-primary/50 hover:bg-muted/50 transition-colors">
                      <div className="text-center">
                        <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                        <p className="text-sm text-foreground font-medium">
                          {profile.menuPdf ? profile.menuPdf.name : 'Subir menú'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          PDF o JPG • Máx 10MB
                        </p>
                      </div>
                    </div>
                  </Label>
                  <Input
                    id="menu-pdf"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        // Validar tamaño (10MB)
                        if (file.size > 10 * 1024 * 1024) {
                          setErrorMessage('El archivo es muy grande. Máximo 10MB.');
                          return;
                        }
                        setProfile((prev) => ({ ...prev, menuPdf: file }));
                        setHasChanges(true);
                      }
                    }}
                  />
                </div>

                {profile.menuPdf && (
                  <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/50">
                    <div className="flex items-center gap-2">
                      <Upload className="h-4 w-4 text-primary" />
                      <span className="text-sm text-foreground">{profile.menuPdf.name}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setProfile((prev) => ({ ...prev, menuPdf: null }));
                        setHasChanges(true);
                      }}
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Action Buttons */}
          <Card className="sticky top-4 border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-foreground">Acciones</h3>
            <div className="space-y-3">
              <Button
                onClick={handleSave}
                disabled={!hasChanges || !isProfileValid || isSaving}
                className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Guardar cambios
                  </>
                )}
              </Button>
              <Button
                onClick={handleDiscard}
                disabled={!hasChanges || isSaving}
                variant="outline"
                className="w-full gap-2 bg-transparent"
              >
                <XCircle className="h-4 w-4 text-destructive" />
                Descartar cambios
              </Button>
            </div>
            {hasChanges && <p className="mt-4 text-xs text-muted-foreground">Tienes cambios sin guardar</p>}
            {!isProfileValid && (
              <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                <p className="text-xs text-yellow-800 dark:text-yellow-200 font-medium mb-2">
                  ⚠️ Campos obligatorios incompletos:
                </p>
                <ul className="text-xs text-yellow-700 dark:text-yellow-300 space-y-1 ml-4 list-disc">
                  {!profile.name.trim() && <li>Nombre del establecimiento</li>}
                  {!profile.type.trim() && <li>Tipo de establecimiento</li>}
                  {!profile.description.trim() && <li>Descripción</li>}
                  {!profile.phone.trim() && !profile.email.trim() && <li>Teléfono o email</li>}
                  {!profile.address.trim() && <li>Dirección</li>}
                  {(profile.coordinates.lat === 0 && profile.coordinates.lng === 0) && <li>Ubicación en el mapa</li>}
                  {profile.media.photos.length === 0 && profile.media.videos.length === 0 && <li>Al menos una foto o video</li>}
                </ul>
              </div>
            )}
          </Card>

          {/* Tips */}
          <Card className="border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-foreground">Tips para tu perfil</h3>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <Star className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent fill-accent" />
                <span>Agregá fotos de calidad para atraer más clientes</span>
              </li>
              <li className="flex gap-2">
                <Star className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent fill-accent" />
                <span>Mantené tus datos de contacto actualizados</span>
              </li>
              <li className="flex gap-2">
                <Star className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent fill-accent" />
                <span>Escribí una descripción atractiva que destaque lo que te hace único</span>
              </li>
              <li className="flex gap-2">
                <Star className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent fill-accent" />
                <span>Verificá tu ubicación en el mapa para que te encuentren fácilmente</span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
