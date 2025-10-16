"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { useBooking } from "@/contexts/booking-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AtSign, Lock, Eye, EyeOff } from "lucide-react"

export default function RegistrationForm() {
  const router = useRouter()
  const { register } = useAuth()
  const { selectedActivity } = useBooking()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [surname, setSurname] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)

    const result = await register(email, password, name, surname)

    if (result.success) {
      setSuccess(true)
      setTimeout(() => {
        if (selectedActivity) {
          router.push(`/booking/date/${selectedActivity.id}`)
        } else {
          router.push("/")
        }
      }, 1000)
    } else {
      setError(result.error || "Error al crear cuenta")
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Email */}
      <div className="space-y-2">
        <Label htmlFor="email" className="text-foreground">
          Correo electrónico *
        </Label>
        <div className="relative">
          <AtSign className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-12 pl-10 lg:h-14"
            placeholder="tu@email.com"
          />
        </div>
      </div>

      {/* Password */}
      <div className="space-y-2">
        <Label htmlFor="password" className="text-foreground">
          Contraseña *
        </Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="h-12 pl-10 pr-10 lg:h-14"
            placeholder="••••••••"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">Mínimo 8 caracteres, 1 número, 1 carácter especial</p>
      </div>

      {/* Name and Surname */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name" className="text-foreground">
            Nombre
          </Label>
          <Input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-12 lg:h-14"
            placeholder="Juan"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="surname" className="text-foreground">
            Apellido
          </Label>
          <Input
            id="surname"
            type="text"
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
            className="h-12 lg:h-14"
            placeholder="Pérez"
          />
        </div>
      </div>

      {error && <div className="rounded-md bg-destructive-muted p-3 text-sm text-destructive">{error}</div>}

      {success && (
        <div className="rounded-md bg-success-muted p-3 text-sm text-success">Cuenta creada exitosamente</div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        className="h-12 w-full rounded-md bg-primary text-base font-semibold text-primary-foreground hover:bg-primary-hover lg:h-14 lg:text-lg"
      >
        Crear Cuenta
      </Button>
    </form>
  )
}
