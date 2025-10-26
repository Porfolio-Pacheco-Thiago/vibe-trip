'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { Lock, LogIn, Home } from 'lucide-react';

interface AccessDeniedProps {
  title?: string;
  description?: string;
  reason: 'not-authenticated' | 'tourist-only' | 'establishment-only' | 'forbidden';
}

export function AccessDenied({ 
  title,
  description,
  reason 
}: AccessDeniedProps) {
  const errorConfig = {
    'not-authenticated': {
      title: 'Acceso Denegado',
      description: 'Necesitas iniciar sesión para acceder a esta página',
      icon: LogIn,
      mainAction: { label: 'Iniciar Sesión', href: '/auth/login' },
      secondaryAction: { label: 'Ir al Inicio', href: '/' },
    },
    'tourist-only': {
      title: 'Página Solo para Turistas',
      description: 'Esta página está reservada para usuarios con rol de turista. Necesitas una cuenta de turista para acceder.',
      icon: LogIn,
      mainAction: { label: 'Cerrar Sesión', href: '/auth/login' },
      secondaryAction: { label: 'Ir al Inicio', href: '/' },
    },
    'establishment-only': {
      title: 'Página Solo para Establecimientos',
      description: 'Esta página está reservada para usuarios con rol de establecimiento. Necesitas una cuenta de establecimiento para acceder.',
      icon: LogIn,
      mainAction: { label: 'Cerrar Sesión', href: '/auth/login' },
      secondaryAction: { label: 'Ir al Inicio', href: '/' },
    },
    'forbidden': {
      title: 'Acceso Denegado',
      description: 'No tienes permiso para acceder a esta página',
      icon: Lock,
      mainAction: { label: 'Ir al Inicio', href: '/' },
      secondaryAction: { label: 'Contactar Soporte', href: '/support' },
    },
  };

  const config = errorConfig[reason];
  const Icon = config.icon;

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <Card className="w-full max-w-md border-destructive/20">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-destructive/10 rounded-lg">
              <Icon className="h-8 w-8 text-destructive" />
            </div>
          </div>
          <CardTitle className="text-2xl">
            {title || config.title}
          </CardTitle>
          <CardDescription className="mt-2 text-base">
            {description || config.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button asChild className="w-full" size="lg">
            <Link href={config.mainAction.href}>
              {config.mainAction.label}
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full" size="lg">
            <Link href={config.secondaryAction.href}>
              {config.secondaryAction.label}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
