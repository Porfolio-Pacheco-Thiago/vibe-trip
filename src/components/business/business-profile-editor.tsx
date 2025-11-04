"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Alert, AlertIcon, AlertTitle } from "@/components/ui/alert-1"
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
} from "lucide-react"
import MediaGallery from "./media-gallery"
import LocationMap from "./location-map"
import ProfilePreview from "./profile-preview"
import { authService } from '@/services/authService';
import { establishmentService } from "@/services/establishmentService";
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

interface BusinessProfile {
  name: string;
  type: string;
  description: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  coordinates: { lat: number; lng: number };
  socialMedia: {
    facebook: string;
    instagram: string;
    twitter: string;
  };
  media: {
    photos: File[];
    videos: File[];
  };
  horarios: Array<{
    dias: string[];
    inicio: string;
    fin: string;
  }>;
}

export default function BusinessProfileEditor() {
  const [showPreview, setShowPreview] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [addressInputActive, setAddressInputActive] = useState(false)
  const [isClient, setIsClient] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [profile, setProfile] = useState<BusinessProfile>({
    name: "",
    type: "",
    description: "",
    phone: "",
    email: "",
    website: "",
    address: "",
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
  }, []);

  useEffect(() => {
    if (!isClient) return;
    let jwt = null;
    try {
      jwt = localStorage.getItem("access_token");
    } catch {}
    if (!jwt) return;
    const fetchProfile = async () => {
      try {
        // Usar el authService para obtener el perfil
        const dataRaw = await authService.getCurrentProfile(jwt);
        const data = dataRaw as Record<string, any>;
        // --- Precarga debug id ---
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
        } else if (typeof data.social_networks === "object" && data.social_networks !== null) {
          // fallback por si algún backend devuelve objeto
          socialMedia = {
            facebook: data.social_networks.facebook || "",
            instagram: data.social_networks.instagram || "",
            twitter: data.social_networks.twitter || "",
          };
        }
        setProfile((prev) => ({
          ...prev,
          name: data.name || "",
          email: data.email || "",
          phone: data.contact_phone || "",
          description: data.description || "",
          website: data.website || "",
          address: data.formatted_address || data.address || "",
          coordinates: (typeof data.latitude === "number" && typeof data.longitude === "number")
            ? { lat: data.latitude, lng: data.longitude }
            : { lat: -34.6037, lng: -58.3816 }, // 🏷️ MAQUETADO (default location - Obelisco)
          // El backend ya devuelve el type en español, solo asignar directo
          type: data.type || "",
          socialMedia,
        }));
        // --- Precarga debug id ---
        const estId = Number(data.id);
        if (estId && !isNaN(estId) && estId > 0) {
          // --- Precargar horarios ---
          try {
            const horariosData: Record<string, any> = await establishmentService.getOpeningHours(data.id);
            // Mapear respuesta a estructura de profile.horarios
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
                // Normalizar a HH:mm (puede venir con segundos y Z)
                const inicio = open.length >= 5 ? open.slice(0,5) : "";
                const fin = close.length >= 5 ? close.slice(0,5) : "";
                // Agrupar bloques con mismo horario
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
          // --- Precargar imágenes del service (usando endpoints correctos) ---
          try {
            const imagesList = await establishmentMediaService.getImages(estId);
            const photoFiles: File[] = [];
            for (const img of imagesList) {
              try {
                const url = establishmentMediaService.getImageFileUrl(estId, img.id);
                const fileRes = await fetch(url, {
                  headers: { Authorization: `Bearer ${jwt}` },
                });
                if (fileRes.ok) {
                  const blob = await fileRes.blob();
                  const file = new File([blob], img.original_filename || `foto-${img.id}.jpg`, { type: img.mime_type || blob.type });
                  photoFiles.push(file);
                } else {
                  console.warn(`[precarga-fotos] Error HTTP al descargar imagen`, fileRes.status, fileRes.statusText);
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
            console.error('[precarga-fotos] Error al precargar imágenes (mediaService):', e);
          }
          // --- Precargar videos del service (usando endpoints correctos) ---
          try {
            const videosList = await establishmentMediaService.getVideos(estId);
            const videoFiles: File[] = [];
            for (const vid of videosList) {
              try {
                const url = establishmentMediaService.getVideoFileUrl(estId, vid.id);
                const fileRes = await fetch(url, {
                  headers: { Authorization: `Bearer ${jwt}` },
                });
                if (fileRes.ok) {
                  const blob = await fileRes.blob();
                  const file = new File([blob], vid.original_filename || `video-${vid.id}.mp4`, { type: vid.mime_type || blob.type });
                  videoFiles.push(file);
                } else {
                  console.warn(`[precarga-videos] Error HTTP al descargar video`, fileRes.status, fileRes.statusText);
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
            console.error('[precarga-videos] Error al precargar videos (mediaService):', e);
          }
        }
        // Log después de precargar datos
        try {
          const jwtAfter = localStorage.getItem("access_token");
        } catch {}
      } catch (e) {
        console.error("[fetchProfile] Error general en precarga:", e);
      }
    };
    fetchProfile();
  }, [isClient]);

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

  const handleInputChange = (field: string, value: string) => {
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
      // Mostrar toast de error
      if (typeof window !== 'undefined') {
        const toast = document.createElement('div');
        toast.innerText = 'Corrige los enlaces inválidos antes de guardar.';
        toast.style.position = 'fixed';
        toast.style.top = '32px';
        toast.style.right = '32px';
        toast.style.zIndex = '9999';
        toast.style.background = 'linear-gradient(90deg, #ef4444 0%, #f59e42 100%)'; // rojo a naranja
        toast.style.color = '#fff';
        toast.style.fontWeight = 'bold';
        toast.style.fontSize = '1.1rem';
        toast.style.padding = '16px 32px';
        toast.style.borderRadius = '12px';
        toast.style.boxShadow = '0 4px 24px 0 rgba(0,0,0,0.10)';
        toast.style.transition = 'opacity 0.3s';
        toast.style.opacity = '1';
        document.body.appendChild(toast);
        setTimeout(() => {
          toast.style.opacity = '0';
          setTimeout(() => document.body.removeChild(toast), 400);
        }, 2200);
      }
      return;
    }
    if (!isClient) {
      setErrorMessage("La aplicación aún se está inicializando. Intenta de nuevo en un momento.");
      return;
    }
    // Bloquear guardado si hay links inválidos
    if (Object.values(linkErrors).some((err) => err)) {
      if (typeof window !== 'undefined') {
        const toast = document.createElement('div');
        toast.innerText = 'Corrige los links inválidos antes de guardar.';
        toast.style.position = 'fixed';
        toast.style.top = '32px';
        toast.style.right = '32px';
        toast.style.zIndex = '9999';
        toast.style.background = 'linear-gradient(90deg, #ef4444 0%, #818cf8 100%)'; // rojo a violeta
        toast.style.color = '#fff';
        toast.style.fontWeight = 'bold';
        toast.style.fontSize = '1.1rem';
        toast.style.padding = '16px 32px';
        toast.style.borderRadius = '12px';
        toast.style.boxShadow = '0 4px 24px 0 rgba(0,0,0,0.10)';
        toast.style.transition = 'opacity 0.3s';
        toast.style.opacity = '1';
        document.body.appendChild(toast);
        setTimeout(() => {
          toast.style.opacity = '0';
          setTimeout(() => document.body.removeChild(toast), 400);
        }, 2200);
      }
      return;
    }
    setHasChanges(false);
    setSuccessMessage(null);
    setErrorMessage(null);

    let jwt = null;
    try {
      jwt = localStorage.getItem("access_token");
    } catch (e) {
      console.error("[handleSave] Error accediendo a localStorage:", e);
    }
    if (!jwt) {
      setErrorMessage("No hay sesión activa");
      return;
    }
    // Obtener el id del establecimiento como number
    let establishmentId: number | null = null;
    try {
      // Usar el servicio centralizado para obtener el usuario actual
      const user = await authService.getCurrentProfile(jwt) as { id: number };
      establishmentId = Number(user.id);
    } catch (e) {
      console.error("[handleSave] Error obteniendo perfil actual:", e);
    }
    if (!establishmentId || isNaN(establishmentId)) {
      setErrorMessage("No se pudo obtener el ID del establecimiento");
      return;
    }
    // Construir payload SOLO con campos con datos
    const payload: Record<string, any> = {};
    if (profile.phone) payload.contact_phone = profile.phone;
    if (profile.email) payload.contact_email = profile.email;
    if (profile.name) payload.name = profile.name;
    if (profile.website) payload.website = profile.website;
    if (profile.description) payload.description = profile.description;
    // Validar y mapear type
    const tiposValidos = ['Actividad', 'Restaurante', 'Hospedaje'];
    if (tiposValidos.includes(profile.type)) payload.type = profile.type;
    // Social networks solo si hay alguna
    const social_networks: string[] = [];
    if (profile.socialMedia.facebook) social_networks.push(profile.socialMedia.facebook);
    if (profile.socialMedia.instagram) social_networks.push(profile.socialMedia.instagram);
    if (profile.socialMedia.twitter) social_networks.push(profile.socialMedia.twitter);
    if (social_networks.length > 0) payload.social_networks = social_networks;
    try {
      await establishmentService.updateEstablishment(establishmentId, payload, jwt);
    } catch (e) {
      console.error("[handleSave] Error en updateEstablishment:", e);
      setErrorMessage("Error al guardar el perfil");
      return;
    }
    // Guardar ubicación SIEMPRE al guardar cambios, solo con address y coordenadas
    const locationPayload: Record<string, any> = {};
    if (profile.address) locationPayload.formatted_address = profile.address;
    if (profile.coordinates && typeof profile.coordinates.lat === 'number') locationPayload.latitude = profile.coordinates.lat;
    if (profile.coordinates && typeof profile.coordinates.lng === 'number') locationPayload.longitude = profile.coordinates.lng;
    try {
      await establishmentService.updateEstablishmentLocation(establishmentId, locationPayload, jwt);
    } catch (e) {
      console.error("[handleSave] Error al actualizar ubicación:", e);
      setErrorMessage("Error al guardar la ubicación del establecimiento");
      return;
    }
    // Guardar imágenes: borrar todas y subir las nuevas
    try {
      await establishmentMediaService.deleteAllImages(establishmentId, jwt);
      if (profile.media.photos.length > 0) {
        await establishmentMediaService.uploadImages(establishmentId, profile.media.photos, jwt);
      }
    } catch (e) {
      console.error("[handleSave] Error al actualizar imágenes:", e);
      setErrorMessage("Error al guardar las imágenes del establecimiento");
      return;
    }
    // Guardar videos: borrar todos y subir los nuevos
    try {
      await establishmentMediaService.deleteAllVideos(establishmentId, jwt);
      if (profile.media.videos.length > 0) {
        await establishmentMediaService.uploadVideos(establishmentId, profile.media.videos, jwt);
      }
    } catch (e) {
      console.error("[handleSave] Error al actualizar videos:", e);
      setErrorMessage("Error al guardar los videos del establecimiento");
      return;
    }
    // Guardar horarios de apertura
    if (!establishmentId || isNaN(establishmentId) || establishmentId <= 0) {
      setErrorMessage("No se pudo obtener el ID del establecimiento para guardar los horarios de apertura.");
      return;
    }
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
      const fullPayload = { establishment_id: establishmentId, ...horariosPayload };
      try {
        await establishmentService.updateOpeningHours(establishmentId, horariosPayload);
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
            return;
          }
        } else {
          setErrorMessage("Error al guardar los horarios de apertura: " + (msg || ""));
          return;
        }
      }
    } catch (e: any) {
      setErrorMessage("Error al guardar los horarios de apertura: " + (e?.response?.data?.detail || e?.message || ""));
      return;
    }
    
    // Mostrar mensaje de éxito
    setSuccessMessage("¡Perfil guardado exitosamente!");
    
    // Scroll to top para ver el mensaje
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const handleDiscard = () => {
    if (hasChanges) {
      setProfile({
        name: "",
        type: "",
        description: "",
        phone: "",
        email: "",
        website: "",
        address: "",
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
        horarios: [],
      });
      setHasChanges(false);
      setErrorMessage("Cambios descartados");
    }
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
                <Label htmlFor="description">Descripción</Label>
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
                <p className="text-sm text-muted-foreground">Cómo pueden contactarte los clientes</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="phone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  Teléfono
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
                  Correo electrónico
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={profile.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  placeholder="info@turestaurante.com"
                  className="mt-1.5"
                />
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
                <h2 className="text-xl font-semibold text-foreground">Ubicación</h2>
                <p className="text-sm text-muted-foreground">Indicá la dirección de tu establecimiento</p>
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
                  addressInput={profile.address}
                  addressInputActive={addressInputActive}
                  onAddressInputActiveChange={setAddressInputActive}
                />
              </div>
              <p className="text-xs text-muted-foreground">Hacé click en el mapa para actualizar la ubicación</p>
            </div>
          </Card>

          {/* Media Gallery */}
          <Card className="border-border bg-card p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-100 dark:bg-fuchsia-900 border border-border shadow">
                <Upload className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Fotos y videos</h2>
                <p className="text-sm text-muted-foreground">Subí imágenes y videos de tu establecimiento</p>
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
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Action Buttons */}
          <Card className="sticky top-4 border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-foreground">Acciones</h3>
            <div className="space-y-3">
              <Button
                onClick={handleSave}
                disabled={!hasChanges || !isProfileValid}
                className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary-hover"
              >
                <Save className="h-4 w-4 text-primary" />
                Guardar cambios
              </Button>
              <Button
                onClick={handleDiscard}
                disabled={!hasChanges}
                variant="outline"
                className="w-full gap-2 bg-transparent"
              >
                <XCircle className="h-4 w-4 text-destructive" />
                Descartar cambios
              </Button>
            </div>
            {hasChanges && <p className="mt-4 text-xs text-muted-foreground">Tienes cambios sin guardar</p>}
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
