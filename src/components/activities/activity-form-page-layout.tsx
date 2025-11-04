'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface ActivityFormPageLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  showBackButton?: boolean;
  backButtonHref?: string;
  backButtonLabel?: string;
}

/**
 * Shared layout component for Activity Create/Edit pages
 * Provides consistent styling, header, and navigation structure
 */
export default function ActivityFormPageLayout({
  title,
  subtitle,
  children,
  showBackButton = false,
  backButtonHref = '/establishment/activities',
  backButtonLabel = 'Volver a Mis Actividades',
}: ActivityFormPageLayoutProps) {
  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        {/* Back Button */}
        {showBackButton && (
          <Link href={backButtonHref}>
            <Button variant="ghost" size="sm" className="gap-2 mb-6 hover:bg-muted">
              <ArrowLeft className="w-4 h-4" />
              {backButtonLabel}
            </Button>
          </Link>
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-extrabold text-primary mb-2">
            {title}
          </h1>
          <p className="text-lg text-muted-foreground">
            {subtitle}
          </p>
        </div>

        {/* Form Container */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
          {children}
        </div>
      </div>
    </main>
  );
}
