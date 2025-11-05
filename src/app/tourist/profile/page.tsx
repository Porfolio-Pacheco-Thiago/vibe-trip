'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Mail, User, Calendar, MapPin, Phone, Save, Edit2 } from 'lucide-react';
import { useState } from 'react';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface TouristProfile {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  birthDate?: string;
  country?: string;
  city?: string;
  bio?: string;
  memberSince: string;
  totalReviews: number;
  averageRating: number;
}

const mockProfile: TouristProfile = { // 🏷️ MAQUETADO
  email: 'turista@example.com',
  firstName: 'Juan',
  lastName: 'Pérez',
  phone: '+34 612 345 678',
  birthDate: '1990-05-15',
  country: 'España',
  city: 'Madrid',
  bio: 'Amante de los viajes y las experiencias nuevas',
  memberSince: '2024-03-15',
  totalReviews: 12, // 🏷️ MAQUETADO
  averageRating: 4.7, // 🏷️ MAQUETADO
};

export default function TouristProfilePage() {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState<TouristProfile>(mockProfile);
  const [formData, setFormData] =
    useState<Partial<TouristProfile>>(mockProfile);

  const handleEdit = () => {
    setIsEditing(true);
    setFormData(profile);
  };

  const handleSave = () => {
    setProfile({ ...profile, ...formData });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData(profile);
  };

  const handleInputChange = (field: keyof TouristProfile, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <RouteGuard requiredRole="tourist">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">Mis Datos</h1>
            {renderMockBadge()}
          </div>
          <p className="text-muted-foreground">
            Gestiona tu información personal y preferencias
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Profile Card */}
          <Card className="md:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Información Personal</CardTitle>
                {!isEditing && (
                  <Button
                    onClick={handleEdit}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <Edit2 className="h-4 w-4" />
                    Editar
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {isEditing ? (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Nombre</Label>
                      <Input
                        id="firstName"
                        value={formData.firstName || ''}
                        onChange={(e) =>
                          handleInputChange('firstName', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Apellido</Label>
                      <Input
                        id="lastName"
                        value={formData.lastName || ''}
                        onChange={(e) =>
                          handleInputChange('lastName', e.target.value)
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Teléfono</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={formData.phone || ''}
                      onChange={(e) =>
                        handleInputChange('phone', e.target.value)
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="birthDate">Fecha de Nacimiento</Label>
                    <Input
                      id="birthDate"
                      type="date"
                      value={formData.birthDate || ''}
                      onChange={(e) =>
                        handleInputChange('birthDate', e.target.value)
                      }
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="country">País</Label>
                      <Input
                        id="country"
                        value={formData.country || ''}
                        onChange={(e) =>
                          handleInputChange('country', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city">Ciudad</Label>
                      <Input
                        id="city"
                        value={formData.city || ''}
                        onChange={(e) =>
                          handleInputChange('city', e.target.value)
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bio">Sobre ti</Label>
                    <textarea
                      id="bio"
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      rows={3}
                      value={formData.bio || ''}
                      onChange={(e) => handleInputChange('bio', e.target.value)}
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button onClick={handleSave} className="gap-2">
                      <Save className="h-4 w-4" />
                      Guardar Cambios
                    </Button>
                    <Button onClick={handleCancel} variant="outline">
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Nombre</p>
                        <p className="font-medium">
                          {profile.firstName} {profile.lastName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Correo</p>
                        <p className="font-medium">{profile.email}</p>
                      </div>
                    </div>
                  </div>

                  {profile.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">
                          Teléfono
                        </p>
                        <p className="font-medium">{profile.phone}</p>
                      </div>
                    </div>
                  )}

                  {profile.birthDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">
                          Nacimiento
                        </p>
                        <p className="font-medium">
                          {new Date(profile.birthDate).toLocaleDateString(
                            'es-ES',
                            {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                            }
                          )}
                        </p>
                      </div>
                    </div>
                  )}

                  {profile.city && profile.country && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">
                          Ubicación
                        </p>
                        <p className="font-medium">
                          {profile.city}, {profile.country}
                        </p>
                      </div>
                    </div>
                  )}

                  {profile.bio && (
                    <div className="pt-2">
                      <p className="text-sm text-muted-foreground mb-2">
                        Sobre ti
                      </p>
                      <p className="text-sm">{profile.bio}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Stats Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Estadísticas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Miembro desde</p>
                <p className="font-semibold">
                  {new Date(profile.memberSince).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                  })}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Reseñas</p>
                <p className="text-2xl font-bold">{profile.totalReviews}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Puntuación Media
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold">
                    {profile.averageRating}
                  </span>
                  <Badge variant="secondary">★</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </RouteGuard>
  );
}
