"use client"

import type { Activity } from "@/lib/activities-data"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { useBooking } from "@/contexts/booking-context"
import { 
  ArrowLeft, 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  Users, 
  Calendar,
  Star,
  Heart,
  Share2,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Award,
  TrendingUp,
  Shield,
  Zap,
  DollarSign
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"

interface ActivityDetailsProps {
  activity: Activity
}

export default function ActivityDetails({ activity }: ActivityDetailsProps) {
  const router = useRouter()
  const { isLoggedIn } = useAuth()
  const { setSelectedActivity } = useBooking()
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [isLightboxOpen, setIsLightboxOpen] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)

  const handleReserve = () => {
    setSelectedActivity(activity)

    if (isLoggedIn) {
      router.push(`/booking/date/${activity.id}`)
    } else {
      router.push("/register")
    }
  }

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: activity.name,
        text: activity.description,
        url: window.location.href,
      })
    }
  }

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % allMedia.length)
  }

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + allMedia.length) % allMedia.length)
  }

  const allMedia = [...(activity.media?.photos || [activity.image]), ...(activity.media?.videos || [])]

  // Características destacadas
  const highlights = [
    { icon: Users, label: "Grupos pequeños", value: "Máx. 12 personas" },
    { icon: Clock, label: "Duración flexible", value: activity.schedule },
    { icon: Award, label: "Mejor valorado", value: `${activity.rating}★` },
  ]

  return (
    <main className="min-h-screen bg-background">
      {/* Lightbox para imágenes */}
      {isLightboxOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm">
          <button
            onClick={() => setIsLightboxOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition-all hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
          
          <button
            onClick={prevImage}
            className="absolute left-4 rounded-full bg-white/10 p-3 text-white transition-all hover:bg-white/20"
          >
            <ChevronLeft className="h-8 w-8" />
          </button>
          
          <div className="relative h-[80vh] w-[90vw]">
            <Image
              src={allMedia[currentImageIndex] || "/placeholder.svg"}
              alt={activity.name}
              fill
              className="object-contain"
            />
          </div>
          
          <button
            onClick={nextImage}
            className="absolute right-4 rounded-full bg-white/10 p-3 text-white transition-all hover:bg-white/20"
          >
            <ChevronRight className="h-8 w-8" />
          </button>
          
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white">
            {currentImageIndex + 1} / {allMedia.length}
          </div>
        </div>
      )}

      {/* Mobile Layout */}
      <div className="lg:hidden">
        {/* Header con botones flotantes */}
        <div className="relative">
          <div className="relative h-[400px] w-full">
            <Image
              src={allMedia[currentImageIndex] || "/placeholder.svg"}
              alt={activity.name}
              fill
              className="object-cover"
              onClick={() => setIsLightboxOpen(true)}
            />
            
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70" />
            
            {/* Top actions */}
            <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
              <button
                onClick={() => router.back()}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-foreground backdrop-blur-sm transition-all hover:bg-white"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              
              <div className="flex gap-2">
                <button
                  onClick={() => setIsFavorite(!isFavorite)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm transition-all ${
                    isFavorite ? "bg-red-500 text-white" : "bg-white/90 text-foreground hover:bg-white"
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isFavorite ? "fill-current" : ""}`} />
                </button>
                
                <button
                  onClick={handleShare}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-foreground backdrop-blur-sm transition-all hover:bg-white"
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </div>
            </div>
            
            {/* Trending Badge */}
            {activity.trending && (
              <div className="absolute right-4 top-20 flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-pink-500 px-4 py-2 font-bold text-white shadow-lg">
                <TrendingUp className="h-4 w-4" />
                TRENDING
              </div>
            )}
            
            {/* Navigation arrows */}
            {allMedia.length > 1 && (
              <>
                <button
                  onClick={prevImage}
                  className="absolute left-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground backdrop-blur-sm transition-all hover:bg-white"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                
                <button
                  onClick={nextImage}
                  className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground backdrop-blur-sm transition-all hover:bg-white"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
            
            {/* Image counter */}
            <div className="absolute bottom-4 right-4 rounded-full bg-black/70 px-3 py-1 text-sm text-white backdrop-blur-sm">
              {currentImageIndex + 1} / {allMedia.length}
            </div>
          </div>

          {/* Thumbnail gallery */}
          {allMedia.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-4">
              {allMedia.map((media, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentImageIndex(index)}
                  className={`relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                    currentImageIndex === index ? "border-primary scale-105 shadow-lg" : "border-border opacity-60"
                  }`}
                >
                  <Image src={media || "/placeholder.svg"} alt={`Media ${index + 1}`} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-6">
          {/* Title section */}
          <div className="mb-6">
            <h1 className="mb-3 text-3xl font-bold text-foreground">{activity.name}</h1>

            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-yellow-50 px-3 py-2">
                <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                <span className="text-lg font-bold text-foreground">{activity.rating}</span>
                <span className="text-sm text-muted-foreground">({activity.reviews})</span>
              </div>
              
              <Badge variant="secondary" className="px-3 py-1.5 text-sm font-medium">
                {activity.type}
              </Badge>
              
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <TrendingUp className="h-4 w-4" />
                <span>Muy popular</span>
              </div>
            </div>
          </div>

          {/* Price highlight */}
          <div className="mb-6 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 p-6">
            <div className="mb-2 flex items-baseline gap-2">
              <span className="text-4xl font-bold text-primary">${activity.price.toLocaleString()}</span>
              <span className="text-muted-foreground">por persona</span>
            </div>
            <p className="text-sm text-muted-foreground">✨ Mejor precio garantizado</p>
          </div>

          {/* Quick highlights */}
          <div className="mb-8 grid grid-cols-2 gap-3">
            {highlights.map((highlight, index) => (
              <div
                key={index}
                className="flex flex-col items-center rounded-xl border border-border bg-card p-4 text-center transition-all hover:shadow-md"
              >
                <highlight.icon className="mb-2 h-6 w-6 text-primary" />
                <span className="mb-1 text-xs font-medium text-muted-foreground">{highlight.label}</span>
                <span className="text-sm font-semibold text-foreground">{highlight.value}</span>
              </div>
            ))}
          </div>

          {/* Description */}
          <div className="mb-8">
            <h2 className="mb-3 flex items-center gap-2 text-2xl font-bold text-foreground">
              <Zap className="h-6 w-6 text-primary" />
              Descripción
            </h2>
            <p className="leading-relaxed text-muted-foreground">{activity.description}</p>
          </div>

          {/* What's included */}
          <div className="mb-8">
            <h2 className="mb-4 text-2xl font-bold text-foreground">¿Qué incluye?</h2>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Guía profesional</p>
                  <p className="text-sm text-muted-foreground">Expertos locales certificados</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Equipo necesario</p>
                  <p className="text-sm text-muted-foreground">Todo el material incluido</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Seguro de accidentes</p>
                  <p className="text-sm text-muted-foreground">Cobertura completa durante la actividad</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Fotografías profesionales</p>
                  <p className="text-sm text-muted-foreground">Recuerdos de tu experiencia</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Transporte (si aplica)</p>
                  <p className="text-sm text-muted-foreground">Desde puntos de encuentro designados</p>
                </div>
              </div>
            </div>
          </div>

          {/* Schedule */}
          <div className="mb-8">
            <h2 className="mb-3 flex items-center gap-2 text-2xl font-bold text-foreground">
              <Clock className="h-6 w-6 text-primary" />
              Horarios
            </h2>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-lg text-foreground">{activity.schedule}</p>
            </div>
          </div>

          {/* Location */}
          <div className="mb-8">
            <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold text-foreground">
              <MapPin className="h-6 w-6 text-primary" />
              Ubicación
            </h2>
            
            {/* Map placeholder */}
            <div className="mb-4 h-64 overflow-hidden rounded-xl border border-border bg-gradient-to-br from-blue-50 to-green-50">
              <div className="flex h-full items-center justify-center">
                <div className="text-center">
                  <MapPin className="mx-auto mb-2 h-12 w-12 text-primary" />
                  <p className="font-medium text-muted-foreground">Mapa interactivo</p>
                </div>
              </div>
            </div>
            
            <div className="space-y-4 rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
                <div>
                  <p className="font-medium text-foreground">{activity.location.address}</p>
                  <p className="text-sm text-muted-foreground">
                    {activity.location.neighborhood}, {activity.location.city}
                  </p>
                  {activity.location.reference && (
                    <p className="mt-1 text-sm italic text-muted-foreground">📍 {activity.location.reference}</p>
                  )}
                </div>
              </div>

              {activity.location.phone && (
                <div className="flex items-center gap-3 border-t border-border pt-4">
                  <Phone className="h-5 w-5 text-primary" />
                  <a href={`tel:${activity.location.phone}`} className="font-medium text-foreground hover:text-primary">
                    {activity.location.phone}
                  </a>
                </div>
              )}

              {activity.location.email && (
                <div className="flex items-center gap-3 border-t border-border pt-4">
                  <Mail className="h-5 w-5 text-primary" />
                  <a href={`mailto:${activity.location.email}`} className="font-medium text-foreground hover:text-primary">
                    {activity.location.email}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Reviews */}
          {activity.reviewsList && activity.reviewsList.length > 0 && (
            <div className="mb-8">
              <h2 className="mb-4 text-2xl font-bold text-foreground">Reseñas</h2>

              <div className="mb-6 rounded-xl bg-gradient-to-br from-yellow-50 to-orange-50 p-6">
                <div className="mb-3 flex items-center gap-3">
                  <span className="text-5xl font-bold text-foreground">{activity.rating}</span>
                  <div>
                    <div className="flex gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`h-5 w-5 ${
                            i < Math.floor(activity.rating)
                              ? "fill-yellow-400 text-yellow-400"
                              : "text-gray-300"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-muted-foreground">{activity.reviews} opiniones</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {activity.reviewsList.slice(0, 3).map((review, index) => (
                  <div key={index} className="rounded-xl border border-border bg-card p-5 transition-all hover:shadow-md">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                          {review.userName.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{review.userName}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(review.date), { addSuffix: true, locale: es })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 rounded-lg bg-yellow-50 px-2 py-1">
                        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                        <span className="font-semibold text-foreground">{review.rating}</span>
                      </div>
                    </div>

                    {review.title && <h3 className="mb-2 font-medium text-foreground">{review.title}</h3>}
                    <p className="leading-relaxed text-muted-foreground">{review.text}</p>
                  </div>
                ))}
              </div>

              {activity.reviewsList.length > 3 && (
                <Button variant="outline" className="mt-6 w-full">
                  Ver todas las reseñas ({activity.reviewsList.length})
                </Button>
              )}
            </div>
          )}

          {/* Sticky bottom CTA */}
          <div className="fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 p-4 backdrop-blur-sm lg:hidden">
            <Button
              onClick={handleReserve}
              className="h-14 w-full rounded-xl bg-gradient-to-r from-primary to-primary-hover text-lg font-bold text-primary-foreground shadow-lg transition-all hover:shadow-xl"
            >
              Reservar ahora
            </Button>
          </div>
          
          {/* Spacer for fixed button */}
          <div className="h-20" />
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden lg:block">
        <div className="mx-auto max-w-7xl px-8 py-8">
          {/* Header with back button and actions */}
          <div className="mb-8 flex items-center justify-between">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-foreground transition-all hover:text-primary"
            >
              <ArrowLeft className="h-5 w-5" />
              <span className="font-medium">Volver a resultados</span>
            </button>
            
            <div className="flex gap-3">
              <button
                onClick={() => setIsFavorite(!isFavorite)}
                className={`flex items-center gap-2 rounded-lg border px-4 py-2 transition-all ${
                  isFavorite
                    ? "border-red-500 bg-red-50 text-red-600 hover:bg-red-100"
                    : "border-border bg-background hover:bg-accent"
                }`}
              >
                <Heart className={`h-5 w-5 ${isFavorite ? "fill-current" : ""}`} />
                <span className="font-medium">{isFavorite ? "Guardado" : "Guardar"}</span>
              </button>
              
              <button
                onClick={handleShare}
                className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 transition-all hover:bg-accent"
              >
                <Share2 className="h-5 w-5" />
                <span className="font-medium">Compartir</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_400px] gap-8">
            {/* Left Column - Main Content */}
            <div>
              {/* Title and quick info */}
              <div className="mb-6">
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <h1 className="mb-3 text-4xl font-bold text-foreground">{activity.name}</h1>
                    
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2 rounded-lg bg-yellow-50 px-3 py-2">
                        <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                        <span className="text-lg font-bold text-foreground">{activity.rating}</span>
                        <span className="text-muted-foreground">({activity.reviews} opiniones)</span>
                      </div>
                      
                      <Badge variant="secondary" className="px-4 py-2 text-base">
                        {activity.type}
                      </Badge>
                      
                      {activity.trending && (
                        <Badge className="bg-gradient-to-r from-orange-500 to-pink-500 px-4 py-2 text-base text-white">
                          <TrendingUp className="mr-2 h-4 w-4" />
                          Trending
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Image Gallery */}
              <div className="mb-8">
                <div className="relative mb-4 h-[500px] overflow-hidden rounded-2xl">
                  <Image
                    src={allMedia[currentImageIndex] || "/placeholder.svg"}
                    alt={activity.name}
                    fill
                    className="cursor-pointer object-cover transition-transform hover:scale-105"
                    onClick={() => setIsLightboxOpen(true)}
                  />
                  
                  {/* Navigation arrows */}
                  {allMedia.length > 1 && (
                    <>
                      <button
                        onClick={prevImage}
                        className="absolute left-4 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground backdrop-blur-sm transition-all hover:bg-white hover:shadow-lg"
                      >
                        <ChevronLeft className="h-6 w-6" />
                      </button>
                      
                      <button
                        onClick={nextImage}
                        className="absolute right-4 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground backdrop-blur-sm transition-all hover:bg-white hover:shadow-lg"
                      >
                        <ChevronRight className="h-6 w-6" />
                      </button>
                    </>
                  )}
                  
                  {/* Image counter */}
                  <div className="absolute bottom-4 right-4 rounded-full bg-black/70 px-4 py-2 text-white backdrop-blur-sm">
                    {currentImageIndex + 1} / {allMedia.length}
                  </div>
                </div>

                {/* Thumbnail gallery */}
                {allMedia.length > 1 && (
                  <div className="grid grid-cols-6 gap-3">
                    {allMedia.slice(0, 6).map((media, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentImageIndex(index)}
                        className={`relative h-24 overflow-hidden rounded-lg border-2 transition-all ${
                          currentImageIndex === index
                            ? "scale-105 border-primary shadow-lg"
                            : "border-border opacity-60 hover:opacity-100"
                        }`}
                      >
                        <Image
                          src={media || "/placeholder.svg"}
                          alt={`Media ${index + 1}`}
                          fill
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick highlights */}
              <div className="mb-8 grid grid-cols-4 gap-4">
                {highlights.map((highlight, index) => (
                  <div
                    key={index}
                    className="flex flex-col items-center rounded-xl border border-border bg-card p-6 text-center transition-all hover:shadow-lg"
                  >
                    <highlight.icon className="mb-3 h-8 w-8 text-primary" />
                    <span className="mb-1 text-sm font-medium text-muted-foreground">{highlight.label}</span>
                    <span className="font-semibold text-foreground">{highlight.value}</span>
                  </div>
                ))}
              </div>

              {/* Description */}
              <div className="mb-8">
                <h2 className="mb-4 flex items-center gap-2 text-3xl font-bold text-foreground">
                  <Zap className="h-7 w-7 text-primary" />
                  Sobre esta experiencia
                </h2>
                <p className="text-lg leading-relaxed text-muted-foreground">{activity.description}</p>
              </div>

              {/* What's included */}
              <div className="mb-8 rounded-2xl border border-border bg-gradient-to-br from-green-50/50 to-blue-50/50 p-8">
                <h2 className="mb-6 text-2xl font-bold text-foreground">✨ Qué incluye esta actividad</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-500">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Guía profesional certificado</p>
                      <p className="text-sm text-muted-foreground">Expertos locales con años de experiencia</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-500">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Todo el equipo necesario</p>
                      <p className="text-sm text-muted-foreground">Material de última generación incluido</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-500">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Seguro de accidentes</p>
                      <p className="text-sm text-muted-foreground">Cobertura completa durante la actividad</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-500">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Fotografías profesionales</p>
                      <p className="text-sm text-muted-foreground">Recuerdos de tu experiencia</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-500">
                      <Check className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Transporte (si aplica)</p>
                      <p className="text-sm text-muted-foreground">Desde puntos de encuentro designados</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Schedule */}
              <div className="mb-8">
                <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold text-foreground">
                  <Clock className="h-6 w-6 text-primary" />
                  Horarios disponibles
                </h2>
                <div className="rounded-xl border border-border bg-card p-6">
                  <p className="text-lg text-foreground">{activity.schedule}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    📅 Consulta disponibilidad en el calendario al reservar
                  </p>
                </div>
              </div>

              {/* Location */}
              <div className="mb-8">
                <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold text-foreground">
                  <MapPin className="h-6 w-6 text-primary" />
                  Punto de encuentro
                </h2>
                
                {/* Map placeholder */}
                <div className="mb-6 h-96 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-blue-50 to-green-50 shadow-lg">
                  <div className="flex h-full items-center justify-center">
                    <div className="text-center">
                      <MapPin className="mx-auto mb-3 h-16 w-16 text-primary" />
                      <p className="text-lg font-medium text-foreground">Mapa interactivo</p>
                      <p className="text-sm text-muted-foreground">Vista previa del punto de encuentro</p>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4 rounded-xl border border-border bg-card p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <MapPin className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-foreground">{activity.location.address}</p>
                      <p className="text-muted-foreground">
                        {activity.location.neighborhood}, {activity.location.city}
                      </p>
                      {activity.location.reference && (
                        <p className="mt-2 rounded-lg bg-blue-50 p-3 text-sm italic text-foreground">
                          📍 Referencia: {activity.location.reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {(activity.location.phone || activity.location.email) && (
                    <div className="border-t border-border pt-4">
                      <p className="mb-3 font-semibold text-foreground">Información de contacto</p>
                      <div className="space-y-3">
                        {activity.location.phone && (
                          <div className="flex items-center gap-3">
                            <Phone className="h-5 w-5 text-primary" />
                            <a
                              href={`tel:${activity.location.phone}`}
                              className="text-foreground transition-colors hover:text-primary"
                            >
                              {activity.location.phone}
                            </a>
                          </div>
                        )}

                        {activity.location.email && (
                          <div className="flex items-center gap-3">
                            <Mail className="h-5 w-5 text-primary" />
                            <a
                              href={`mailto:${activity.location.email}`}
                              className="text-foreground transition-colors hover:text-primary"
                            >
                              {activity.location.email}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Reviews */}
              {activity.reviewsList && activity.reviewsList.length > 0 && (
                <div className="mb-8">
                  <h2 className="mb-6 text-3xl font-bold text-foreground">⭐ Opiniones de viajeros</h2>

                  <div className="mb-8 rounded-2xl bg-gradient-to-br from-yellow-50 to-orange-50 p-8">
                    <div className="flex items-center gap-6">
                      <div>
                        <div className="mb-2 text-6xl font-bold text-foreground">{activity.rating}</div>
                        <div className="flex gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`h-6 w-6 ${
                                i < Math.floor(activity.rating)
                                  ? "fill-yellow-400 text-yellow-400"
                                  : "text-gray-300"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      
                      <div className="border-l border-orange-200 pl-6">
                        <p className="mb-1 text-3xl font-bold text-foreground">{activity.reviews}</p>
                        <p className="text-muted-foreground">opiniones verificadas</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {activity.reviewsList.slice(0, 5).map((review, index) => (
                      <div
                        key={index}
                        className="rounded-2xl border border-border bg-card p-6 transition-all hover:shadow-lg"
                      >
                        <div className="mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-hover font-bold text-white">
                              {review.userName.charAt(0)}
                            </div>
                            <div>
                              <p className="font-semibold text-foreground">{review.userName}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatDistanceToNow(new Date(review.date), { addSuffix: true, locale: es })}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 rounded-lg bg-yellow-50 px-3 py-2">
                            <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                            <span className="text-lg font-bold text-foreground">{review.rating}</span>
                          </div>
                        </div>

                        {review.title && (
                          <h3 className="mb-2 text-lg font-semibold text-foreground">{review.title}</h3>
                        )}
                        <p className="leading-relaxed text-muted-foreground">{review.text}</p>
                      </div>
                    ))}
                  </div>

                  {activity.reviewsList.length > 5 && (
                    <Button variant="outline" className="mt-6 w-full py-6 text-base">
                      Ver todas las {activity.reviewsList.length} reseñas
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Right Column - Booking Card (Sticky) */}
            <div className="relative">
              <div className="sticky top-8 rounded-2xl border border-border bg-card p-8 shadow-2xl">
                {/* Price */}
                <div className="mb-6 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 p-6">
                  <div className="mb-2 flex items-baseline gap-2">
                    <DollarSign className="h-8 w-8 text-primary" />
                    <span className="text-5xl font-bold text-primary">${activity.price.toLocaleString()}</span>
                  </div>
                  <p className="text-muted-foreground">por persona</p>
                  <div className="mt-3 flex items-center gap-2 text-sm text-green-600">
                    <Check className="h-4 w-4" />
                    <span className="font-medium">Mejor precio garantizado</span>
                  </div>
                </div>

                {/* Quick stats */}
                <div className="mb-6 space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-background p-3">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                      <span>Valoración</span>
                    </div>
                    <span className="font-bold text-foreground">{activity.rating} / 5</span>
                  </div>
                  
                  <div className="flex items-center justify-between rounded-lg bg-background p-3">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-5 w-5" />
                      <span>Grupo máximo</span>
                    </div>
                    <span className="font-bold text-foreground">12 personas</span>
                  </div>
                  
                  <div className="flex items-center justify-between rounded-lg bg-background p-3">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-5 w-5" />
                      <span>Disponibilidad</span>
                    </div>
                    <span className="font-bold text-green-600">Alta</span>
                  </div>
                </div>

                {/* CTA Button */}
                <Button
                  onClick={handleReserve}
                  className="mb-4 h-16 w-full rounded-xl bg-gradient-to-r from-primary to-primary-hover text-lg font-bold text-primary-foreground shadow-lg transition-all hover:shadow-xl hover:scale-105"
                >
                  Reservar ahora
                </Button>

                <p className="mb-6 text-center text-sm text-muted-foreground">
                  ⚡ Reserva al instante - Confirmación inmediata
                </p>

                {/* Benefits */}
                <div className="space-y-3 border-t border-border pt-6">
                </div>

                {/* Trust badges */}
                <div className="mt-6 flex items-center justify-center gap-4 border-t border-border pt-6">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-primary" />
                    <span className="text-xs text-muted-foreground">Pago seguro</span>
                  </div>
                  <div className="h-4 w-px bg-border" />
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-primary" />
                    <span className="text-xs text-muted-foreground">Verificado</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
