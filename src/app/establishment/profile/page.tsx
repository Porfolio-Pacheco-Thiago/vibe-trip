'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Store,
  Mail,
  Phone,
  MapPin,
  Globe,
  Edit2,
  Save,
  Users,
  TrendingUp,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface EstablishmentProfile {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  website?: string;
  description?: string;
  socialLinks?: string[];
  since: string;
  totalActivities: number;
  totalReviews: number;
  averageRating: number;
}

const mockProfile: EstablishmentProfile = {
  name: 'Tours Aventura Madrid',
  email: 'info@touraventura.com',
  phone: '+34 91 234 5678',
  address: 'Calle Mayor, 100 - 28001 Madrid',
  website: 'www.touraventura.com',
  description:
    'Especialistas en tours guiados por Madrid con mas de 10 anos de experiencia',
  socialLinks: ['instagram.com/touraventura', 'facebook.com/touraventura'],
  since: '2014-03-15',
  totalActivities: 8,
  totalReviews: 156,
  averageRating: 4.8,
};

export default function EstablishmentProfilePage() {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState<EstablishmentProfile>(mockProfile);
  const [formData, setFormData] =
    useState<Partial<EstablishmentProfile>>({
      ...mockProfile,
      socialLinks:
        mockProfile.socialLinks && mockProfile.socialLinks.length > 0
          ? [...mockProfile.socialLinks]
          : [''],
    });

  const ensureSocialArray = (links?: string[]) =>
    links && links.length > 0 ? [...links] : [''];

  const handleEdit = () => {
    setIsEditing(true);
    setFormData({
      ...profile,
      socialLinks: ensureSocialArray(profile.socialLinks),
    });
  };

  const handleSave = () => {
    const sanitizedLinks = (formData.socialLinks ?? [])
      .map((link) => link.trim())
      .filter(Boolean);

    const updatedProfile: EstablishmentProfile = {
      ...profile,
      ...formData,
      socialLinks: sanitizedLinks.length > 0 ? sanitizedLinks : undefined,
    };

    setProfile(updatedProfile);
    setFormData({
      ...updatedProfile,
      socialLinks: ensureSocialArray(updatedProfile.socialLinks),
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData({
      ...profile,
      socialLinks: ensureSocialArray(profile.socialLinks),
    });
  };

  const handleInputChange = (
    field: keyof EstablishmentProfile,
    value: string
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSocialLinkChange = (index: number, value: string) => {
    setFormData((prev) => {
      const current = [...ensureSocialArray(prev.socialLinks)];
      while (current.length <= index) {
        current.push('');
      }
      current[index] = value;
      return { ...prev, socialLinks: current };
    });
  };

  const handleAddSocialLink = () => {
    setFormData((prev) => {
      const current = [...ensureSocialArray(prev.socialLinks)];
      return { ...prev, socialLinks: [...current, ''] };
    });
  };

  const handleRemoveSocialLink = (index: number) => {
    setFormData((prev) => {
      const current = [...(prev.socialLinks ?? [])];
      current.splice(index, 1);
      return {
        ...prev,
        socialLinks: current.length > 0 ? current : [''],
      };
    });
  };

  const socialLinks =
    formData.socialLinks && formData.socialLinks.length > 0
      ? formData.socialLinks
      : [''];

  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> todavía muestran datos de ejemplo hasta conectar la API.
        </div>
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Mi Establecimiento
          </h1>
          <p className="text-muted-foreground">
            Gestiona la información de tu establecimiento y tus actividades
          </p>
        </div>

        <Tabs defaultValue="info" className="space-y-6">
          <TabsList>
            <TabsTrigger value="info">Información</TabsTrigger>
            <TabsTrigger value="analytics">Analítica</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-6">
            <Card className="relative">
              <div className="absolute top-4 right-4 z-10">
                {renderMockBadge()}
              </div>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Datos del Establecimiento</CardTitle>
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
                    <div className="space-y-2">
                      <Label htmlFor="name">Nombre del establecimiento</Label>
                      <Input
                        id="name"
                        value={formData.name || ''}
                        onChange={(e) =>
                          handleInputChange('name', e.target.value)
                        }
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={formData.email || ''}
                          onChange={(e) =>
                            handleInputChange('email', e.target.value)
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="phone">Telefono</Label>
                        <Input
                          id="phone"
                          type="tel"
                          value={formData.phone || ''}
                          onChange={(e) =>
                            handleInputChange('phone', e.target.value)
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="address">Direccion</Label>
                      <Input
                        id="address"
                        value={formData.address || ''}
                        onChange={(e) =>
                          handleInputChange('address', e.target.value)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="website">Sitio web</Label>
                      <Input
                        id="website"
                        type="url"
                        value={formData.website || ''}
                        onChange={(e) =>
                          handleInputChange('website', e.target.value)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="social-link-0">Redes sociales</Label>
                        <span className="text-xs text-muted-foreground">
                          Opcional
                        </span>
                      </div>
                      <div className="space-y-2">
                        {socialLinks.map((link, index) => (
                          <div
                            key={`social-${index}`}
                            className="flex items-center gap-2"
                          >
                            <Input
                              id={`social-link-${index}`}
                              placeholder="instagram.com/miestablecimiento"
                              value={link}
                              onChange={(e) =>
                                handleSocialLinkChange(index, e.target.value)
                              }
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveSocialLink(index)}
                              disabled={socialLinks.length === 1}
                              aria-label="Eliminar red social"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={handleAddSocialLink}
                      >
                        <Plus className="h-4 w-4" />
                        Agregar red social
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">Descripcion</Label>
                      <textarea
                        id="description"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        rows={4}
                        value={formData.description || ''}
                        onChange={(e) =>
                          handleInputChange('description', e.target.value)
                        }
                      />
                    </div>

                    <div className="flex gap-3 pt-2">
                      <Button onClick={handleSave} className="gap-2">
                        <Save className="h-4 w-4" />
                        Guardar cambios
                      </Button>
                      <Button onClick={handleCancel} variant="outline">
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <Store className="h-5 w-5 text-primary mt-1" />
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground">Nombre</p>
                        <p className="text-lg font-semibold">{profile.name}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Mail className="h-5 w-5 text-primary mt-1" />
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground">Email</p>
                        <p className="font-medium">{profile.email}</p>
                      </div>
                    </div>

                    {profile.phone && (
                      <div className="flex items-start gap-3">
                        <Phone className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">
                            Telefono
                          </p>
                          <p className="font-medium">{profile.phone}</p>
                        </div>
                      </div>
                    )}

                    {profile.address && (
                      <div className="flex items-start gap-3">
                        <MapPin className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">
                            Direccion
                          </p>
                          <p className="font-medium">{profile.address}</p>
                        </div>
                      </div>
                    )}

                    {profile.website && (
                      <div className="flex items-start gap-3">
                        <Globe className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">
                            Sitio web
                          </p>
                          <a
                            href={`https://${profile.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            {profile.website}
                          </a>
                        </div>
                      </div>
                    )}

                    {profile.socialLinks?.length ? (
                      <div className="flex items-start gap-3">
                        <Globe className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">
                            Redes sociales
                          </p>
                          <div className="flex flex-col gap-1">
                            {profile.socialLinks.map((link, index) => {
                              const href = link.startsWith('http')
                                ? link
                                : `https://${link}`;
                              return (
                                <a
                                  key={`social-display-${index}`}
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-primary hover:underline"
                                >
                                  {link}
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {profile.description && (
                      <div className="pt-2">
                        <p className="text-sm text-muted-foreground mb-2">
                          Descripcion
                        </p>
                        <p className="text-sm">{profile.description}</p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="relative">
                <div className="absolute top-2 right-2 z-10">
                  {renderMockBadge()}
                </div>
                <CardHeader className="pb-2">
                  <CardDescription>Miembro desde</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    {new Date(profile.since).getFullYear()}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(profile.since).toLocaleDateString('es-ES', {
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </CardContent>
              </Card>

              <Card className="relative">
                <div className="absolute top-2 right-2 z-10">
                  {renderMockBadge()}
                </div>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Actividades
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    {profile.totalActivities}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Publicadas
                  </p>
                </CardContent>
              </Card>

              <Card className="relative">
                <div className="absolute top-2 right-2 z-10">
                  {renderMockBadge()}
                </div>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Reseñas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{profile.totalReviews}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Promedio: {profile.averageRating} ★
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </RouteGuard>
  );
}
