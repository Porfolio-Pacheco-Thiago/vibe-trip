'use client';
import Link from 'next/link';
import Image from 'next/image';
import { Github, Instagram, Twitter, Linkedin, Heart } from 'lucide-react';
import { useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';

export function Footer() {
  const { isLoggedIn, user, loading } = useAuth();

  // Links dinámicos según el rol del usuario
  const links = useMemo(() => {
    if (isLoggedIn && user?.role === 'company') {
      return [
        { href: '/company', label: 'Inicio' },
        { href: '/company/statistics', label: 'Estadísticas' },
        { href: '/company/restaurants', label: 'Restaurantes' },
        { href: '/company/agencies', label: 'Tours' },
      ];
    }
    // Para turistas y no autenticados
    return [
      { href: '/', label: 'Inicio' },
      { href: '/restaurant', label: 'Restaurantes' },
      { href: '/tour', label: 'Tours' },
    ];
  }, [isLoggedIn, user?.role]);

  return (
    <footer className="relative mt-12 border-t">
      {/* ambient gradient full-width */}
      <div className="pointer-events-none absolute -top-14 left-0 -z-10 h-20 w-full bg-[radial-gradient(ellipse_at_top,theme(colors.primary/18),transparent_60%)] blur-2xl" />

      {/* CTA strip - solo mostrar si NO está autenticado */}
      {!loading && !isLoggedIn && (
        <div className="w-full bg-gradient-to-r from-primary/10 via-tertiary/10 to-secondary/10">
          <div className="flex w-full items-center justify-between gap-3 px-3 py-3 sm:px-6">
            <p className="text-sm text-foreground/80">
              ¿Listo para tu próxima experiencia?
            </p>
            <Link
              href="/auth/register"
              className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition hover:bg-primary-hover"
            >
              Crear cuenta
            </Link>
          </div>
        </div>
      )}

      <div className="w-full px-0">
        <div className="w-full px-3 py-8 sm:px-6 md:py-10">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-4">
            <div className="col-span-1 sm:col-span-2">
              <div className="group relative inline-flex items-center gap-3">
                <Image
                  src="/images/logo_sin_texto_celeste.png"
                  alt="VibeTrip"
                  width={40}
                  height={40}
                  className="object-contain"
                />
                <span className="text-xl font-semibold">VibeTrip</span>
                {/* subtle logo glow */}
                <span
                  className="pointer-events-none absolute -inset-2 -z-10 rounded-xl opacity-0 blur-md transition-opacity duration-500 group-hover:opacity-100"
                  style={{
                    background:
                      'radial-gradient(22px 22px at 14px 14px, var(--color-primary), transparent)',
                  }}
                />
              </div>
              <p className="mt-3 max-w-md text-sm text-foreground/70">
                Descubrí, reservá y viví las mejores experiencias gastronómicas
                y turísticas de Argentina. Tu próxima aventura comienza acá.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Navegación</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      className="group relative inline-block text-foreground/80 transition hover:text-foreground"
                      href={l.href}
                    >
                      <span>{l.label}</span>
                      <span className="absolute -bottom-1 left-0 h-[2px] w-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-primary via-primary-hover to-primary transition-transform duration-300 group-hover:scale-x-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden">
              <div className="mt-3 flex gap-2">
                {[
                  { Icon: Github, name: 'github', label: 'github profile' },
                  { Icon: Instagram, name: 'instagram', label: 'instagram profile' },
                  { Icon: Twitter, name: 'twitter', label: 'twitter profile' },
                  { Icon: Linkedin, name: 'linkedin', label: 'linkedin profile' }
                ].map(({ Icon, name, label }) => (
                  <Link
                    key={name}
                    href="#"
                    aria-label={label}
                    className="group rounded-md p-2 text-foreground/80 transition hover:-translate-y-1 hover:text-foreground"
                  >
                    <Icon className="h-4 w-4 transition-all group-hover:scale-110 group-hover:text-primary" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
          {/* gradient divider */}
          <div className="mt-6 h-px w-full bg-gradient-to-r from-transparent via-border to-transparent" />

          <div className="mt-5 flex flex-col items-center justify-between gap-3 text-xs text-foreground/70 sm:flex-row">
            <p className="flex items-center gap-1">
              Hecho con <Heart className="h-3.5 w-3.5 text-primary" /> para
              viajeros modernos
            </p>
            <p>
              © {new Date().getFullYear()} VibeTrip. Todos los derechos
              reservados.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
