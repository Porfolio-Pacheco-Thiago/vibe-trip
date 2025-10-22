'use client';
import Link from 'next/link';
import Image from 'next/image';
import TrendingCarousel from '@/components/activities/trending-carousel';
import { activityService, type AppActivity } from '@/services/activityService';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
{
  /* TESTIMONIOS */
}
<section className="max-w-5xl mx-auto px-4 py-12">
  <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
    Lo que dicen los viajeros
  </h2>
  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
    <div className="bg-card border border-border rounded-xl p-6 shadow-sm flex flex-col items-center text-center">
      <svg
        width="36"
        height="36"
        fill="none"
        viewBox="0 0 24 24"
        className="mb-3 text-primary"
      >
        <circle cx="12" cy="12" r="12" fill="#2563eb" opacity="0.1" />
        <path
          d="M8.5 13c-.83 0-1.5-.67-1.5-1.5S7.67 10 8.5 10s1.5.67 1.5 1.5S9.33 13 8.5 13zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"
          fill="#2563eb"
        />
      </svg>
      <p className="text-lg font-medium text-foreground mb-2">
        “La mejor plataforma para descubrir actividades nuevas. Reservé un tour
        y fue increíble.”
      </p>
      <span className="text-primary font-semibold">María G.</span>
    </div>
    <div className="bg-card border border-border rounded-xl p-6 shadow-sm flex flex-col items-center text-center">
      <svg
        width="36"
        height="36"
        fill="none"
        viewBox="0 0 24 24"
        className="mb-3 text-primary"
      >
        <circle cx="12" cy="12" r="12" fill="#16a34a" opacity="0.1" />
        <path
          d="M8.5 13c-.83 0-1.5-.67-1.5-1.5S7.67 10 8.5 10s1.5.67 1.5 1.5S9.33 13 8.5 13zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"
          fill="#16a34a"
        />
      </svg>
      <p className="text-lg font-medium text-foreground mb-2">
        “Muy fácil de usar y con muchísimas opciones. ¡Ya quiero mi próxima
        experiencia!”
      </p>
      <span className="text-green-700 font-semibold">Lucas R.</span>
    </div>
    <div className="bg-card border border-border rounded-xl p-6 shadow-sm flex flex-col items-center text-center">
      <svg
        width="36"
        height="36"
        fill="none"
        viewBox="0 0 24 24"
        className="mb-3 text-primary"
      >
        <circle cx="12" cy="12" r="12" fill="#eab308" opacity="0.1" />
        <path
          d="M8.5 13c-.83 0-1.5-.67-1.5-1.5S7.67 10 8.5 10s1.5.67 1.5 1.5S9.33 13 8.5 13zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"
          fill="#eab308"
        />
      </svg>
      <p className="text-lg font-medium text-foreground mb-2">
        “Me encantó la atención y la variedad de actividades. ¡Recomiendo
        VibeTrip a todos!”
      </p>
      <span className="text-yellow-600 font-semibold">Sofía P.</span>
    </div>
  </div>
</section>;

export default function HomePage() {
  const { isLoggedIn } = useAuth();
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [loading, setLoading] = useState(true);

  // Cargar actividades desde la API
  useEffect(() => {
    activityService
      .fetchAppActivities()
      .then((data) => {
        // Asignar valores aleatorios para simular popularidad
        const withTrending = data.map((act, idx) => ({
          ...act,
          trending: idx < 10, // Las primeras 10 son trending
          rating: 3 + Math.random() * 2, // Rating entre 3 y 5
          reviews: Math.floor(50 + Math.random() * 450), // Reviews entre 50 y 500
        }));
        setActivities(withTrending);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error cargando actividades:', err);
        setLoading(false);
      });
  }, []);

  return (
    <main className="min-h-screen bg-background p-0 m-0 w-full max-w-none">
      <style jsx global>{`
        body,
        html {
          padding: 0 !important;
          margin: 0 !important;
          background: none !important;
        }
        .animate-fade-in {
          animation: fadeIn 1s ease both;
        }
        .animate-zoom-in {
          animation: zoomIn 1.2s cubic-bezier(0.4, 0, 0.2, 1) both;
        }
        .animate-slide-down {
          animation: slideDown 1.1s cubic-bezier(0.4, 0, 0.2, 1) both;
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes zoomIn {
          from {
            transform: scale(1.08);
            opacity: 0.7;
          }
          to {
            transform: scale(1);
            opacity: 1;
          }
        }
        @keyframes slideDown {
          from {
            transform: translateY(-32px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `}</style>
      {/* HERO */}
      <section className="w-full relative flex flex-col items-center justify-center min-h-[70vh] bg-gradient-to-br from-primary/90 to-blue-400/80 text-white overflow-hidden animate-fade-in p-0 rounded-none mb-12 !mt-0 !pt-0 !border-none !shadow-none">
        <div className="absolute inset-0 -z-10">
          <Image
            src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80"
            alt="VibeTrip Hero"
            fill
            className="object-cover object-center opacity-60 scale-105 animate-zoom-in"
            priority
          />
        </div>
        <h1 className="text-4xl md:text-6xl font-extrabold drop-shadow-lg leading-tight animate-slide-down">
          Descubrí tu próxima{' '}
          <span className="text-yellow-300 animate-pulse">aventura</span> con
          VibeTrip
        </h1>
        <p className="text-lg md:text-2xl text-white/90 mb-8 max-w-2xl mx-auto">
          Inspirate, reservá y viví experiencias únicas en los mejores destinos
          de Argentina.
        </p>
        <div className="flex flex-row flex-wrap gap-4 w-full justify-center items-center mb-2">
          <Link
            href="/activity"
            className="px-8 py-3 rounded-full bg-yellow-400 text-primary font-bold text-lg shadow-md hover:bg-yellow-300 transition-all duration-200 min-w-[180px] text-center"
          >
            Ver actividades
          </Link>
          {!isLoggedIn && (
            <Link
              href="/auth/register"
              className="px-8 py-3 rounded-full bg-white/90 text-primary font-bold text-lg shadow-md hover:bg-white transition-all duration-200 min-w-[180px] text-center"
            >
              Crear cuenta
            </Link>
          )}
        </div>
        {/* Buscador funcional */}
        <form
          action="/activity"
          method="get"
          className="w-full max-w-xl flex items-center gap-2 bg-white/90 rounded-full shadow-lg px-4 py-2 mt-4 animate-fade-in delay-300"
          style={{ backdropFilter: 'blur(6px)' }}
        >
          <input
            type="text"
            name="q"
            placeholder="¿Qué querés descubrir? (ej: tours, museos, restaurantes...)"
            className="flex-1 bg-transparent outline-none text-primary placeholder:text-primary/60 px-2 py-2 text-lg"
            aria-label="Buscar actividades"
          />
          <button
            type="submit"
            className="bg-primary hover:bg-blue-700 text-white font-bold px-6 py-2 rounded-full transition-all duration-200 shadow-md focus:ring-2 focus:ring-yellow-300 focus:outline-none"
            aria-label="Buscar"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                cx="11"
                cy="11"
                r="7"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                d="M20 20l-3.5-3.5"
              />
            </svg>
          </button>
        </form>
        {/* ...existing code... */}
      </section>

      {/* DESTINOS POPULARES */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6 text-center">
          Destinos populares
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            {
              name: 'Buenos Aires',
              img: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=400&q=80',
            },
            {
              name: 'Bariloche',
              img: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=400&q=80',
            },
            {
              name: 'Mendoza',
              img: 'https://images.unsplash.com/photo-1464983953574-0892a716854b?auto=format&fit=crop&w=400&q=80',
            },
            {
              name: 'Salta',
              img: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=400&q=80',
            },
          ].map((dest) => (
            <div
              key={dest.name}
              className="relative group rounded-xl overflow-hidden shadow-md hover:shadow-xl transition cursor-pointer"
            >
              <Image
                src={dest.img}
                alt={dest.name}
                width={400}
                height={260}
                className="object-cover w-full h-40 group-hover:scale-105 transition-transform"
              />
              <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition" />
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-white text-lg font-semibold drop-shadow-lg">
                {dest.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* CATEGORÍAS DESTACADAS */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6 text-center">
          ¿Qué querés hacer?
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {/* Íconos Bootstrap Outline SVG */}
          {[
            {
              name: 'Tours',
              icon: (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="40"
                  height="40"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="1.5"
                  viewBox="0 0 16 16"
                >
                  <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
                  <path d="M8 2v12" />
                </svg>
              ),
              href: '/activity?type=Tour',
            },
            {
              name: 'Restaurantes',
              icon: (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="40"
                  height="40"
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="1.5"
                  viewBox="0 0 16 16"
                >
                  <path d="M4 2v12M12 2v12" />
                  <rect x="6" y="6" width="4" height="6" rx="1" />
                </svg>
              ),
              href: { pathname: '/activity', query: { type: 'Restaurante' } },
            },
            {
              name: 'Museos',
              icon: (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="40"
                  height="40"
                  fill="none"
                  stroke="#f59e42"
                  strokeWidth="1.5"
                  viewBox="0 0 16 16"
                >
                  <rect x="2" y="7" width="12" height="7" rx="2" />
                  <path d="M5 7V4a3 3 0 0 1 6 0v3" />
                </svg>
              ),
              href: '/activity?type=Museo',
            },
            {
              name: 'Hoteles',
              icon: (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="40"
                  height="40"
                  fill="none"
                  stroke="#eab308"
                  strokeWidth="1.5"
                  viewBox="0 0 16 16"
                >
                  <rect x="2" y="6" width="12" height="7" rx="2" />
                  <path d="M5 6V4a3 3 0 0 1 6 0v2" />
                  <path d="M6 13v-2h4v2" />
                </svg>
              ),
              href: '/activity?type=Hotel',
            },
          ].map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="flex flex-col items-center gap-3 rounded-xl bg-card border border-border p-6 shadow-sm hover:shadow-md hover:bg-primary/10 transition group"
              prefetch={false}
              scroll={false}
              aria-label={cat.name}
            >
              <div className="w-16 h-16 flex items-center justify-center rounded-full bg-primary/10 group-hover:bg-primary/20 transition">
                {cat.icon}
              </div>
              <span className="text-lg font-medium text-foreground">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* MÁS POPULARES */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6 text-center">
          Más populares
        </h2>
        {loading ? (
          <p className="text-center text-muted-foreground">Cargando actividades...</p>
        ) : (
          <TrendingCarousel
            activities={activities.filter((a) => a.trending).slice(0, 6)}
          />
        )}
      </section>

      {/* CTA FINAL */}
      <section className="max-w-3xl mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
          ¿Listo para tu próxima experiencia?
        </h2>
        <p className="text-lg text-muted-foreground mb-6">
          Registrate gratis y empezá a descubrir, reservar y compartir
          actividades únicas.
        </p>
        {!isLoggedIn && (
          <Link
            href="/auth/register"
            className="inline-block rounded-lg bg-primary px-8 py-3 text-lg font-semibold text-white shadow-lg hover:bg-primary/90 transition"
          >
            Crear cuenta
          </Link>
        )}
      </section>
    </main>
  );
}
