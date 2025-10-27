"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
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

interface BusinessProfile {
  name: string
  type: string
  description: string
  phone: string
  email: string
  website: string
  address: string
  coordinates: { lat: number; lng: number }
  socialMedia: {
    facebook: string
    instagram: string
    twitter: string
  }
  media: {
    photos: File[]
    videos: File[]
  }
  horarios: Array<{
    dias: string[] // Ej: ["Lunes", "Martes"]
    inicio: string // "08:00"
    fin: string // "16:00"
  }>
}

export default function BusinessProfileEditor() {
  const [showPreview, setShowPreview] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [addressInputActive, setAddressInputActive] = useState(false)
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

  // Validación para habilitar el botón de guardar cambios
  const isProfileValid =
    profile.name.trim().length > 0 &&
    profile.type.trim().length > 0 &&
    profile.description.trim().length > 0 &&
    (profile.phone.trim().length > 0 || profile.email.trim().length > 0) &&
    profile.address.trim().length > 0 &&
    (profile.coordinates.lat !== 0 || profile.coordinates.lng !== 0) &&
    (profile.media.photos.length > 0 || profile.media.videos.length > 0)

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

  const handleSave = () => {
    console.log("[v0] Saving profile:", profile)
    setHasChanges(false)
    // Simulate save
    alert("Perfil guardado exitosamente!")
  }

  const handleDiscard = () => {
    if (hasChanges && confirm("¿Estás seguro de que deseas descartar los cambios?")) {
      // Reset to original state
      setHasChanges(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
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
                    <SelectItem value="restaurant">Restaurante</SelectItem>
                    <SelectItem value="lodging">Hospedaje</SelectItem>
                    <SelectItem value="activity">Actividad</SelectItem>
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
              </div>

              <div>
                <Label className="flex items-center gap-2 mb-1">
                  <span className="h-4 w-4 text-muted-foreground">🕒</span>
                  Horarios de atención
                </Label>
                <div className="flex flex-col gap-4">
                  {profile.horarios.map((horario, idx) => (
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
                  <div className="flex items-center gap-2">
                    <Instagram className="h-5 w-5 text-pink-500" />
                    <Input
                      value={profile.socialMedia.instagram}
                      onChange={(e) => handleSocialMediaChange("instagram", e.target.value)}
                      placeholder="@tunegocio"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Twitter className="h-5 w-5 text-sky-400" />
                    <Input
                      value={profile.socialMedia.twitter}
                      onChange={(e) => handleSocialMediaChange("twitter", e.target.value)}
                      placeholder="@tunegocio"
                    />
                  </div>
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
  )
}
