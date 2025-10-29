'use client';

import { useCallback, useEffect, useState } from 'react';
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
import {
  establishmentService,
  type EstablishmentAttributes,
} from '@/services/establishmentService';
import { useAuth } from '@/contexts/auth-context';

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

const INITIAL_PROFILE: EstablishmentProfile = {
  name: 'Tours Aventura Madrid',
  email: 'info@touraventura.com',
  phone: '+34 91 234 5678',
  address: 'Calle Mayor, 100 - 28001 Madrid',
  website: 'www.touraventura.com',
  description: 'Especialistas en tours guiados por Madrid con mas de 10 anos de experiencia',
  socialLinks: ['instagram.com/touraventura', 'facebook.com/touraventura'],
  since: '2014-03-15',
  totalActivities: 8,
  totalReviews: 156,
  averageRating: 4.8,
};

function normalizeSocialLinks(links?: string[]): string[] {
  if (!links || links.length === 0) {
    return [''];
  }
  const sanitized = links.map((link) => link.trim()).filter((link) => link.length > 0);
  return sanitized.length > 0 ? sanitized : [''];
}

export default function EstablishmentProfilePage() {
  const { token } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);
  const [profile, setProfile] = useState<EstablishmentProfile>(INITIAL_PROFILE);
  const [formData, setFormData] = useState<Partial<EstablishmentProfile>>({
    ...INITIAL_PROFILE,
    socialLinks: normalizeSocialLinks(INITIAL_PROFILE.socialLinks),
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  // Indica si los datos mostrados son maquetados (mock) o vienen del API
  const [isMockData, setIsMockData] = useState<boolean>(true);

  const loadProfile = useCallback(async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const currentUser = await establishmentService.getCurrentUser(token);
      if (currentUser.role !== 'establishment') {
        throw new Error('El usuario autenticado no es un establecimiento.');
      }

      const establishment = await establishmentService.getEstablishment(currentUser.id, token);
      setEstablishmentId(establishment.id ?? currentUser.id);

      const sanitizedProfile: EstablishmentProfile = {
        ...INITIAL_PROFILE,
        name: (establishment.name ?? currentUser.name ?? '').trim(),
        email: establishment.email ?? currentUser.email ?? '',
        phone: establishment.contact_phone ?? establishment.phone ?? '',
        address: establishment.address ?? '',
        website: establishment.website ?? '',
        description: establishment.description ?? '',
        socialLinks: establishment.social_networks ?? [],
      };

      setProfile(sanitizedProfile);
      setFormData({
        ...sanitizedProfile,
        socialLinks: normalizeSocialLinks(sanitizedProfile.socialLinks),
      });
      // Si logramos cargar datos reales desde el backend, marcamos como no-maquetado
      setIsMockData(false);
      setSaveError(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la informacion del establecimiento.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      return;
    }
    loadProfile();
  }, [token, loadProfile]);

  const handleEdit = () => {
    setIsEditing(true);
    setSaveError(null);
    setSaveSuccess(null);
    setFormData({
      ...profile,
      socialLinks: normalizeSocialLinks(profile.socialLinks),
    });
  };

  const handleCancel = () => {
    setIsEditing(false);
    setSaveError(null);
    setSaveSuccess(null);
    setFormData({
      ...profile,
      socialLinks: normalizeSocialLinks(profile.socialLinks),
    });
  };

  const handleInputChange = (field: keyof EstablishmentProfile, value: string) => {
    const nextValue = field === 'name' ? value.slice(0, 150) : value;
    setFormData((prev) => ({ ...prev, [field]: nextValue }));
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleSocialLinkChange = (index: number, value: string) => {
    setFormData((prev) => {
      const current = normalizeSocialLinks(prev.socialLinks);
      while (current.length <= index) {
        current.push('');
      }
      current[index] = value;
      return { ...prev, socialLinks: current };
    });
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleAddSocialLink = () => {
    setFormData((prev) => {
      const current = normalizeSocialLinks(prev.socialLinks);
      return { ...prev, socialLinks: [...current, ''] };
    });
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleRemoveSocialLink = (index: number) => {
    setFormData((prev) => {
      const current = [...(prev.socialLinks ?? [])];
      current.splice(index, 1);
      return {
        ...prev,
        socialLinks: normalizeSocialLinks(current),
      };
    });
    setSaveError(null);
    setSaveSuccess(null);
  };

  const editableSocialLinks = normalizeSocialLinks(formData.socialLinks);

  const handleSave = async () => {
    if (isSaving) {
      return;
    }

    const trimmedName = (formData.name ?? '').trim();
    if (!trimmedName) {
      setSaveError('El nombre del local no puede estar vacio.');
      return;
    }
    if (trimmedName.length > 150) {
      setSaveError('El nombre debe tener como maximo 150 caracteres.');
      return;
    }
    if (!token || !establishmentId) {
      setSaveError('No se pudo identificar el establecimiento.');
      return;
    }

    const sanitizedLinks = editableSocialLinks.map((link) => link.trim()).filter((link) => link.length > 0);

    const payload: EstablishmentAttributes = {
      name: trimmedName,
      description: formData.description?.trim() || undefined,
      website: formData.website?.trim() || undefined,
      address: formData.address?.trim() || undefined,
      contact_phone: formData.phone?.trim() || undefined,
      social_networks: sanitizedLinks.length > 0 ? sanitizedLinks : undefined,
    };

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      await establishmentService.updateEstablishment(establishmentId, payload, token);
      const updatedProfile: EstablishmentProfile = {
        ...profile,
        name: trimmedName,
        description: payload.description ?? profile.description,
        website: payload.website ?? profile.website,
        address: payload.address ?? profile.address,
        phone: payload.contact_phone ?? profile.phone,
        socialLinks: sanitizedLinks,
      };

      setProfile(updatedProfile);
      setFormData({
        ...updatedProfile,
        socialLinks: normalizeSocialLinks(updatedProfile.socialLinks),
      });
      setIsEditing(false);
      setSaveSuccess('Datos guardados correctamente.');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el nombre del establecimiento.';
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRetry = () => {
    if (!token) {
      return;
    }
    loadProfile();
  };

  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        {loading ? (
          <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-center">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
            <p className="text-sm text-muted-foreground">
              Cargando informacion del establecimiento...
            </p>
          </div>
        ) : loadError ? (
          <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-center">
            <p className="max-w-md text-sm text-muted-foreground">{loadError}</p>
            <Button onClick={handleRetry}>Reintentar</Button>
          </div>
        ) : (
          <>
            <div className="mb-4 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
              <span className="uppercase tracking-wider">maquetado</span> todavia muestran datos de ejemplo hasta conectar la API.
            </div>
            <div className="mb-8">
              <h1 className="text-3xl font-bold tracking-tight mb-2">Mi Establecimiento</h1>
              <p className="text-muted-foreground">
                Gestiona la informacion de tu establecimiento y tus actividades
              </p>
            </div>

            <Tabs defaultValue="info" className="space-y-6">
              <TabsList>
                <TabsTrigger value="info">Informacion</TabsTrigger>
                <TabsTrigger value="analytics">Analitica</TabsTrigger>
              </TabsList>

              <TabsContent value="info" className="space-y-6">
                <Card className="relative">
                  {isMockData && (
                    <div className="absolute top-4 right-4 z-10">{renderMockBadge()}</div>
                  )}
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Datos del Establecimiento</CardTitle>
                      {!isEditing && (
                        <Button onClick={handleEdit} variant="outline" size="sm" className="gap-2">
                          <Edit2 className="h-4 w-4" />
                          Editar
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {saveError && (
                      <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                        {saveError}
                      </div>
                    )}
                    {saveSuccess && (
                      <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600">
                        {saveSuccess}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="name">Nombre del establecimiento</Label>
                            <span className="text-xs text-muted-foreground">
                              {(formData.name?.length ?? 0)}/150
                            </span>
                          </div>
                          <Input
                            id="name"
                            value={formData.name || ''}
                            onChange={(e) => handleInputChange('name', e.target.value)}
                            placeholder="Ingresa el nombre del local"
                            maxLength={150}
                            required
                          />
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                              id="email"
                              type="email"
                              value={formData.email || ''}
                              disabled
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="phone">Telefono</Label>
                            <Input
                              id="phone"
                              type="tel"
                              value={formData.phone || ''}
                              onChange={(e) => handleInputChange('phone', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="address">Direccion</Label>
                          <Input
                            id="address"
                            value={formData.address || ''}
                            onChange={(e) => handleInputChange('address', e.target.value)}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="website">Sitio web</Label>
                          <Input
                            id="website"
                            type="url"
                            value={formData.website || ''}
                            onChange={(e) => handleInputChange('website', e.target.value)}
                          />
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="social-link-0">Redes sociales</Label>
                            <span className="text-xs text-muted-foreground">Opcional</span>
                          </div>
                          <div className="space-y-2">
                            {editableSocialLinks.map((link, index) => (
                              <div key={`social-${index}`} className="flex items-center gap-2">
                                <Input
                                  id={`social-link-${index}`}
                                  placeholder="instagram.com/miestablecimiento"
                                  value={link}
                                  onChange={(e) => handleSocialLinkChange(index, e.target.value)}
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleRemoveSocialLink(index)}
                                  disabled={editableSocialLinks.length === 1}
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
                            onChange={(e) => handleInputChange('description', e.target.value)}
                          />
                        </div>

                        <div className="flex gap-3 pt-2">
                          <Button onClick={handleSave} className="gap-2" disabled={isSaving}>
                            <Save className="h-4 w-4" />
                            {isSaving ? 'Guardando...' : 'Guardar cambios'}
                          </Button>
                          <Button onClick={handleCancel} variant="outline" disabled={isSaving}>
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
                            <p className="text-lg font-semibold">
                              {profile.name || 'Sin nombre definido'}
                            </p>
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
                              <p className="text-sm text-muted-foreground">Telefono</p>
                              <p className="font-medium">{profile.phone}</p>
                            </div>
                          </div>
                        )}

                        {profile.address && (
                          <div className="flex items-start gap-3">
                            <MapPin className="h-5 w-5 text-primary mt-1" />
                            <div className="flex-1">
                              <p className="text-sm text-muted-foreground">Direccion</p>
                              <p className="font-medium">{profile.address}</p>
                            </div>
                          </div>
                        )}

                        {profile.website && (
                          <div className="flex items-start gap-3">
                            <Globe className="h-5 w-5 text-primary mt-1" />
                            <div className="flex-1">
                              <p className="text-sm text-muted-foreground">Sitio web</p>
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

                        {profile.socialLinks && profile.socialLinks.length > 0 && (
                          <div className="flex items-start gap-3">
                            <Globe className="h-5 w-5 text-primary mt-1" />
                            <div className="flex-1">
                              <p className="text-sm text-muted-foreground">Redes sociales</p>
                              <div className="flex flex-col gap-1">
                                {profile.socialLinks.map((link, index) => {
                                  const href = link.startsWith('http') ? link : `https://${link}`;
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
                        )}

                        {profile.description && (
                          <div className="pt-2">
                            <p className="text-sm text-muted-foreground mb-2">Descripcion</p>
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
                    <div className="absolute top-2 right-2 z-10">{renderMockBadge()}</div>
                    <CardHeader className="pb-2">
                      <CardDescription>Miembro desde</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">
                        {profile.since ? new Date(profile.since).getFullYear() : '-'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {profile.since
                          ? new Date(profile.since).toLocaleDateString('es-ES', {
                              month: 'long',
                              day: 'numeric',
                            })
                          : 'Sin informacion'}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="relative">
                    <div className="absolute top-2 right-2 z-10">{renderMockBadge()}</div>
                    <CardHeader className="pb-2">
                      <CardDescription className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4" />
                        Actividades
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">{profile.totalActivities}</p>
                      <p className="text-xs text-muted-foreground mt-1">Publicadas</p>
                    </CardContent>
                  </Card>

                  <Card className="relative">
                    <div className="absolute top-2 right-2 z-10">{renderMockBadge()}</div>
                    <CardHeader className="pb-2">
                      <CardDescription className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Resenas
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">{profile.totalReviews}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Promedio: {profile.averageRating} / 5
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </RouteGuard>
  );
}
