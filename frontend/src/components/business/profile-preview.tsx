"use client";
import { Card } from "@/components/ui/card";
import { MapPin, Phone, Mail, Globe, Star } from "lucide-react";

interface ProfilePreviewProps {
  profile: {
    name: string;
    type: string;
    description: string;
    phone: string;
    email: string;
    website: string;
    address: string;
  };
}

export default function ProfilePreview({ profile }: ProfilePreviewProps) {
  return (
    <Card className="border-2 border-accent/20 bg-card p-6">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <div className="mb-1 inline-block rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            Vista pública
          </div>
          <h3 className="text-sm text-muted-foreground">Así verán los clientes tu perfil</h3>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-background p-6">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">{profile.name}</h2>
            <p className="mt-1 text-sm capitalize text-muted-foreground">{profile.type}</p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-accent/10 px-3 py-1.5">
            <Star className="h-4 w-4 fill-accent text-accent" />
            <span className="text-sm font-semibold text-foreground">4.8</span> {/* 🏷️ MAQUETADO */}
          </div>
        </div>
        {/* Descripción */}
        {profile.description && (
          <p className="mb-6 text-sm leading-relaxed text-muted-foreground">{profile.description}</p>
        )}
        {/* Contacto */}
        <div className="grid gap-3 border-t border-border pt-6 md:grid-cols-2">
          {profile.address && (
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-secondary" />
              <span className="text-sm text-foreground">{profile.address}</span>
            </div>
          )}
          {profile.phone && (
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 flex-shrink-0 text-accent" />
              <span className="text-sm text-foreground">{profile.phone}</span>
            </div>
          )}
          {profile.email && (
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 flex-shrink-0 text-blue-600" />
              <span className="text-sm text-foreground">{profile.email}</span>
            </div>
          )}
          {profile.website && (
            <div className="flex items-center gap-3">
              <Globe className="h-4 w-4 flex-shrink-0 text-primary" />
              <span className="text-sm text-primary">{profile.website}</span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
