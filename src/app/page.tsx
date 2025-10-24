'use client';
import Link from 'next/link';
import Image from 'next/image';
import TrendingCarousel from '@/components/activities/trending-carousel';
import { activityService, type AppActivity } from '@/services/activityService';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';

export default function HomePage() {
  const { isLoggedIn } = useAuth();
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [loading, setLoading] = useState(true);

  // Cargar actividades desde la API
  useEffect(() => {
    activityService
      .fetchAppActivities()
      .then((data) => {
        const withTrending = data.map((act, idx) => ({
          ...act,
          trending: idx < 10,
          rating: 3 + Math.random() * 2,
          reviews: Math.floor(50 + Math.random() * 450),
        }));
        setActivities(withTrending);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error cargando actividades:', err);
        // No mostrar actividades si la API falla
        setActivities([]);
        setLoading(false);
      });
  }, []);

  return (
    <main className="min-h-screen bg-background overflow-x-hidden">
      <style jsx global>{`
        @keyframes float {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-20px);
          }
        }
        @keyframes gradient {
          0%,
          100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes shimmer {
          0% {
            background-position: -1000px 0;
          }
          100% {
            background-position: 1000px 0;
          }
        }
        .animate-float {
          animation: float 6s ease-in-out infinite;
        }
        .animate-gradient {
          background-size: 200% 200%;
          animation: gradient 8s ease infinite;
        }
        .animate-fadeInUp {
          animation: fadeInUp 0.8s ease-out forwards;
        }
        .animate-scaleIn {
          animation: scaleIn 0.6s ease-out forwards;
        }
        .glass {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
        }
        .delay-100 {
          animation-delay: 0.1s;
        }
        .delay-200 {
          animation-delay: 0.2s;
        }
        .delay-300 {
          animation-delay: 0.3s;
        }
        .delay-400 {
          animation-delay: 0.4s;
        }
      `}</style>

      {/* HERO SECTION - Super Moderno */}
      <section className="relative w-full h-screen flex items-center justify-center overflow-hidden bg-white">
        {/* Background con gradiente animado */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-cyan-50" />

        {/* Imagen de fondo con overlay */}
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2000&q=80"
            alt="Hero Background"
            fill
            className="object-cover opacity-20"
            priority
          />
        </div>

        {/* Efectos decorativos flotantes */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-10 w-72 h-72 bg-cyan-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float" />
          <div
            className="absolute top-40 right-10 w-72 h-72 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float delay-200"
            style={{ animationDelay: '2s' }}
          />
          <div
            className="absolute -bottom-32 left-1/3 w-72 h-72 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float delay-400"
            style={{ animationDelay: '4s' }}
          />
        </div>

        {/* Contenido del Hero */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="space-y-8">
            {/* Título principal */}
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-extrabold text-gray-900 leading-tight animate-fadeInUp delay-100">
              Descubrí tu próxima
              <br />
              <span style={{ color: '#30CFCF' }}>aventura</span>
            </h1>

            {/* Subtítulo */}
            <p className="text-xl md:text-2xl text-gray-700 max-w-3xl mx-auto leading-relaxed animate-fadeInUp delay-200">
              Explorá, reservá y viví experiencias únicas en los mejores
              destinos.
              <br className="hidden md:block" />
              Tu próxima historia comienza aquí.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fadeInUp delay-300">
              <Link
                href="/activity"
                className="group relative px-8 py-4 bg-white text-gray-900 font-bold text-lg rounded-full shadow-2xl hover:shadow-cyan-500/50 transition-all duration-300 hover:scale-105 w-full sm:w-auto border-2"
                style={{ borderColor: '#30CFCF' }}
              >
                <span className="relative z-10">Explorar actividades</span>
                <div
                  className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  style={{ backgroundColor: '#30CFCF' }}
                />
              </Link>

              {!isLoggedIn && (
                <Link
                  href="/auth/register"
                  className="px-8 py-4 bg-white/20 backdrop-blur-sm text-gray-900 font-bold text-lg rounded-full hover:bg-white/30 transition-all duration-300 hover:scale-105 w-full sm:w-auto border-2 border-white/30"
                >
                  Registrate gratis
                </Link>
              )}
            </div>

            {/* Buscador moderno */}
            <div className="max-w-3xl mx-auto animate-fadeInUp delay-400">
              <form action="/activity" method="get" className="relative">
                <div className="flex items-center gap-2 bg-white/20 backdrop-blur-sm rounded-2xl px-6 py-4 shadow-2xl hover:bg-white/30 transition-all duration-300 border border-white/30">
                  <svg
                    className="w-6 h-6 text-gray-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <circle cx="11" cy="11" r="8" strokeWidth="2" />
                    <path
                      strokeLinecap="round"
                      strokeWidth="2"
                      d="m21 21-4.35-4.35"
                    />
                  </svg>
                  <input
                    type="text"
                    name="q"
                    placeholder="¿Qué querés descubrir hoy? Tours, museos, gastronomía..."
                    className="flex-1 bg-transparent outline-none text-gray-900 placeholder:text-gray-600 text-lg"
                  />
                  <button
                    type="submit"
                    className="px-6 py-2 text-white font-bold rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105"
                    style={{ backgroundColor: '#30CFCF' }}
                  >
                    Buscar
                  </button>
                </div>
              </form>
            </div>

            {/* Scroll indicator */}
            <div className="mt-8 animate-bounce">
              <svg
                className="w-6 h-6 mx-auto"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                style={{ color: '#30CFCF' }}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M19 14l-7 7m0 0l-7-7m7 7V3"
                />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* ESTADÍSTICAS - Sección nueva */}
      <section className="relative z-20 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {[
              { value: '1,000+', label: 'Actividades', icon: '🎯' },
              { value: '50+', label: 'Destinos', icon: '📍' },
              { value: '10,000+', label: 'Viajeros felices', icon: '😊' },
              { value: '4.8★', label: 'Valoración', icon: '⭐' },
            ].map((stat, idx) => (
              <div
                key={stat.label}
                className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 animate-scaleIn"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <div className="text-4xl mb-2">{stat.icon}</div>
                <div className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
                  {stat.value}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400 font-medium mt-1">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CARACTERÍSTICAS - Sección nueva */}
      <section className="py-20 bg-gradient-to-b from-transparent to-blue-50/50 dark:to-gray-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              ¿Por qué VibeTrip?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              La plataforma más completa para descubrir y reservar experiencias
              únicas
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: (
                  <svg
                    className="w-12 h-12"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                ),
                title: 'Reserva Instantánea',
                description:
                  'Confirmación inmediata sin esperas. Tu aventura está a un click de distancia.',
                gradient: 'from-yellow-400 to-orange-500',
              },
              {
                icon: (
                  <svg
                    className="w-12 h-12"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                ),
                title: 'Beneficios Exclusivos',
                description:
                  'Accedé a descuentos especiales, ofertas únicas y experiencias premium solo para usuarios registrados.',
                gradient: 'from-green-400 to-emerald-500',
              },
              {
                icon: (
                  <svg
                    className="w-12 h-12"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                    />
                  </svg>
                ),
                title: 'Experiencias Únicas',
                description:
                  'Actividades cuidadosamente seleccionadas y verificadas por expertos.',
                gradient: 'from-blue-400 to-purple-500',
              },
            ].map((feature, idx) => (
              <div
                key={feature.title}
                className="group relative bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 overflow-hidden animate-fadeInUp"
                style={{ animationDelay: `${idx * 0.2}s` }}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}
                />
                <div
                  className={`inline-flex p-4 rounded-2xl bg-gradient-to-br ${feature.gradient} text-white mb-6 group-hover:scale-110 transition-transform duration-300`}
                >
                  {feature.icon}
                </div>
                <h3 className="text-2xl font-bold mb-3 text-gray-900 dark:text-white">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORÍAS - Mejorado */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              ¿Qué te gustaría hacer?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400">
              Elegí tu próxima aventura
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              {
                name: 'Tours & Excursiones',
                icon: '🗺️',
                href: '/activity?type=Tour',
                gradient: 'from-blue-500 to-cyan-500',
                count: '200+',
              },
              {
                name: 'Gastronomía',
                icon: '🍽️',
                href: '/activity?type=Restaurante',
                gradient: 'from-orange-500 to-red-500',
                count: '150+',
              },
              {
                name: 'Arte & Cultura',
                icon: '🎨',
                href: '/activity?type=Museo',
                gradient: 'from-purple-500 to-pink-500',
                count: '80+',
              },
              {
                name: 'Alojamiento',
                icon: '🏨',
                href: '/activity?type=Hotel',
                gradient: 'from-green-500 to-emerald-500',
                count: '120+',
              },
            ].map((category, idx) => (
              <Link
                key={category.name}
                href={category.href}
                className="group relative bg-white dark:bg-gray-800 rounded-3xl p-8 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 overflow-hidden animate-scaleIn"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${category.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                />
                <div className="relative z-10">
                  <div className="text-6xl mb-4 transform group-hover:scale-110 transition-transform duration-300">
                    {category.icon}
                  </div>
                  <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-white group-hover:text-white transition-colors">
                    {category.name}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 group-hover:text-white/90 transition-colors">
                    {category.count} opciones
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* DESTINOS POPULARES - Mejorado */}
      <section className="py-20 bg-gradient-to-b from-blue-50/50 to-transparent dark:from-gray-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              Destinos que te esperan
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400">
              Explorá los lugares más increíbles de Argentina
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                name: 'Buenos Aires',
                image:
                  'https://images.unsplash.com/photo-1589909202802-8f4aadce1849?auto=format&fit=crop&w=800&q=80',
                activities: '300+',
                description: 'La capital que nunca duerme',
              },
              {
                name: 'Bariloche',
                image:
                  'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=80',
                activities: '150+',
                description: 'Naturaleza y aventura',
              },
              {
                name: 'Mendoza',
                image:
                  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=800&q=80',
                activities: '120+',
                description: 'Vinos y montañas',
              },
              {
                name: 'Salta',
                image:
                  'https://images.unsplash.com/photo-1464207687429-7505649dae38?auto=format&fit=crop&w=800&q=80',
                activities: '100+',
                description: 'Historia y tradición',
              },
            ].map((destination, idx) => (
              <div
                key={destination.name}
                className="group relative rounded-3xl overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 animate-fadeInUp"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <div className="relative h-80 overflow-hidden">
                  <Image
                    src={destination.image}
                    alt={destination.name}
                    fill
                    className="object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <div className="mb-2">
                    <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm font-medium">
                      {destination.activities} actividades
                    </span>
                  </div>
                  <h3 className="text-3xl font-bold mb-2">
                    {destination.name}
                  </h3>
                  <p className="text-white/90">{destination.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ACTIVIDADES MÁS POPULARES */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              Lo más popular ahora
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400">
              Las experiencias favoritas de nuestros viajeros
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-20">
              <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600"></div>
            </div>
          ) : activities.length > 0 ? (
            <TrendingCarousel
              activities={activities.filter((a) => a.trending).slice(0, 8)}
            />
          ) : (
            <div className="text-center py-20">
              <div className="max-w-md mx-auto">
                <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900 dark:to-purple-900 rounded-full flex items-center justify-center">
                  <svg
                    className="w-12 h-12 text-blue-600 dark:text-blue-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                  Servidor temporalmente no disponible
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Nuestro equipo está trabajando para solucionar el problema.
                  Volvé en unos minutos para descubrir nuestras experiencias.
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="px-8 py-4 text-white font-bold rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105"
                  style={{ backgroundColor: '#30CFCF' }}
                >
                  Reintentar
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* TESTIMONIOS - Mejorado */}
      <section className="py-20 bg-gradient-to-b from-transparent to-blue-50/50 dark:to-gray-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              Lo que dicen los viajeros
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400">
              Historias reales de personas como vos
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                name: 'María González',
                role: 'Viajera frecuente',
                avatar: 'https://i.pravatar.cc/150?img=1',
                rating: 5,
                text: 'VibeTrip transformó completamente mi forma de viajar. Encontré experiencias que jamás hubiera descubierto por mi cuenta. ¡Increíble!',
              },
              {
                name: 'Lucas Rodríguez',
                role: 'Aventurero',
                avatar: 'https://i.pravatar.cc/150?img=12',
                rating: 5,
                text: 'La plataforma es súper intuitiva y las recomendaciones son perfectas. Ya reservé 3 tours y todos fueron espectaculares.',
              },
              {
                name: 'Sofía Pérez',
                role: 'Food lover',
                avatar: 'https://i.pravatar.cc/150?img=5',
                rating: 5,
                text: 'Descubrí los mejores restaurantes y experiencias gastronómicas. El proceso de reserva es rapidísimo. 100% recomendado.',
              },
            ].map((testimonial, idx) => (
              <div
                key={testimonial.name}
                className="bg-white dark:bg-gray-800 rounded-3xl p-8 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 animate-fadeInUp"
                style={{ animationDelay: `${idx * 0.2}s` }}
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="relative w-16 h-16 rounded-full overflow-hidden ring-4 ring-blue-100 dark:ring-blue-900">
                    <Image
                      src={testimonial.avatar}
                      alt={testimonial.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg text-gray-900 dark:text-white">
                      {testimonial.name}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {testimonial.role}
                    </p>
                  </div>
                </div>

                <div className="flex gap-1 mb-4">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <svg
                      key={i}
                      className="w-5 h-5 text-yellow-400"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>

                <p className="text-gray-700 dark:text-gray-300 leading-relaxed italic">
                  &ldquo;{testimonial.text}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* NEWSLETTER - Sección nueva */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-500 to-blue-500" />
            <div className="relative z-10 p-12 md:p-16 text-center text-white">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 backdrop-blur-sm text-sm font-medium mb-6">
                <span className="inline-block w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                Ofertas exclusivas
              </div>

              <h2 className="text-4xl md:text-5xl font-extrabold mb-4">
                No te pierdas ninguna aventura
              </h2>
              <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
                Suscribite a nuestro newsletter y recibí las mejores ofertas,
                tips de viaje y experiencias únicas directo en tu email.
              </p>

              <form className="flex flex-col sm:flex-row gap-4 max-w-xl mx-auto">
                <input
                  type="email"
                  placeholder="tu@email.com"
                  className="flex-1 px-6 py-4 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 text-white placeholder:text-white/60 outline-none focus:ring-2 focus:ring-white/50 transition-all"
                />
                <button
                  type="submit"
                  className="px-8 py-4 bg-white text-blue-600 font-bold rounded-full hover:bg-yellow-400 hover:text-white transition-all duration-300 hover:scale-105 shadow-xl"
                >
                  Suscribirme
                </button>
              </form>

              <p className="text-sm text-white/70 mt-4">
                🔒 Tu información está segura. No spam, lo prometemos.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      {!isLoggedIn && (
        <section className="py-20 bg-gradient-to-b from-blue-50/50 to-transparent dark:from-gray-900/50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-6"
              style={{ color: '#30CFCF' }}
            >
              ¿Listo para comenzar tu aventura?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
              Creá tu cuenta gratis en segundos y accedé a miles de experiencias
              únicas en toda Argentina.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/auth/register"
                className="group relative px-8 py-4 text-white font-bold text-lg rounded-full shadow-2xl hover:shadow-lg transition-all duration-300 hover:scale-105 w-full sm:w-auto"
                style={{ backgroundColor: '#30CFCF' }}
              >
                Crear cuenta gratis
              </Link>
              <Link
                href="/activity"
                className="px-8 py-4 bg-white text-gray-900 font-bold text-lg rounded-full shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105 w-full sm:w-auto border-2"
                style={{ borderColor: '#30CFCF' }}
              >
                Explorar sin registrarme
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
