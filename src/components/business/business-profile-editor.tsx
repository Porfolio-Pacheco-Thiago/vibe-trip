"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams, usePathname } from "next/navigation"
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
  Plane,
  UtensilsCrossed,
} from "lucide-react"
import MediaGallery from "./media-gallery"
import LocationMap from "./location-map"
import ProfilePreview from "./profile-preview"
import { useAuth } from '@/contexts/auth-context';
import { establishmentService, type RestaurantOut, type ToursAgencyOut } from "@/services/establishmentService";
import { establishmentMediaService } from "@/services/establishmentMediaService";
import { ownerService } from '@/services/ownerService';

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

interface HorarioBloque {
  dias: string[];
  inicio: string;
  fin: string;
}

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
  capacity?: number;
  duration?: number; // in hours
  menuPdf?: File | null;
  menuPdfUrl?: string;
  horarios?: HorarioBloque[];
}

export default function BusinessProfileEditor() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const establishmentId = params?.id ? Number(params.id) : 0;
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
  const [hasExistingSchedule, setHasExistingSchedule] = useState(false); // Para rastrear si ya hay horarios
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
    menuPdf: null,
    menuPdfUrl: undefined,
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

  const [horarioErrors, setHorarioErrors] = useState<Record<number, string>>({});

  // Validación de URL: debe empezar con http:// o https:// y ser válida
  function isValidUrl(url: string) {
    if (!url) return true; // Campo vacío es válido (no obligatorio)
    
    // Verificar que comience con http:// o https:// (con las dos barras)
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return false;
    }
    
    try {
      const parsed = new URL(url);
      // Verificar que tenga protocolo correcto Y un hostname válido
      const hasValidProtocol = parsed.protocol === "http:" || parsed.protocol === "https:";
      const hasValidHostname = parsed.hostname && parsed.hostname.length > 0 && parsed.hostname.includes('.');
      return hasValidProtocol && hasValidHostname;
    } catch {
      return false;
    }
  }

  // Días de la semana para horarios
  const diasSemana = [
    "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
  ];

  // Helper function to check if a day is already used in other blocks
  const isDayUsedInOtherBlock = (dia: string, currentBlockIdx: number): boolean => {
    const horarios = profile.horarios || [];
    return horarios.some((h, idx) => idx !== currentBlockIdx && h.dias.includes(dia));
  };

  // Funciones para gestionar horarios
  const addHorario = () => {
    setProfile(prev => ({
      ...prev,
      horarios: [
        ...(prev.horarios || []),
        { dias: [], inicio: "09:00", fin: "18:00" }
      ]
    }));
    setHasChanges(true);
  };

  const removeHorario = (index: number) => {
    setProfile(prev => ({
      ...prev,
      horarios: (prev.horarios || []).filter((_, idx) => idx !== index)
    }));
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
    setHasChanges(true);
  };

  const handleDiasChange = (horarioIdx: number, dia: string) => {
    setProfile(prev => {
      const prevHorarios = prev.horarios || [];
      const newHorarios = prevHorarios.map((h, idx) => {
        if (idx !== horarioIdx) return h;
        const diasActuales = Array.isArray(h.dias) ? h.dias : [];
        const nuevaLista = diasActuales.includes(dia)
          ? diasActuales.filter(d => d !== dia)
          : [...diasActuales, dia];
        return { ...h, dias: nuevaLista };
      });
      return { ...prev, horarios: newHorarios };
    });
    setHasChanges(true);
  };

  const handleHorarioChange = (horarioIdx: number, field: "inicio" | "fin", value: string) => {
    setProfile(prev => {
      const newHorarios = [...(prev.horarios || [])];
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
      
      return { ...prev, horarios: newHorarios };
    });
    setHasChanges(true);
  };

  // Validar links cada vez que cambian
  useEffect(() => {
    const getUrlError = (url: string, platform?: string) => {
      if (!url) return "";
      if (!isValidUrl(url)) {
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
          return "❌ Debe comenzar con http:// o https://";
        }
        if (platform) {
          return `❌ URL inválida. Ejemplo: https://${platform}.com/tunegocio`;
        }
        return "❌ URL inválida. Debe ser una dirección web completa";
      }
      return "";
    };

    setLinkErrors({
      website: getUrlError(profile.website),
      facebook: getUrlError(profile.socialMedia.facebook, 'facebook'),
      instagram: getUrlError(profile.socialMedia.instagram, 'instagram'),
      twitter: getUrlError(profile.socialMedia.twitter, 'twitter'),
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
        
        // Determinar el tipo desde la URL path (más confiable que query params)
        // Ej: /tours-agency/2/profile/edit -> tours_agency
        // Ej: /restaurant/2/profile/edit -> restaurant
        const pathTypeFromUrl = pathname?.includes('/tours-agency/') ? 'tours_agency' : 
                               pathname?.includes('/restaurant/') ? 'restaurant' : null;
        
        // También verificar query params como fallback
        const urlParams = new URLSearchParams(window.location.search);
        const queryTypeFromUrl = urlParams.get('type') as 'restaurant' | 'tours_agency' | null;
        
        // Priorizar el tipo desde el pathname
        const typeFromUrl = pathTypeFromUrl || queryTypeFromUrl;
        
        // Intentar cargar desde restaurants primero, luego tours agencies
        let foundEstablishment: RestaurantOut | ToursAgencyOut | null = null;
        let establishmentType: 'restaurant' | 'tours_agency' = typeFromUrl || 'restaurant';
        
        // Obtener el owner actual para usar su ID al buscar tours agencies
        let currentOwnerId: number | undefined;
        try {
          const currentOwner = await ownerService.getCurrentOwner(token);
          currentOwnerId = currentOwner.id;
        } catch (e) {
          console.warn('No se pudo obtener el owner actual:', e);
        }
        
        // Si tenemos el tipo desde la URL, usar solo ese endpoint
        if (typeFromUrl === 'restaurant') {
          try {
            const restaurants = await establishmentService.listRestaurants(token);
            foundEstablishment = restaurants.find(r => r.id === establishmentId) || null;
            if (foundEstablishment) establishmentType = 'restaurant';
          } catch (e) {
            console.error('Error al cargar restaurant:', e);
          }
        } else if (typeFromUrl === 'tours_agency') {
          try {
            // Usar ownerId si está disponible, de lo contrario el servicio usará fallback
            const toursAgencies = currentOwnerId 
              ? await establishmentService.getOwnerToursAgencies(currentOwnerId)
              : await establishmentService.listToursAgencies(token);
            foundEstablishment = toursAgencies.find(t => t.id === establishmentId) || null;
            if (foundEstablishment) establishmentType = 'tours_agency';
          } catch (e) {
            console.error('Error al cargar tours agency:', e);
          }
        } else {
          // Si no hay tipo en la URL, buscar en ambos (comportamiento anterior)
          try {
            const restaurants = await establishmentService.listRestaurants(token);
            foundEstablishment = restaurants.find(r => r.id === establishmentId) || null;
            if (foundEstablishment) {
              establishmentType = 'restaurant';
              // Si encontramos un restaurant, usar su owner_id para buscar tours agencies
              currentOwnerId = foundEstablishment.owner_id;
            }
          } catch (e) {
            console.log('No se encontró como restaurant, intentando tours agency');
          }
          
          if (!foundEstablishment) {
            try {
              // Usar ownerId si está disponible, de lo contrario el servicio usará fallback
              const toursAgencies = currentOwnerId 
                ? await establishmentService.getOwnerToursAgencies(currentOwnerId)
                : await establishmentService.listToursAgencies(token);
              foundEstablishment = toursAgencies.find(t => t.id === establishmentId) || null;
              if (foundEstablishment) establishmentType = 'tours_agency';
            } catch (e) {
              console.error('Error al cargar tours agency:', e);
            }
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
        const socialMedia = { facebook: "", instagram: "", twitter: "" };
        console.log('🔍 [DEBUG-LOAD] Raw data.social_networks:', data.social_networks);
        console.log('🔍 [DEBUG-LOAD] Raw data.website:', data.website);
        
        if (Array.isArray(data.social_networks)) {
          data.social_networks.forEach((url: string) => {
            if (typeof url === "string") {
              if (url.includes("facebook.com")) socialMedia.facebook = url;
              else if (url.includes("instagram.com")) socialMedia.instagram = url;
              else if (url.includes("twitter.com")) socialMedia.twitter = url;
            }
          });
        }
        
        console.log('🔍 [DEBUG-LOAD] Mapped socialMedia:', socialMedia);
        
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
        };
        
        setProfile(newProfile);
        // --- Precargar horarios ---
        try {
          const horariosData = await establishmentService.getOpeningHours(establishmentId, establishmentType);
          
          // Si no hay horarios definidos (null), no hacer nada
          if (!horariosData) {
            console.info('No hay horarios definidos aún para este establecimiento');
            setHasExistingSchedule(false);
            return;
          }
          
          // Si llegamos aquí, significa que ya existen horarios
          setHasExistingSchedule(true);
          
          const diasSemana = [
            "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
          ];
          const diasMap = [
            "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
          ];
          
          // Helper function to convert hour integer to HH:mm format
          const hourToTimeString = (hour: number): string => {
            return hour.toString().padStart(2, '0') + ':00';
          };
          
          const bloques: { [key: string]: { dias: string[], inicio: string, fin: string } } = {};
          diasMap.forEach((dia, idx) => {
            const dayData = (horariosData as any)[dia];
            if (dayData && typeof dayData.opening_hour === 'number' && typeof dayData.closing_hour === 'number') {
              const inicio = hourToTimeString(dayData.opening_hour);
              const fin = hourToTimeString(dayData.closing_hour);
              const key = `${inicio}-${fin}`;
              if (!bloques[key]) {
                bloques[key] = { dias: [diasSemana[idx]], inicio, fin };
              } else {
                bloques[key].dias.push(diasSemana[idx]);
              }
            }
          });
          
          // Update capacity and duration from the response
          const capacity = typeof horariosData.capacity === 'number' ? horariosData.capacity : undefined;
          const duration = typeof horariosData.duration === 'number' ? horariosData.duration : undefined;
          
          setProfile((prev) => ({
            ...prev,
            capacity: capacity,
            duration: duration,
            horarios: Object.values(bloques),
          }));
        } catch (e) {
          console.warn("[fetchProfile] No hay horarios configurados o error al cargarlos:", e);
          // No existen horarios previos
          setHasExistingSchedule(false);
        }
        
        // --- Precargar imágenes ---
        try {
          console.log(`📸 [precarga-fotos] Cargando imágenes para ${establishmentType} ID:${establishmentId}`);
          
          // Usar la API correcta según el tipo
          const imagesList = establishmentType === 'restaurant'
            ? await establishmentService.getRestaurantImages(establishmentId)
            : await establishmentService.getToursAgencyImages(establishmentId);
          
          console.log(`✅ [precarga-fotos] Encontradas ${imagesList.length} imágenes`);
          
          const photoFiles: File[] = [];
          for (const img of imagesList) {
            try {
              // Usar la URL correcta según el tipo
              const url = establishmentType === 'restaurant'
                ? establishmentService.getRestaurantImageUrl(establishmentId, img.id)
                : establishmentService.getToursAgencyImageUrl(establishmentId, img.id);
              
              console.log(`📎 [precarga-fotos] Descargando imagen desde: ${url}`);
              
              const fileRes = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (fileRes.ok) {
                const blob = await fileRes.blob();
                const file = new File([blob], img.original_filename || `foto-${img.id}.jpg`, { type: img.mime_type || blob.type });
                photoFiles.push(file);
                console.log(`✓ [precarga-fotos] Imagen ${img.id} descargada correctamente`);
              } else {
                console.warn(`⚠ [precarga-fotos] Error al descargar imagen ${img.id}: ${fileRes.status}`);
              }
            } catch (e) {
              console.error('[precarga-fotos] Error al descargar una imagen:', e);
            }
          }
          
          setProfile((prev) => ({
            ...prev,
            media: { ...prev.media, photos: photoFiles },
          }));
          
          console.log(`🎉 [precarga-fotos] Total descargadas: ${photoFiles.length} imágenes`);
        } catch (e) {
          console.warn('[precarga-fotos] No hay imágenes o error al cargarlas:', e);
        }
        
        // --- Precargar videos ---
        try {
          console.log(`🎥 [precarga-videos] Cargando videos para ${establishmentType} ID:${establishmentId}`);
          
          // Usar la API correcta según el tipo
          const videosList = establishmentType === 'restaurant'
            ? await establishmentService.getRestaurantVideos(establishmentId)
            : await establishmentService.getToursAgencyVideos(establishmentId);
          
          console.log(`✅ [precarga-videos] Encontrados ${videosList.length} videos`);
          
          const videoFiles: File[] = [];
          for (const vid of videosList) {
            try {
              // Usar la URL correcta según el tipo
              const url = establishmentType === 'restaurant'
                ? establishmentService.getRestaurantVideoUrl(establishmentId, vid.id)
                : establishmentService.getToursAgencyVideoUrl(establishmentId, vid.id);
              
              console.log(`📎 [precarga-videos] Descargando video desde: ${url}`);
              
              const fileRes = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (fileRes.ok) {
                const blob = await fileRes.blob();
                const file = new File([blob], vid.original_filename || `video-${vid.id}.mp4`, { type: vid.mime_type || blob.type });
                videoFiles.push(file);
                console.log(`✓ [precarga-videos] Video ${vid.id} descargado correctamente`);
              } else {
                console.warn(`⚠ [precarga-videos] Error al descargar video ${vid.id}: ${fileRes.status}`);
              }
            } catch (e) {
              console.error('[precarga-videos] Error al descargar un video:', e);
            }
          }
          
          setProfile((prev) => ({
            ...prev,
            media: { ...prev.media, videos: videoFiles },
          }));
          
          console.log(`🎉 [precarga-videos] Total descargados: ${videoFiles.length} videos`);
        } catch (e) {
          console.warn('[precarga-videos] No hay videos o error al cargarlos:', e);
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
  }, [isClient, token, establishmentId, pathname]);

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
  const validationChecks = {
    name: profile.name.trim().length > 0,
    type: profile.type.trim().length > 0,
    description: profile.description.trim().length > 0,
    contact: profile.phone.trim().length > 0 || profile.email.trim().length > 0,
    capacity: profile.capacity && profile.capacity > 0,
    duration: profile.duration && profile.duration > 0,
    opening_hours: profile.horarios && profile.horarios.length > 0,
    address: profile.address.trim().length > 0,
    coordinates: profile.coordinates.lat !== 0 || profile.coordinates.lng !== 0,
    media: profile.media.photos.length > 0 || profile.media.videos.length > 0,
    urls: !urlErrors.website && !urlErrors.facebook && !urlErrors.instagram && !urlErrors.twitter && Object.values(linkErrors).every((err) => !err)
  };

  let isProfileValid = false;
  let totalFields = 10;
  let completedFields = 0;
  if (profile.establishmentType === 'tours_agency') {
    // For tours agencies we require only: name, type, description, contact, address and coordinates
    isProfileValid = Boolean(
      validationChecks.name &&
      validationChecks.type &&
      validationChecks.description &&
      validationChecks.contact &&
      validationChecks.address &&
      validationChecks.coordinates
    );
    totalFields = 6;
    completedFields = [
      validationChecks.name,
      validationChecks.type,
      validationChecks.description,
      validationChecks.contact,
      validationChecks.address,
      validationChecks.coordinates
    ].filter(Boolean).length;
  } else {
    // For restaurants keep the more strict checks (including opening hours, duration, media, etc.)
    isProfileValid = Object.values(validationChecks).every(check => Boolean(check));
    completedFields = [
      validationChecks.name,
      validationChecks.type,
      validationChecks.description,
      validationChecks.contact,
      validationChecks.capacity,
      validationChecks.duration,
      validationChecks.opening_hours,
      validationChecks.address,
      validationChecks.coordinates,
      validationChecks.media
    ].filter(Boolean).length;
  }
  const profileProgress = Math.round((completedFields / totalFields) * 100);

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


  const handleSave = async () => {
    // --- Limpiar archivos inválidos antes de guardar ---
    console.log('[handleSave] 🧹 Limpiando archivos inválidos...');
    
    // Limpiar menuPdf si no es un File válido
    if (profile.menuPdf && !(profile.menuPdf instanceof File)) {
      console.warn('[handleSave] ⚠️ Limpiando menuPdf inválido:', profile.menuPdf);
      setProfile(prev => ({ ...prev, menuPdf: null }));
      // Esperar a que el estado se actualice
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    
    // Limpiar fotos inválidas
    if (profile.media.photos.length > 0) {
      const validPhotos = profile.media.photos.filter(photo => photo instanceof File);
      if (validPhotos.length !== profile.media.photos.length) {
        console.warn('[handleSave] ⚠️ Limpiando', profile.media.photos.length - validPhotos.length, 'fotos inválidas');
        setProfile(prev => ({ ...prev, media: { ...prev.media, photos: validPhotos } }));
        // Esperar a que el estado se actualice
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    
    // Limpiar videos inválidos
    if (profile.media.videos.length > 0) {
      const validVideos = profile.media.videos.filter(video => video instanceof File);
      if (validVideos.length !== profile.media.videos.length) {
        console.warn('[handleSave] ⚠️ Limpiando', profile.media.videos.length - validVideos.length, 'videos inválidos');
        setProfile(prev => ({ ...prev, media: { ...prev.media, videos: validVideos } }));
        // Esperar a que el estado se actualice
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    
    console.log('[handleSave] ✅ Limpieza completada');
    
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

    // Validar URLs antes de guardar
    if (profile.website && !isValidUrl(profile.website)) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'URL de sitio web inválida',
        description: 'El sitio web debe ser una URL completa que comience con http:// o https://. Ejemplo: https://www.tuestablecimiento.com',
      });
      return;
    }

    if (profile.socialMedia.facebook && !isValidUrl(profile.socialMedia.facebook)) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'URL de Facebook inválida',
        description: 'La URL de Facebook debe ser completa. Ejemplo: https://www.facebook.com/tunegocio',
      });
      return;
    }

    if (profile.socialMedia.instagram && !isValidUrl(profile.socialMedia.instagram)) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'URL de Instagram inválida',
        description: 'La URL de Instagram debe ser completa. Ejemplo: https://www.instagram.com/tunegocio',
      });
      return;
    }

    if (profile.socialMedia.twitter && !isValidUrl(profile.socialMedia.twitter)) {
      showAlert({
        variant: 'destructive',
        appearance: 'light',
        title: 'URL de Twitter inválida',
        description: 'La URL de Twitter debe ser completa. Ejemplo: https://twitter.com/tunegocio',
      });
      return;
    }
    
    // Validate horarios if they exist
    if (profile.horarios && profile.horarios.length > 0) {
      // Check for existing horario errors (e.g., closing hour <= opening hour)
      if (Object.keys(horarioErrors).length > 0) {
        showAlert({
          variant: 'destructive',
          appearance: 'light',
          title: 'Horarios inválidos',
          description: 'Corrige los errores en los horarios antes de guardar',
        });
        return;
      }
      
      // Validate each horario block
      for (let i = 0; i < profile.horarios.length; i++) {
        const horario = profile.horarios[i];
        
        // Extract hour values
        const inicioHour = parseInt(horario.inicio.split(':')[0], 10);
        const finHour = parseInt(horario.fin.split(':')[0], 10);
        
        // Check that closing hour is not smaller than opening hour
        if (finHour <= inicioHour) {
          showAlert({
            variant: 'destructive',
            appearance: 'light',
            title: 'Horario inválido',
            description: `Horario ${i + 1}: La hora de cierre debe ser mayor que la hora de apertura`,
          });
          return;
        }
      }
      
      // Check for duplicate days across different blocks
      const allDaysUsed: string[] = [];
      for (let i = 0; i < profile.horarios.length; i++) {
        const horario = profile.horarios[i];
        for (const dia of horario.dias) {
          if (allDaysUsed.includes(dia)) {
            showAlert({
              variant: 'destructive',
              appearance: 'light',
              title: 'Días duplicados',
              description: `El día ${dia} está configurado en más de un bloque de horario`,
            });
            return;
          }
          allDaysUsed.push(dia);
        }
      }
    }
    
    // NO resetear hasChanges aquí, solo al final si todo sale bien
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
    // Solo incluir campos que tienen valores (no vacíos)
    const payload: Record<string, any> = {};
    if (profile.phone && profile.phone.trim()) payload.contact_phone = profile.phone.trim();
    if (profile.email && profile.email.trim()) payload.contact_email = profile.email.trim();
    if (profile.name && profile.name.trim()) payload.title = profile.name.trim();
    if (profile.website && profile.website.trim()) payload.website = profile.website.trim();
    if (profile.description && profile.description.trim()) payload.description = profile.description.trim();
    if (profile.capacity && profile.capacity > 0) payload.capacity = profile.capacity;
    
    // Social networks solo si hay alguna
    const social_networks: string[] = [];
    if (profile.socialMedia.facebook && profile.socialMedia.facebook.trim()) {
      social_networks.push(profile.socialMedia.facebook.trim());
    }
    if (profile.socialMedia.instagram && profile.socialMedia.instagram.trim()) {
      social_networks.push(profile.socialMedia.instagram.trim());
    }
    if (profile.socialMedia.twitter && profile.socialMedia.twitter.trim()) {
      social_networks.push(profile.socialMedia.twitter.trim());
    }
    if (social_networks.length > 0) payload.social_networks = social_networks;
    
    console.log('🔍 [DEBUG-SAVE] profile.socialMedia:', profile.socialMedia);
    console.log('🔍 [DEBUG-SAVE] profile.website:', profile.website);
    console.log('🔍 [DEBUG-SAVE] social_networks array:', social_networks);
    console.log('🔍 [DEBUG-SAVE] payload.social_networks:', payload.social_networks);
    console.log('🔍 [DEBUG-SAVE] payload.website:', payload.website);
    
    // Campos específicos de restaurante
    if (profile.establishmentType === 'restaurant') {
      // Menu PDF se sube por separado
    }
    
    console.log('📤 [handleSave] Payload a enviar:', JSON.stringify(payload, null, 2));
    console.log('📤 [handleSave] Tipo de establecimiento:', profile.establishmentType);
    console.log('📤 [handleSave] Profile completo:', JSON.stringify(profile, null, 2));
    
    // Verificar si hay cambios en campos principales. Si no hay, continuamos
    // porque puede que solo se quieran guardar horarios/ubicación/medios.
    const hasProfilePayload = Object.keys(payload).length > 0;
    
    try {
      // Usar el endpoint correcto según el tipo de establecimiento
      let result;
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'https://rpletec.fun';
      // Normalizar la URL base (quitar /api/v1 si existe para evitar duplicación)
      const baseUrl = apiBase.replace(/\/api\/v1\/?$/, '');
      
      if (hasProfilePayload) {
        if (profile.establishmentType === 'restaurant') {
          const endpoint = `${baseUrl}/api/v1/restaurants/${profile.id}`;

          const response = await fetch(endpoint, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            let errorMsg = `Error HTTP ${response.status}: ${response.statusText}`;
            
            // Manejar detail como objeto o string
            if (errorData.detail) {
              if (typeof errorData.detail === 'string') {
                errorMsg = errorData.detail;
              } else if (Array.isArray(errorData.detail)) {
                // Errores de validación (422)
                errorMsg = errorData.detail.map((err: any) => {
                  const loc = Array.isArray(err.loc) ? err.loc.join('.') : 'campo';
                  return `${loc}: ${err.msg}`;
                }).join('; ');
              } else if (typeof errorData.detail === 'object') {
                errorMsg = JSON.stringify(errorData.detail);
              }
            }
            
            throw new Error(errorMsg);
          }

          result = await response.json();
          console.log('✅ [DEBUG-SAVE] Respuesta del backend para restaurant:', result);
          console.log('✅ [DEBUG-SAVE] social_networks en respuesta:', result.social_networks);
          console.log('✅ [DEBUG-SAVE] website en respuesta:', result.website);
        } else if (profile.establishmentType === 'tours_agency') {
          const endpoint = `${baseUrl}/api/v1/tours-agencies/${profile.id}`;

          const response = await fetch(endpoint, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            let errorMsg = `Error HTTP ${response.status}: ${response.statusText}`;
            
            // Manejar detail como objeto o string
            if (errorData.detail) {
              if (typeof errorData.detail === 'string') {
                errorMsg = errorData.detail;
              } else if (Array.isArray(errorData.detail)) {
                // Errores de validación (422)
                errorMsg = errorData.detail.map((err: any) => {
                  const loc = Array.isArray(err.loc) ? err.loc.join('.') : 'campo';
                  return `${loc}: ${err.msg}`;
                }).join('; ');
              } else if (typeof errorData.detail === 'object') {
                errorMsg = JSON.stringify(errorData.detail);
              }
            }
            
            throw new Error(errorMsg);
          }

          result = await response.json();
          console.log('✅ [DEBUG-SAVE] Respuesta del backend para tours_agency:', result);
          console.log('✅ [DEBUG-SAVE] social_networks en respuesta:', result.social_networks);
          console.log('✅ [DEBUG-SAVE] website en respuesta:', result.website);
        } else {
          throw new Error(`Tipo de establecimiento desconocido: ${profile.establishmentType}`);
        }
      } else {
        // No hay cambios en datos principales; continuar con horarios/ubicación/medios
        console.log('⚠️ [handleSave] No hay cambios en el payload principal; se procederá a guardar horarios/ubicación/medios si hay cambios.');
      }
    } catch (e: any) {
      console.error("[handleSave] Error al guardar perfil:", e.message);
      
      let errorMsg = "Error desconocido al guardar el perfil";
      
      if (e?.message?.includes("Not found") || e?.message?.includes("404")) {
        errorMsg = `Establecimiento no encontrado (ID: ${profile.id}). Puede que el establecimiento haya sido eliminado o no tengas permisos para editarlo.`;
      } else if (e?.message) {
        errorMsg = e.message;
      } else if (e?.response?.data?.detail) {
        errorMsg = e.response.data.detail;
      }
      
      setErrorMessage("❌ Error al guardar el perfil: " + errorMsg);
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
    
    try {
      // Usar el endpoint correcto según el tipo de establecimiento
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'https://rpletec.fun';
      const baseUrl = apiBase.replace(/\/api\/v1\/?$/, '');
      
      let endpoint = '';
      if (profile.establishmentType === 'restaurant') {
        endpoint = `${baseUrl}/api/v1/restaurants/${profile.id}/location`;
      } else if (profile.establishmentType === 'tours_agency') {
        endpoint = `${baseUrl}/api/v1/tours-agencies/${profile.id}/location`;
      }
      
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(locationPayload),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Error HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (e: any) {
      console.error("[handleSave] Error al actualizar ubicación:", e.message);
      const errorMsg = e?.message || e?.response?.data?.detail || "Error desconocido";
      setErrorMessage("❌ Error al guardar la ubicación: " + errorMsg);
      setIsSaving(false);
      return;
    }
    // Guardar imágenes: borrar todas y subir las nuevas (opcional)
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'https://rpletec.fun';
      const baseUrl = apiBase.replace(/\/api\/v1\/?$/, '');
      
      const baseEndpoint = profile.establishmentType === 'restaurant' 
        ? `${baseUrl}/api/v1/restaurants/${profile.id}/images`
        : `${baseUrl}/api/v1/tours-agencies/${profile.id}/images`;
      
      // Primero obtener todas las imágenes actuales
      const getResponse = await fetch(baseEndpoint, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (getResponse.ok) {
        const currentImages = await getResponse.json();
        
        // Eliminar cada imagen
        for (const img of currentImages) {
          await fetch(`${baseEndpoint}/${img.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
          });
        }
      }
      
      // Subir nuevas imágenes
      if (profile.media.photos.length > 0) {
        for (const photo of profile.media.photos) {
          const formData = new FormData();
          formData.append('file', photo);
          
          const uploadResponse = await fetch(baseEndpoint, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData,
          });
          
          if (!uploadResponse.ok) {
            const errorData = await uploadResponse.json().catch(() => ({}));
            throw new Error(errorData.detail || `Error al subir imagen: ${photo.name}`);
          }
        }
      }
    } catch (e: any) {
      console.error("[handleSave] Error al actualizar imágenes:", e.message);
      const errorMsg = e?.message || e?.response?.data?.detail || "Error desconocido";
      setErrorMessage("❌ Error al guardar las imágenes: " + errorMsg);
      setIsSaving(false);
      return;
    }
    // Guardar videos: borrar todos y subir los nuevos (opcional)
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'https://rpletec.fun';
      const baseUrl = apiBase.replace(/\/api\/v1\/?$/, '');
      
      const baseEndpoint = profile.establishmentType === 'restaurant' 
        ? `${baseUrl}/api/v1/restaurants/${profile.id}/videos`
        : `${baseUrl}/api/v1/tours-agencies/${profile.id}/videos`;
      
      // Primero obtener todos los videos actuales
      const getResponse = await fetch(baseEndpoint, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (getResponse.ok) {
        const currentVideos = await getResponse.json();
        
        // Eliminar cada video
        for (const vid of currentVideos) {
          await fetch(`${baseEndpoint}/${vid.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
          });
        }
      }
      
      // Subir nuevos videos
      if (profile.media.videos.length > 0) {
        for (const video of profile.media.videos) {
          const formData = new FormData();
          formData.append('file', video);
          
          const uploadResponse = await fetch(baseEndpoint, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData,
          });
          
          if (!uploadResponse.ok) {
            const errorData = await uploadResponse.json().catch(() => ({}));
            throw new Error(errorData.detail || `Error al subir video: ${video.name}`);
          }
        }
      }
    } catch (e: any) {
      console.error("[handleSave] Error al actualizar videos:", e.message);
      const errorMsg = e?.message || e?.response?.data?.detail || "Error desconocido";
      setErrorMessage("❌ Error al guardar los videos: " + errorMsg);
      setIsSaving(false);
      return;
    }
    
    // Guardar menú PDF (solo para restaurantes)
    if (profile.establishmentType === 'restaurant' && profile.menuPdf) {
      // Validar que menuPdf sea realmente un archivo File
      if (!(profile.menuPdf instanceof File)) {
        console.warn('[handleSave] ⚠️ menuPdf no es un archivo File válido, valor actual:', profile.menuPdf);
        console.warn('[handleSave] ⚠️ Tipo de menuPdf:', typeof profile.menuPdf);
        console.warn('[handleSave] ⚠️ Omitiendo subida del PDF');
        // Limpiar el valor inválido del estado
        setProfile(prev => ({ ...prev, menuPdf: null }));
      } else {
        try {
          console.log('[handleSave] 📄 Subiendo menú PDF para restaurante ID:', profile.id);
          console.log('[handleSave] 📄 Archivo a subir:', profile.menuPdf.name, 'Tamaño:', profile.menuPdf.size, 'bytes');
          
          const apiBase = process.env.NEXT_PUBLIC_API_URL || 'https://rpletec.fun';
          const baseUrl = apiBase.replace(/\/api\/v1\/?$/, '');
          
          const formData = new FormData();
          // El servidor espera 'menu_pdf' no 'file'
          formData.append('menu_pdf', profile.menuPdf);
          
          console.log('[handleSave] 📤 FormData preparado, enviando a:', `${baseUrl}/api/v1/restaurants/${profile.id}/menu`);
          
          const response = await fetch(
            `${baseUrl}/api/v1/restaurants/${profile.id}/menu`,
            {
              method: 'PUT',
              headers: {
                'Authorization': `Bearer ${token}`,
              },
              body: formData,
            }
          );
          
          if (!response.ok) {
            let errorDetail = 'Error al subir el menú PDF';
            try {
              const errorData = await response.json();
              console.error('[handleSave] ❌ Error del servidor:', errorData);
              // Mejorar el parseo del error
              if (typeof errorData === 'object') {
                errorDetail = JSON.stringify(errorData, null, 2);
              } else {
                errorDetail = String(errorData);
              }
            } catch (parseErr) {
              console.error('[handleSave] ❌ No se pudo parsear la respuesta de error');
              errorDetail = `Error ${response.status}: ${response.statusText}`;
            }
            throw new Error(errorDetail);
          }
          
          console.log('[handleSave] ✅ Menú PDF subido exitosamente');
        } catch (e: any) {
          let errorMsg = "Error desconocido al subir el menú PDF";
          
          if (e?.message) {
            errorMsg = e.message;
          } else if (typeof e === 'string') {
            errorMsg = e;
          } else if (typeof e === 'object') {
            errorMsg = JSON.stringify(e, null, 2);
          }
          
          console.error("[handleSave] ❌ Error al actualizar menú PDF:", errorMsg);
          console.error("[handleSave] ❌ Detalles completos del error:", e);
          setErrorMessage("Error al guardar el menú PDF: " + errorMsg);
          setIsSaving(false);
          return;
        }
      }
    }
    
    // Guardar horarios de apertura (opcional - no bloquea si falla)
    if (profile.horarios && profile.horarios.length > 0) {
      try {
        const diasMap = [
          "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
        ];
        const nombreDias = [
          "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
        ];

        // Función para convertir tiempo "HH:mm" a hora entera (0-23)
        function timeStringToHour(val: string): number | undefined {
          if (!val) return undefined;
          // Extraer la hora de formatos como "09:00", "09:00:00", "9:00"
          const match = val.match(/^(\d{1,2}):/);
          if (match) {
            const hour = parseInt(match[1], 10);
            if (hour >= 0 && hour <= 23) {
              return hour;
            }
          }
          return undefined;
        }

        // Construir payload en forma nested según EstablishmentAvailabilityBase
        // { capacity: number, duration: number, monday?: { opening_hour: number, closing_hour: number }, ... }
        const capacityNum = profile.capacity && profile.capacity > 0 ? profile.capacity : 1;
        const durationNum = profile.duration && profile.duration > 0 ? profile.duration : 1;

        const availabilityPayload: Record<string, any> = {
          capacity: capacityNum,
          duration: durationNum,
        };

        profile.horarios.forEach((bloque) => {
          const inicioHour = timeStringToHour(bloque.inicio);
          const finHour = timeStringToHour(bloque.fin);
          bloque.dias.forEach((diaNombre) => {
            const idx = nombreDias.indexOf(diaNombre);
            if (idx !== -1) {
              const diaKey = diasMap[idx]; // monday, tuesday, ...
              // Inicializar si no existe
              if (!availabilityPayload[diaKey]) availabilityPayload[diaKey] = {};
              if (inicioHour !== undefined) availabilityPayload[diaKey].opening_hour = inicioHour;
              if (finHour !== undefined) availabilityPayload[diaKey].closing_hour = finHour;
            }
          });
        });

        console.log('[handleSave] 📅 Payload de horarios a enviar:', JSON.stringify(availabilityPayload, null, 2));
        console.log('[handleSave] 📅 Estado hasExistingSchedule:', hasExistingSchedule);
        console.log('[handleSave] 📅 Establishment ID:', establishmentId);
        console.log('[handleSave] 📅 Establishment Type from profile:', profile.establishmentType);
        console.log('[handleSave] 📅 Profile Type:', profile.type);
        
        // Determinar el tipo correcto basado en el tipo de perfil
        const establishmentTypeForApi: 'restaurant' | 'tours_agency' = 
          profile.type === 'Restaurante' ? 'restaurant' : 'tours_agency';
        
        console.log('[handleSave] 📅 Tipo a usar en API:', establishmentTypeForApi);

        // Decidir si usar POST o PUT basado en si ya existen horarios
        if (hasExistingSchedule) {
          // Ya existen horarios - usar PUT para actualizar
          console.log('[handleSave] 🔄 Actualizando horarios existentes con PUT');
          try {
            await establishmentService.updateOpeningHours(
              establishmentId, 
              availabilityPayload as any, 
              establishmentTypeForApi, 
              token
            );
            console.log('[handleSave] ✅ Horarios actualizados exitosamente');
          } catch (updateErr: any) {
            const errMsg = updateErr?.message || JSON.stringify(updateErr) || String(updateErr);
            console.error('[handleSave] ❌ Error al actualizar horarios:', errMsg);
            console.error('[handleSave] ❌ Detalles completos:', updateErr);
            // No bloquear el guardado por errores en horarios
            console.warn('[handleSave] ⚠️ Continuando a pesar del error en horarios (opcional)');
          }
        } else {
          // No existen horarios - usar POST para crear
          console.log('[handleSave] ➕ Creando horarios nuevos con POST');
          try {
            const createPayload: Record<string, any> = { ...availabilityPayload };
            // NO incluir establishment_id en el payload, ya está en la URL
            // createPayload.establishment_id = profile.id;

            console.log('[handleSave] 📤 Payload CREATE de horarios:', JSON.stringify(createPayload, null, 2));
            console.log('[handleSave] 📤 Parámetros de createOpeningHours:');
            console.log('[handleSave] 📤   - establishmentId:', establishmentId);
            console.log('[handleSave] 📤   - establishmentTypeForApi:', establishmentTypeForApi);
            console.log('[handleSave] 📤   - token presente:', !!token);

            await establishmentService.createOpeningHours(
              establishmentId, 
              createPayload as any, 
              establishmentTypeForApi, 
              token
            );
            console.log('[handleSave] ✅ Horarios creados exitosamente');
            // Actualizar el estado para futuras ediciones
            setHasExistingSchedule(true);
          } catch (createErr: any) {
            const errMsg = createErr?.message || JSON.stringify(createErr) || String(createErr);
            console.error('[handleSave] ❌ Error al crear horarios:', errMsg);
            console.error('[handleSave] ❌ Detalles completos:', createErr);
            // No bloquear el guardado por errores en horarios
            console.warn('[handleSave] ⚠️ Continuando a pesar del error en horarios (opcional)');
          }
        }
      } catch (err: any) {
        // Horarios son opcionales - solo advertir, no bloquear
        console.warn('[handleSave] Error general al guardar horarios (opcional):', err?.message || err);
      }
    }
    
    // Si llegamos aquí, TODO se guardó exitosamente
    // Ahora sí resetear el estado de cambios
    setHasChanges(false);
    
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
            <p className="mt-4 text-muted-foreground dark:text-gray-300">Cargando datos del establecimiento...</p>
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
      <div className="mb-8">
        {/* Tipo de establecimiento - Badge prominente */}
        <div className="mb-4">
          <Badge 
            className={`text-base font-bold px-4 py-2 ${
              profile.establishmentType === 'tours_agency'
                ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-2 border-green-300 dark:border-green-700'
                : 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-2 border-orange-300 dark:border-orange-700'
            }`}
          >
            {profile.establishmentType === 'tours_agency' ? (
              <>
                <Plane className="w-5 h-5 mr-2" />
                Agencia de Tours
              </>
            ) : (
              <>
                <UtensilsCrossed className="w-5 h-5 mr-2" />
                Restaurante
              </>
            )}
          </Badge>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex-1">
            {/* Título con nombre del establecimiento */}
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                profile.establishmentType === 'tours_agency'
                  ? 'bg-gradient-to-br from-green-500 to-emerald-500'
                  : 'bg-gradient-to-br from-orange-500 to-red-500'
              }`}>
                {profile.establishmentType === 'tours_agency' ? (
                  <Plane className="w-6 h-6 text-white" />
                ) : (
                  <UtensilsCrossed className="w-6 h-6 text-white" />
                )}
              </div>
              <div>
                <h1 className="text-3xl font-bold text-foreground lg:text-4xl">
                  {profile.name || 'Editar perfil'}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {profile.establishmentType === 'tours_agency' 
                    ? 'Configuración de tu agencia de tours' 
                    : 'Configuración de tu restaurante'}
                </p>
              </div>
            </div>
            <p className="mt-2 text-muted-foreground">
              Gestioná tu perfil público y actualizá la información de tu establecimiento
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setShowPreview(!showPreview)} className="gap-2">
              <Eye className="h-4 w-4 text-foreground" />
              {showPreview ? "Ocultar vista previa" : "Mostrar vista previa"}
            </Button>
          </div>
        </div>
      </div>

      {/* New Establishment Info Banner */}
      {isNewEstablishment && (
        <Alert className="mb-6 border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 dark:border-emerald-800 dark:bg-emerald-950">
          <AlertIcon>
            <CircleCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </AlertIcon>
          <AlertTitle className="text-emerald-900 dark:text-emerald-100 text-lg font-bold">
            ¡Establecimiento creado exitosamente! 🎉
          </AlertTitle>
          <div className="mt-3 text-sm text-emerald-800 dark:text-emerald-200">
            <p className="mb-3 font-medium">
              Tu establecimiento ya está en el sistema. Ahora completá tu perfil para que los clientes puedan encontrarte:
            </p>
            <div className="grid md:grid-cols-2 gap-2">
              <div className="flex items-start gap-2">
                <span className="text-emerald-600 mt-0.5">✓</span>
                <span>Fotos de alta calidad (obligatorio)</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-600 mt-0.5">✓</span>
                <span>Descripción completa</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-600 mt-0.5">✓</span>
                <span>Ubicación exacta en el mapa</span>
              </div>
              {profile.establishmentType === 'restaurant' && (
                <>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-600 mt-0.5">✓</span>
                    <span>Menú en PDF (opcional)</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-600 mt-0.5">✓</span>
                    <span>Capacidad del local</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-600 mt-0.5">✓</span>
                    <span>Horarios de atención</span>
                  </div>
                </>
              )}
            </div>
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
          <Card className={`border-2 bg-card p-6 ${
            profile.establishmentType === 'tours_agency'
              ? 'border-green-200 dark:border-green-800'
              : 'border-orange-200 dark:border-orange-800'
          }`}>
            <div className="mb-6 flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border shadow ${
                profile.establishmentType === 'tours_agency'
                  ? 'bg-green-100 dark:bg-green-900'
                  : 'bg-orange-100 dark:bg-orange-900'
              }`}>
                {profile.establishmentType === 'tours_agency' ? (
                  <Plane className="h-5 w-5 text-green-700 dark:text-green-300" />
                ) : (
                  <UtensilsCrossed className="h-5 w-5 text-orange-700 dark:text-orange-300" />
                )}
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Información básica</h2>
                <p className="text-sm text-muted-foreground">
                  {profile.establishmentType === 'tours_agency' 
                    ? 'Datos principales de tu agencia' 
                    : 'Datos principales de tu restaurante'}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="business-name">Nombre del establecimiento *</Label>
                  {validationChecks.name && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Completo
                    </Badge>
                  )}
                </div>
                <Input
                  id="business-name"
                  value={profile.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  placeholder="Ej: Café Central"
                  className={`mt-1.5 ${!validationChecks.name && profile.name ? 'border-yellow-400' : ''}`}
                />
                {!validationChecks.name && (
                  <p className="mt-1 text-xs text-amber-600">⚠️ Campo obligatorio</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="business-type">Tipo de establecimiento *</Label>
                  {validationChecks.type && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Completo
                    </Badge>
                  )}
                </div>
                <Select value={profile.type} onValueChange={(value) => handleInputChange("type", value)} disabled>
                  <SelectTrigger id="business-type" className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Restaurante">Restaurante</SelectItem>
                    <SelectItem value="Agencia de Tours">Agencia de Tours</SelectItem>
                  </SelectContent>
                </Select>
                <p className="mt-1 text-xs text-muted-foreground">El tipo de establecimiento no se puede modificar</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="description">Descripción *</Label>
                  {validationChecks.description && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Completo
                    </Badge>
                  )}
                </div>
                <Textarea
                  id="description"
                  value={profile.description}
                  onChange={(e) => {
                    if (e.target.value.length <= 1000) {
                      handleInputChange("description", e.target.value)
                    }
                  }}
                  placeholder="Contale a los clientes sobre tu establecimiento... Describí qué te hace único, qué experiencias ofrecés, tu historia..."
                  rows={6}
                  className={`mt-1.5 ${!validationChecks.description && profile.description ? 'border-yellow-400' : ''}`}
                />
                <div className="mt-1.5 flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{profile.description.length}/1000 caracteres</p>
                  {!validationChecks.description && (
                    <p className="text-xs text-amber-600">⚠️ Campo obligatorio</p>
                  )}
                </div>
              </div>
              
              {/* Campos específicos de restaurante */}
              {profile.establishmentType === 'restaurant' && (
                <div className="border-t border-border pt-4 mt-6 space-y-4">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-lg">🍽️</span>
                    <Label className="text-base font-semibold">Información del restaurante</Label>
                  </div>
                  
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <Label htmlFor="capacity">Capacidad</Label>
                      {profile.capacity && profile.capacity > 0 && (
                        <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                          ✓ {profile.capacity} personas
                        </Badge>
                      )}
                    </div>
                    <Input
                      id="capacity"
                      type="number"
                      min="1"
                      max="10000"
                      value={profile.capacity || ''}
                      onChange={(e) => {
                        const value = e.target.value;
                        // Permitir campo vacío
                        if (!value) {
                          handleInputChange("capacity", undefined);
                          return;
                        }
                        // Convertir a número y validar
                        const num = parseInt(value, 10);
                        if (!isNaN(num) && num >= 1 && num <= 10000) {
                          handleInputChange("capacity", num);
                        }
                      }}
                      onBlur={(e) => {
                        // Al perder foco, normalizar el valor
                        const value = e.target.value;
                        if (value && profile.capacity) {
                          e.target.value = String(profile.capacity);
                        }
                      }}
                      placeholder="Ej: 50"
                      className="mt-1.5"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">Capacidad máxima de comensales en tu restaurante</p>
                  </div>
                  
                  <div className="w-full">
                    <div className="flex items-center justify-between mb-1.5">
                      <Label htmlFor="duration">Duración promedio de la visita (horas)</Label>
                      {profile.duration && profile.duration > 0 && (
                        <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                          ✓ {profile.duration} horas
                        </Badge>
                      )}
                    </div>

                    <div className="w-full">
                      <Input
                        id="duration"
                        type="number"
                        min="1"
                        max="8"
                        step="1"
                        value={profile.duration || ''}
                        onChange={(e) => handleInputChange("duration", e.target.value ? Number(e.target.value) : undefined)}
                        placeholder="Ej: 1"
                        className="mt-1.5 w-full"
                      />
                      <p className="mt-1 text-xs text-muted-foreground">Duración promedio de la visita de un cliente en tu restaurante (en horas)</p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <Label htmlFor="menuPdf">Menú (PDF - opcional)</Label>
                      {(profile.menuPdfUrl || (profile.menuPdf instanceof File)) && (
                        <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                          ✓ Menú cargado
                        </Badge>
                      )}
                    </div>
                    
                    {profile.menuPdfUrl && !profile.menuPdf && (
                      <div className="mb-3 p-4 bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                              <FileText className="h-5 w-5 text-green-600" />
                            </div>
                            <div>
                              <p className="font-medium text-green-900">Menú actual subido</p>
                              <p className="text-sm text-green-700">Los clientes pueden ver tu menú</p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(profile.menuPdfUrl, '_blank')}
                            className="bg-white hover:bg-green-50"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            Ver menú
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    <div className="mt-1.5">
                      <Label htmlFor="menuPdf" className="cursor-pointer">
                        <div className="flex items-center justify-center w-full h-24 border-2 border-dashed border-border rounded-lg hover:border-primary/50 hover:bg-muted/50 transition-colors">
                          <div className="text-center">
                            <Upload className="mx-auto h-6 w-6 text-muted-foreground mb-1" />
                            <p className="text-sm text-foreground font-medium">
                              {(profile.menuPdf instanceof File) ? '✓ ' + profile.menuPdf.name : 'Subir nuevo menú'}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              PDF • Máx 10MB
                            </p>
                          </div>
                        </div>
                      </Label>
                      <Input
                        id="menuPdf"
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          console.log('[menuPdf] 📎 Archivo seleccionado:', file);
                          if (file) {
                            // Validar que sea un archivo PDF
                            if (!file.type || file.type !== 'application/pdf') {
                              console.error('[menuPdf] ❌ Archivo no es PDF:', file.type);
                              setErrorMessage('Por favor selecciona un archivo PDF válido.');
                              e.target.value = ''; // Reset input
                              return;
                            }
                            // Validar tamaño (10MB)
                            if (file.size > 10 * 1024 * 1024) {
                              console.error('[menuPdf] ❌ Archivo muy grande:', file.size);
                              setErrorMessage('El archivo es muy grande. Máximo 10MB.');
                              e.target.value = ''; // Reset input
                              return;
                            }
                            console.log('[menuPdf] ✅ Archivo válido, guardando:', file.name, file.size, 'bytes');
                            handleInputChange("menuPdf", file);
                            setHasChanges(true);
                          }
                        }}
                      />
                      {profile.menuPdf && profile.menuPdf instanceof File && (
                        <div className="mt-2 flex items-center justify-between rounded-lg border border-border p-3 bg-muted/50">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" />
                            <span className="text-sm text-foreground">{profile.menuPdf.name}</span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              console.log('[menuPdf] 🗑️ Eliminando archivo PDF seleccionado');
                              handleInputChange("menuPdf", null);
                              setHasChanges(true);
                              // Reset file input
                              const input = document.getElementById('menuPdf') as HTMLInputElement;
                              if (input) input.value = '';
                            }}
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                      <p className="mt-2 text-xs text-muted-foreground">
                        💡 Subí el menú de tu restaurante para que los clientes puedan consultarlo antes de visitarte
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Contact Details */}
          <Card className={`border-2 bg-card p-6 ${
            profile.establishmentType === 'tours_agency'
              ? 'border-green-200 dark:border-green-800'
              : 'border-orange-200 dark:border-orange-800'
          }`}>
            <div className="mb-6 flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border shadow ${
                profile.establishmentType === 'tours_agency'
                  ? 'bg-green-100 dark:bg-green-900'
                  : 'bg-orange-100 dark:bg-orange-900'
              }`}>
                <Phone className={`h-5 w-5 ${
                  profile.establishmentType === 'tours_agency'
                    ? 'text-green-700 dark:text-green-300'
                    : 'text-orange-700 dark:text-orange-300'
                }`} />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Datos de contacto</h2>
                <p className="text-sm text-muted-foreground">Cómo pueden contactarte los clientes (al menos uno obligatorio)</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="phone" className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    Teléfono {profile.email.trim() ? '' : '*'}
                  </Label>
                  {profile.phone.trim().length > 0 && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Completo
                    </Badge>
                  )}
                </div>
                <Input
                  id="phone"
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  placeholder="Ej: +54 11 1234-5678"
                  className="mt-1.5"
                />
                <p className="mt-1 text-xs text-muted-foreground">Formato recomendado: +54 11 1234-5678</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="email" className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    Correo electrónico {profile.phone.trim() ? '' : '*'}
                  </Label>
                  {profile.email.trim().length > 0 && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Completo
                    </Badge>
                  )}
                </div>
                <Input
                  id="email"
                  type="email"
                  value={profile.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="contacto@tuestablecimiento.com"
                  className="mt-1.5"
                />
                {!validationChecks.contact && (
                  <p className="mt-1 text-xs text-amber-600">⚠️ Debes ingresar teléfono o email (o ambos)</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="website" className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    Sitio web (opcional)
                  </Label>
                  {profile.website.trim().length > 0 && !linkErrors.website && (
                    <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                      ✓ Agregado
                    </Badge>
                  )}
                </div>
                <Input
                  id="website"
                  type="url"
                  value={profile.website}
                  onChange={(e) => handleInputChange("website", e.target.value)}
                  placeholder="https://www.tuestablecimiento.com"
                  className={`mt-1.5 ${linkErrors.website ? 'border-red-400' : ''}`}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Ejemplo: https://www.tuestablecimiento.com (debe incluir http:// o https://)
                </p>
                {linkErrors.website && (
                  <p className="text-xs text-red-600 mt-1">{linkErrors.website}</p>
                )}
              </div>

              {profile.establishmentType === 'restaurant' && (
                <div className="border-t border-border pt-4 mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <Label className="flex items-center gap-2">
                      <span className="text-lg">🕒</span>
                      Horarios de atención (opcional)
                    </Label>
                    {profile.horarios && profile.horarios.length > 0 && (
                      <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                        ✓ {profile.horarios.length} horario{profile.horarios.length !== 1 ? 's' : ''}
                      </Badge>
                    )}
                  </div>
                  
                  {(!profile.horarios || profile.horarios.length === 0) && (
                    <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm text-blue-800">
                        💡 Agregá los horarios de atención para que tus clientes sepan cuándo visitarte
                      </p>
                    </div>
                  )}
                  
                  <div className="flex flex-col gap-4">
                    {profile.horarios?.map((horario: { dias: string[], inicio: string, fin: string }, idx: number) => (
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
              )}

              <div className="border-t border-border pt-4 mt-6">
                <div className="flex items-center justify-between mb-3">
                  <Label className="block">Redes sociales (opcional)</Label>
                  {(profile.socialMedia.facebook || profile.socialMedia.instagram || profile.socialMedia.twitter) && (
                    <Badge variant="outline" className="text-blue-600 border-blue-300 bg-blue-50">
                      ✓ Agregadas
                    </Badge>
                  )}
                </div>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Facebook className="h-5 w-5 text-blue-600 flex-shrink-0" />
                      <div className="flex-1">
                        <Input
                          value={profile.socialMedia.facebook}
                          onChange={(e) => handleSocialMediaChange("facebook", e.target.value)}
                          placeholder="https://www.facebook.com/tunegocio"
                          className={linkErrors.facebook ? 'border-red-400' : ''}
                        />
                      </div>
                    </div>
                    {linkErrors.facebook && (
                      <p className="text-xs text-red-600 ml-7 mt-1">{linkErrors.facebook}</p>
                    )}
                  </div>
                  
                  <div>
                    <div className="flex items-center gap-2">
                      <Instagram className="h-5 w-5 text-pink-500 flex-shrink-0" />
                      <div className="flex-1">
                        <Input
                          value={profile.socialMedia.instagram}
                          onChange={(e) => handleSocialMediaChange("instagram", e.target.value)}
                          placeholder="https://www.instagram.com/tunegocio"
                          className={linkErrors.instagram ? 'border-red-400' : ''}
                        />
                      </div>
                    </div>
                    {linkErrors.instagram && (
                      <p className="text-xs text-red-600 ml-7 mt-1">{linkErrors.instagram}</p>
                    )}
                  </div>
                  
                  <div>
                    <div className="flex items-center gap-2">
                      <Twitter className="h-5 w-5 text-sky-400 flex-shrink-0" />
                      <div className="flex-1">
                        <Input
                          value={profile.socialMedia.twitter}
                          onChange={(e) => handleSocialMediaChange("twitter", e.target.value)}
                          placeholder="https://twitter.com/tunegocio"
                          className={linkErrors.twitter ? 'border-red-400' : ''}
                        />
                      </div>
                    </div>
                    {linkErrors.twitter && (
                      <p className="text-xs text-red-600 ml-7 mt-1">{linkErrors.twitter}</p>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  💡 Recordá incluir la URL completa con https:// al inicio
                </p>
              </div>
            </div>
          </Card>

          {/* Location */}
          <Card className={`border-2 bg-card p-6 ${
            profile.establishmentType === 'tours_agency'
              ? 'border-green-200 dark:border-green-800'
              : 'border-orange-200 dark:border-orange-800'
          }`}>
            <div className="mb-6 flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border shadow ${
                profile.establishmentType === 'tours_agency'
                  ? 'bg-green-100 dark:bg-green-900'
                  : 'bg-orange-100 dark:bg-orange-900'
              }`}>
                <MapPin className={`h-5 w-5 ${
                  profile.establishmentType === 'tours_agency'
                    ? 'text-green-700 dark:text-green-300'
                    : 'text-orange-700 dark:text-orange-300'
                }`} />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Ubicación *</h2>
                <p className="text-sm text-muted-foreground">Indicá la dirección de tu establecimiento y marcá en el mapa</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="address">Dirección *</Label>
                  {validationChecks.address && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Completo
                    </Badge>
                  )}
                </div>
                <Input
                  id="address"
                  value={profile.address}
                  onChange={(e) => {
                    handleInputChange("address", e.target.value)
                    setAddressInputActive(true)
                  }}
                  onFocus={() => setAddressInputActive(true)}
                  onBlur={() => setTimeout(() => setAddressInputActive(false), 300)}
                  placeholder="Ej: Av. Corrientes 1234, Ciudad Autónoma de Buenos Aires"
                  className={`mt-1.5 ${!validationChecks.address && profile.address ? 'border-yellow-400' : ''}`}
                />
                {!validationChecks.address && (
                  <p className="mt-1 text-xs text-amber-600">⚠️ Campo obligatorio</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Ubicación en el mapa *</Label>
                  {validationChecks.coordinates && (
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                      ✓ Ubicación marcada
                    </Badge>
                  )}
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
                <div className="mt-2 space-y-1">
                  <p className="text-xs text-muted-foreground">
                    📍 Hacé click en el mapa para marcar la ubicación exacta de tu establecimiento
                  </p>
                  {!validationChecks.coordinates && (
                    <p className="text-xs text-amber-600">⚠️ Debes marcar la ubicación en el mapa (obligatorio)</p>
                  )}
                  {profile.coordinates.lat !== 0 && profile.coordinates.lng !== 0 && (
                    <p className="text-xs text-green-600 font-medium">
                      ✓ Coordenadas: {profile.coordinates.lat.toFixed(6)}, {profile.coordinates.lng.toFixed(6)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Media Gallery */}
          {profile.establishmentType === 'restaurant' && (
            <Card className="border-2 border-orange-200 dark:border-orange-800 bg-card p-6">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-900 border border-border shadow">
                    <Upload className="h-5 w-5 text-orange-700 dark:text-orange-300" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-foreground">Fotos y videos *</h2>
                    <p className="text-sm text-muted-foreground">Subí al menos una imagen o video de tu restaurante</p>
                  </div>
                </div>
                {validationChecks.media && (
                  <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50">
                    ✓ {profile.media.photos.length} foto{profile.media.photos.length !== 1 ? 's' : ''} {profile.media.videos.length > 0 ? `+ ${profile.media.videos.length} video${profile.media.videos.length !== 1 ? 's' : ''}` : ''}
                  </Badge>
                )}
              </div>

              {!validationChecks.media && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-sm text-amber-800">
                    ⚠️ Debes subir al menos una foto o video para mostrar tu establecimiento
                  </p>
                </div>
              )}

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
              
              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800 font-medium mb-2">💡 Tips para mejores fotos:</p>
                <ul className="text-xs text-blue-700 space-y-1 ml-4 list-disc">
                  <li>Usá fotos de alta calidad y bien iluminadas</li>
                  <li>Mostrá diferentes ángulos de tu establecimiento</li>
                  <li>Incluí fotos del interior, exterior y detalles únicos</li>
                  <li>Las primeras 3 fotos son las más importantes (se muestran primero)</li>
                </ul>
              </div>
            </Card>
          )}

          {/* Media Gallery for Tours Agency */}
          {profile.establishmentType === 'tours_agency' && (
            <Card className="border-2 border-green-200 dark:border-green-800 bg-card p-6">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900 border border-border shadow">
                    <Upload className="h-5 w-5 text-green-700 dark:text-green-300" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-foreground">Fotos y videos</h2>
                    <p className="text-sm text-muted-foreground">Mostrá tu agencia y experiencias</p>
                  </div>
                </div>
              </div>

              {!validationChecks.media && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-sm text-amber-800">
                    ⚠️ Debes subir al menos una foto o video para mostrar tu agencia
                  </p>
                </div>
              )}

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
              
              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800 font-medium mb-2">💡 Tips para mejores fotos:</p>
                <ul className="text-xs text-blue-700 space-y-1 ml-4 list-disc">
                  <li>Usá fotos de alta calidad de tus tours y destinos</li>
                  <li>Mostrá imágenes que transmitan experiencias y actividades</li>
                  <li>Incluí videos cortos que muestren la aventura</li>
                  <li>Las primeras 3 fotos son las más importantes (se muestran primero)</li>
                </ul>
              </div>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Progress Card */}
          <Card className="border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-foreground flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Progreso del perfil
            </h3>
            
            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Completado</span>
                <span className="text-sm font-bold text-foreground">{profileProgress}%</span>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-cyan-500 to-primary transition-all duration-500 ease-out"
                  style={{ width: `${profileProgress}%` }}
                />
              </div>
            </div>

            {/* Checklist */}
            <div className="space-y-2 mb-4">
              <div className={`flex items-center gap-2 text-sm ${validationChecks.name ? 'text-green-600' : 'text-muted-foreground'}`}>
                {validationChecks.name ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                <span>Nombre</span>
              </div>
              <div className={`flex items-center gap-2 text-sm ${validationChecks.description ? 'text-green-600' : 'text-muted-foreground'}`}>
                {validationChecks.description ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                <span>Descripción</span>
              </div>
              <div className={`flex items-center gap-2 text-sm ${validationChecks.contact ? 'text-green-600' : 'text-muted-foreground'}`}>
                {validationChecks.contact ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                <span>Contacto</span>
              </div>
              {profile.establishmentType === 'restaurant' && (
                <>
                  <div className={`flex items-center gap-2 text-sm ${validationChecks.capacity ? 'text-green-600' : 'text-muted-foreground'}`}>
                    {validationChecks.capacity ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                    <span>Capacidad</span>
                  </div>
                  <div className={`flex items-center gap-2 text-sm ${validationChecks.duration ? 'text-green-600' : 'text-muted-foreground'}`}>
                    {validationChecks.duration ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                    <span>Duración promedio de la visita</span>
                  </div>
                  <div className={`flex items-center gap-2 text-sm ${validationChecks.opening_hours ? 'text-green-600' : 'text-muted-foreground'}`}>
                    {validationChecks.opening_hours ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                    <span>Horarios de atención</span>
                  </div>
                </>
              )}
              <div className={`flex items-center gap-2 text-sm ${validationChecks.address ? 'text-green-600' : 'text-muted-foreground'}`}>
                {validationChecks.address ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                <span>Dirección</span>
              </div>
              <div className={`flex items-center gap-2 text-sm ${validationChecks.coordinates ? 'text-green-600' : 'text-muted-foreground'}`}>
                {validationChecks.coordinates ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                <span>Ubicación en mapa</span>
              </div>
              {profile.establishmentType === 'restaurant' && (
                <div className={`flex items-center gap-2 text-sm ${validationChecks.media ? 'text-green-600' : 'text-muted-foreground'}`}>
                  {validationChecks.media ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
                  <span>Fotos/Videos</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-4 border-t border-border">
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
            
            {hasChanges && !isSaving && (
              <div className="mt-4 p-2 bg-blue-50 border border-blue-200 rounded text-center">
                <p className="text-xs text-blue-700 font-medium">📝 Tienes cambios sin guardar</p>
              </div>
            )}
            
            {!hasChanges && !isSaving && profileProgress === 100 && !errorMessage && (
              <div className="mt-4 p-2 bg-green-50 border border-green-200 rounded text-center">
                <p className="text-xs text-green-700 font-medium">✓ Perfil completo</p>
              </div>
            )}
            
            {isSaving && (
              <div className="mt-4 p-2 bg-cyan-50 border border-cyan-200 rounded text-center">
                <p className="text-xs text-cyan-700 font-medium">⏳ Guardando...</p>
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
