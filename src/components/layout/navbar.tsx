'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu,
  X as XIcon,
  ChevronRight,
  LogOut,
  User,
  Building2,
  Settings,
  LogIn,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import ThemeToggle from '@/components/theme/theme-toggle';
import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import type { UserRole } from '@/contexts/auth-context';
import { establishmentService } from '@/services/establishmentService';

// Enlaces base (sin autenticación) - Páginas públicas
const baseNavItems = [
  { href: '/', label: 'Inicio' },
  { href: '/restaurant', label: 'Restaurantes' },
  { href: '/tour', label: 'Tours' },
];

// Enlaces adicionales por rol (sin ID para company - se construirán dinámicamente)
const roleNavItems: Record<UserRole, Array<{ href: string; label: string }>> = {
  tourist: [
    { href: '/tourist/bookings', label: 'Mis Reservas' },
    { href: '/tourist/benefits', label: 'Beneficios' },
  ],
  company: [
    { href: '/company', label: 'Inicio' },
    { href: '/activity', label: 'Actividades' }, // Solo para empresas
  ],
};

// Componente de Menú de Usuario
interface UserMenuProps {
  user: { email: string; role: UserRole };
  onLogout: () => void;
  establishmentId: number | null;
  pathname: string | null;
}

function UserMenu({ user, onLogout, establishmentId, pathname }: UserMenuProps) {
  if (user.role === 'tourist') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="rounded-full">
            <User className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <div className="px-2 py-1.5 text-sm font-medium text-muted-foreground">
            {user.email}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/tourist/profile" className="cursor-pointer">
              <User className="mr-2 h-4 w-4" />
              Mis Datos
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/tourist" className="cursor-pointer">
              <Settings className="mr-2 h-4 w-4" />
              Dashboard
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={onLogout}
            className="text-destructive cursor-pointer"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Cerrar Sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (user.role === 'company') {
    // Check if user is on an establishment page (not on company page)
    const isOnEstablishmentPage = pathname?.startsWith('/establishment/');
    
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="rounded-full">
            <Building2 className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <div className="px-2 py-1.5 text-sm font-medium text-muted-foreground">
            {user.email}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/company/profile" className="cursor-pointer">
              <Building2 className="mr-2 h-4 w-4" />
              Mi Empresa
            </Link>
          </DropdownMenuItem>
          {establishmentId && isOnEstablishmentPage && (
            <>
              <DropdownMenuItem asChild>
                <Link href={`/establishment/${establishmentId}/profile`} className="cursor-pointer">
                  <Building2 className="mr-2 h-4 w-4" />
                  Mi Establecimiento
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/establishment/${establishmentId}/activities`} className="cursor-pointer">
                  <Settings className="mr-2 h-4 w-4" />
                  Mis Actividades
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            onClick={onLogout}
            className="text-destructive cursor-pointer"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Cerrar Sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return null;
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoggedIn, user, logout, loading, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);

  // Fetch establishment ID for company users
  useEffect(() => {
    const fetchEstablishmentId = async () => {
      if (isLoggedIn && user?.role === 'company' && token) {
        try {
          const profile = await establishmentService.getCurrentUser(token);
          if (profile.id) {
            setEstablishmentId(profile.id);
          }
        } catch (error) {
          console.error('Error fetching establishment ID:', error);
        }
      }
    };

    fetchEstablishmentId();
  }, [isLoggedIn, user?.role, token]);

  // Calcular enlaces de navegación según el rol del usuario
  const navItems = useMemo(() => {
    if (!isLoggedIn || !user?.role) {
      return baseNavItems;
    }

    if (user.role === 'company') {
      // For company users, add dynamic routes with establishmentId if available
      const companyBaseRoutes = roleNavItems.company;
      if (establishmentId) {
        const dynamicRoutes = [
          { href: `/establishment/${establishmentId}/reservations`, label: 'Reservas' },
          { href: `/establishment/${establishmentId}/reviews`, label: 'Reseñas' },
          { href: `/establishment/${establishmentId}/statistics`, label: 'Estadísticas' },
        ];
        return [...companyBaseRoutes, ...dynamicRoutes];
      }
      return companyBaseRoutes;
    }

    const roleItems = roleNavItems[user.role] ?? [];
    return [...baseNavItems, ...roleItems];
  }, [isLoggedIn, user?.role, establishmentId]);

  const homeHref = user?.role === 'company' ? '/company' : '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <>
      <div className="sticky top-0 z-40 w-full">
        <header
          className={cn(
            'w-full px-3 sm:px-6 border-b transition-shadow',
            'bg-background/70 supports-[backdrop-filter]:bg-background/60 backdrop-blur',
            scrolled && 'shadow-sm'
          )}
        >
          <div className="flex h-16 w-full items-center justify-between gap-4">
            <div className="relative flex items-center gap-3">
              <Link href={homeHref} className="group flex items-center gap-2">
                <Image
                  src="/images/logo_sin_texto_celeste.png"
                  alt="VibeTrip"
                  width={42}
                  height={42}
                  className="object-contain"
                  priority
                />
                <span className="text-lg font-semibold tracking-tight md:text-2xl">
                  VibeTrip
                </span>
              </Link>
            </div>

            {/* Desktop nav */}
            <nav className="hidden items-center gap-3 md:flex">
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== '/' && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'group relative rounded-md px-4 py-2.5 text-base font-medium text-foreground/85 transition',
                      'hover:text-foreground'
                    )}
                  >
                    <span className="relative inline-flex items-center gap-1">
                      {item.label}
                      <span
                        className={cn(
                          'absolute -bottom-[8px] left-0 h-[3px] w-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-primary via-primary-hover to-primary transition-[transform,opacity] duration-300 ease-out',
                          active && 'scale-x-100 opacity-100',
                          'group-hover:scale-x-100 group-hover:opacity-100'
                        )}
                      />
                    </span>
                  </Link>
                );
              })}

              <div className="ml-2 h-6 w-px bg-border/70" />
              <ThemeToggle
                floating={false}
                className="rounded-full border-0 bg-transparent shadow-none hover:bg-transparent"
              />
              <div className="h-6 w-px bg-border/70" />
              {!loading && (
                <>
                  {isLoggedIn && user ? (
                    <UserMenu user={user} onLogout={handleLogout} establishmentId={establishmentId} pathname={pathname} />
                  ) : (
                    <Button asChild size="sm" className="group">
                      <Link href="/auth/login">
                        <LogIn className="mr-1 h-4 w-4" />
                        Iniciar sesión
                        <ChevronRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </Button>
                  )}
                </>
              )}
            </nav>

            {/* Mobile actions */}
            <div className="flex items-center gap-2 md:hidden">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Abrir menu">
                    {open ? (
                      <XIcon className="h-5 w-5" />
                    ) : (
                      <Menu className="h-5 w-5" />
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="z-[60] border-l border-border/60 bg-background/95 backdrop-blur"
                >
                  <div className="flex items-center gap-2 p-4">
                    <div className="relative h-6 w-6 overflow-hidden rounded-sm ring-1 ring-border/70">
                      <Image
                        src="/images/logo_sin_texto_celeste.png"
                        alt="VibeTrip"
                        fill
                        sizes="24px"
                        className="object-contain"
                      />
                    </div>
                    <span className="text-sm font-semibold">VibeTrip</span>
                  </div>
                  <div className="mt-2 flex flex-col gap-1 p-2">
                    {navItems.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          'flex items-center justify-between rounded-md px-3 py-2 text-sm text-foreground/85 transition hover:bg-accent',
                          pathname === item.href && 'bg-accent'
                        )}
                      >
                        {item.label}
                        <ChevronRight className="h-4 w-4 text-foreground/60" />
                      </Link>
                    ))}

                    {!loading && (
                      <>
                        {isLoggedIn && user ? (
                          <div className="mt-4 space-y-2 border-t pt-3">
                            <div className="px-3 text-sm text-muted-foreground">
                              {user.email}
                            </div>
                            {user.role === 'tourist' && (
                              <>
                                <Link
                                  href="/tourist/profile"
                                  onClick={() => setOpen(false)}
                                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground/85 transition hover:bg-accent"
                                >
                                  <User className="h-4 w-4" />
                                  Mis Datos
                                </Link>
                              </>
                            )}
                            {user.role === 'company' && establishmentId && pathname?.startsWith('/establishment/') && (
                              <>
                                <Link
                                  href={`/establishment/${establishmentId}/profile`}
                                  onClick={() => setOpen(false)}
                                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground/85 transition hover:bg-accent"
                                >
                                  <Building2 className="h-4 w-4" />
                                  Mi Establecimiento
                                </Link>
                                <Link
                                  href={`/establishment/${establishmentId}/activities`}
                                  onClick={() => setOpen(false)}
                                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground/85 transition hover:bg-accent"
                                >
                                  <Settings className="h-4 w-4" />
                                  Mis Actividades
                                </Link>
                              </>
                            )}
                            <Button
                              onClick={() => {
                                handleLogout();
                                setOpen(false);
                              }}
                              variant="outline"
                              className="w-full gap-2"
                            >
                              <LogOut className="h-4 w-4" />
                              Cerrar Sesión
                            </Button>
                          </div>
                        ) : (
                          <Button asChild className="mt-2">
                            <Link
                              href="/auth/login"
                              onClick={() => setOpen(false)}
                            >
                              Iniciar sesión
                            </Link>
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </SheetContent>
              </Sheet>
              <ThemeToggle
                floating={false}
                className="rounded-full border-0 bg-transparent shadow-none hover:bg-transparent"
              />
            </div>
          </div>
        </header>

        {/* Glass border with subtle gradient under header */}
        <div className="h-px w-full bg-gradient-to-r from-transparent via-border to-transparent opacity-70" />
      </div>
      {/* Eliminado el spacer para que el banner quede pegado arriba */}
    </>
  );
}

