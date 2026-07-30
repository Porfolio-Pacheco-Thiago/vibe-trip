'use client';

import type { CompanyProfile } from '@/types/company';
import Image from 'next/image';
import { Mail, Phone, MapPin, Globe, Building2, Pencil } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface CompanyProfileHeaderProps {
  company: CompanyProfile;
  onEditCompany?: () => void;
  onAddEstablishment?: () => void;
}

export default function CompanyProfileHeader({ 
  company,
  onEditCompany,
  onAddEstablishment 
}: CompanyProfileHeaderProps) {
  const hasLogo = company.logo && company.logo.length > 0;

  return (
    <Card className="p-6 lg:p-8 bg-gradient-to-br from-background to-muted/20 border-border/50 animate-fadeIn">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Company Logo */}
        <div className="flex-shrink-0">
          <div className="relative w-32 h-32 lg:w-40 lg:h-40 rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 to-primary/10 shadow-lg flex items-center justify-center">
            {hasLogo ? (
              <Image
                src={company.logo}
                alt={`${company.name} logo`}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 128px, 160px"
                onError={(e) => {
                  // Si falla la carga, ocultar la imagen y mostrar placeholder
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                }}
              />
            ) : (
              <Building2 className="w-16 h-16 lg:w-20 lg:h-20 text-primary/60" />
            )}
          </div>
        </div>

        {/* Company Info */}
        <div className="flex-1 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex-1">
              <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">
                {company.name}
              </h1>
              <p className="text-muted-foreground text-sm lg:text-base mb-3">
                Perfil de empresa
              </p>
              {company.description && (
                <p className="text-foreground/80 text-sm lg:text-base leading-relaxed max-w-2xl">
                  {company.description}
                </p>
              )}
            </div>
            
            {/* Action Buttons */}
            {(onEditCompany || onAddEstablishment) && (
              <div className="flex flex-wrap gap-2">
                {onAddEstablishment && (
                  <Button
                    onClick={onAddEstablishment}
                    className="gap-2 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg hover:shadow-xl transition-all"
                  >
                    <Building2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Agregar Establecimiento</span>
                    <span className="sm:hidden">Agregar</span>
                  </Button>
                )}
                {onEditCompany && (
                  <Button
                    onClick={onEditCompany}
                    variant="outline"
                    className="gap-2 border-primary/20 hover:bg-primary/10 hover:border-primary/30 transition-all"
                  >
                    <Pencil className="w-4 h-4" />
                    <span className="hidden sm:inline">Editar Información</span>
                    <span className="sm:hidden">Editar</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Contact Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-4">
            <div className="flex items-center gap-3 text-sm lg:text-base">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Mail className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Email</p>
                <a 
                  href={`mailto:${company.contact.email}`}
                  className="text-foreground hover:text-primary transition-colors truncate block"
                >
                  {company.contact.email}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm lg:text-base">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Phone className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Teléfono</p>
                <a 
                  href={`tel:${company.contact.phone}`}
                  className="text-foreground hover:text-primary transition-colors truncate block"
                >
                  {company.contact.phone}
                </a>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm lg:text-base">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <MapPin className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Dirección</p>
                <p className="text-foreground truncate">
                  {company.contact.address}
                </p>
              </div>
            </div>

            {company.contact.website && (
              <div className="flex items-center gap-3 text-sm lg:text-base">
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Sitio web</p>
                  <a 
                    href={company.contact.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-foreground hover:text-primary transition-colors truncate block"
                  >
                    {company.contact.website.replace(/^https?:\/\//, '')}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
