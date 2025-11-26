'use client';
import Link from 'next/link';
import Image from 'next/image';
import { CenteredLoading } from '@/components/shared/loading-wrappers';
import { establishmentService, type RestaurantOut, type ToursAgencyOut, type EstablishmentImageOut } from '@/services/establishmentService';
import { tourService, type TourOut } from '@/services/tourService';
import { tourMediaService } from '@/services/tourMediaService';
import { reviewService } from '@/services/reviewService';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { Utensils, Plane, MapPin, Star, TrendingUp, Search, ChevronRight, Award, Clock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface RestaurantWithImages extends RestaurantOut {
  imageUrl?: string;
}

interface TourWithImages extends TourOut {
  imageUrl?: string;
}

interface TopReview {
  title: string;
  body: string;
  score: number;
  tourist_first_name: string;
  tourist_last_name: string;
  tourist_email: string;
}

export default function HomePage() {
  const { isLoggedIn, user, loading } = useAuth();
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<RestaurantWithImages[]>([]);
  const [tours, setTours] = useState<TourWithImages[]>([]);
  const [topReviews, setTopReviews] = useState<TopReview[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Redirigir establecimientos al dashboard
  useEffect(() => {
    // Solo verificar después de que termine de cargar
    if (!loading) {
      if (isLoggedIn && user?.role === 'company') {
        router.push('/company');
      }
    }
  }, [loading, isLoggedIn, user?.role, router]);

  // Cargar restaurantes y tours desde la API
  useEffect(() => {
    // No cargar si es company o aún está cargando
    if (loading || (isLoggedIn && user?.role === 'company')) {
      console.log('⏭️ Skipping data load - loading:', loading, 'isCompany:', isLoggedIn && user?.role === 'company');
      return;
    }

    const fetchData = async () => {
      setLoadingData(true);
      console.log('📍 Fetching restaurants and tours from home page...');

      try {
        // Necesitamos el token para listar restaurantes
        const dummyToken = ''; // Token vacío, el listado público no requiere auth

        // Cargar restaurantes con imágenes
        const restaurantsData = await establishmentService.listRestaurants(dummyToken);
        console.log('✅ Restaurants loaded:', restaurantsData.length);

        // Cargar imágenes para cada restaurante
        const restaurantsWithImages = await Promise.all(
          restaurantsData.slice(0, 6).map(async (restaurant) => {
            try {
              const images = await establishmentService.getRestaurantImages(restaurant.id);
              console.log(`📸 Restaurant ${restaurant.id} images:`, images.length);
              return {
                ...restaurant,
                imageUrl: images.length > 0
                  ? establishmentService.getRestaurantImageUrl(restaurant.id, images[0].id)
                  : undefined
              };
            } catch (err) {
              console.error(`❌ Error loading images for restaurant ${restaurant.id}:`, err);
              return restaurant;
            }
          })
        );

        setRestaurants(restaurantsWithImages);

        // Cargar tours con imágenes
        const toursData = await tourService.getTours({ limit: 6 });
        console.log('✅ Tours loaded:', toursData.length);

        // Cargar imágenes para cada tour
        const toursWithImages = await Promise.all(
          toursData.map(async (tour) => {
            try {
              const images = await tourMediaService.getImages(tour.id);
              console.log(`📸 Tour ${tour.id} images:`, images.length);
              return {
                ...tour,
                imageUrl: images.length > 0
                  ? tourMediaService.getImageFileUrl(tour.id, images[0].id)
                  : undefined
              };
            } catch (err) {
              console.error(`❌ Error loading images for tour ${tour.id}:`, err);
              return tour;
            }
          })
        );

        setTours(toursWithImages);

        // Cargar reseñas más populares
        console.log('📝 Fetching top liked reviews...');
        const reviews = await reviewService.getTopLikedReviews();
        console.log('✅ Top reviews loaded:', reviews.length);
        setTopReviews(reviews);

      } catch (err) {
        console.error('❌ Error cargando datos:', err);
        setRestaurants([]);
        setTours([]);
        setTopReviews([]);
      } finally {
        setLoadingData(false);
      }
    };

    fetchData();
  }, [loading, isLoggedIn, user?.role]);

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

      {/* HERO SECTION - Ultra Premium */}
      <section className="relative w-full h-screen flex items-center justify-center overflow-hidden">
        {/* Imagen de fondo de alta calidad con múltiples overlays */}
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=2400&q=90"
            alt="Grupo de viajeros disfrutando experiencias únicas"
            fill
            className="object-cover scale-105"
            priority
          />
          {/* Overlay con gradiente sofisticado - más oscuro para mejor contraste */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-black/80" />
          <div className="absolute inset-0 bg-gradient-to-r from-cyan-900/40 via-transparent to-teal-900/40" />
          {/* Vignette effect */}
          <div className="absolute inset-0 shadow-[inset_0_0_150px_rgba(0,0,0,0.7)]" />
        </div>

        {/* Partículas flotantes decorativas */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-10 w-96 h-96 bg-cyan-500/10 rounded-full mix-blend-screen filter blur-3xl opacity-50 animate-float" />
          <div
            className="absolute top-1/3 right-20 w-80 h-80 bg-teal-500/10 rounded-full mix-blend-screen filter blur-3xl opacity-40 animate-float"
            style={{ animationDelay: '2s' }}
          />
          <div
            className="absolute bottom-1/4 left-1/3 w-72 h-72 bg-blue-500/10 rounded-full mix-blend-screen filter blur-3xl opacity-30 animate-float"
            style={{ animationDelay: '4s' }}
          />
        </div>

        {/* Contenido del Hero */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="space-y-10">
            {/* Badge superior */}
            <div className="animate-fadeInUp opacity-0 delay-100" style={{ animationFillMode: 'forwards' }}>
              <div className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full">
                <Award className="w-5 h-5 text-cyan-400" />
                <span className="text-white font-semibold text-sm">La plataforma #1 de experiencias en Argentina</span>
              </div>
            </div>

            {/* Título principal con efecto glassmorphism */}
            <div className="animate-fadeInUp opacity-0 delay-200" style={{ animationFillMode: 'forwards' }}>
              <h1 className="text-5xl md:text-7xl lg:text-8xl font-black text-white leading-tight drop-shadow-2xl mb-6">
                Descubrí tu próxima
                <br />
                <span className="bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 bg-clip-text text-transparent animate-gradient">
                  aventura única
                </span>
              </h1>
            </div>

            {/* Subtítulo mejorado */}
            <div className="animate-fadeInUp opacity-0 delay-300" style={{ animationFillMode: 'forwards' }}>
              <p className="text-xl md:text-2xl text-gray-100 max-w-4xl mx-auto leading-relaxed font-medium">
                Explorá los <span className="text-orange-400 font-bold">mejores restaurantes</span> y viví <span className="text-green-400 font-bold">tours inolvidables</span>.
                <br className="hidden md:block" />
                Reservá <span className="text-cyan-400 font-bold">experiencias gastronómicas</span> y <span className="text-emerald-400 font-bold">aventuras turísticas</span> en segundos. <span className="text-white font-bold">Tu próxima experiencia comienza aquí.</span>
              </p>
            </div>

            {/* Estadísticas rápidas */}
            <div className="animate-fadeInUp opacity-0 delay-400" style={{ animationFillMode: 'forwards' }}>
              <div className="flex flex-wrap items-center justify-center gap-8 text-white/90">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center shadow-lg">
                    <Utensils className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <div className="text-2xl font-bold">6+</div>
                    <div className="text-xs text-gray-300">Restaurantes</div>
                  </div>
                </div>
                <div className="h-8 w-px bg-white/20" />
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center shadow-lg">
                    <Plane className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <div className="text-2xl font-bold">5+</div>
                    <div className="text-xs text-gray-300">Tours</div>
                  </div>
                </div>
                <div className="h-8 w-px bg-white/20" />
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-full flex items-center justify-center shadow-lg">
                    <Star className="w-5 h-5 text-white fill-white" />
                  </div>
                  <div className="text-left">
                    <div className="text-2xl font-bold">4.8</div>
                    <div className="text-xs text-gray-300">Rating promedio</div>
                  </div>
                </div>
              </div>
            </div>

            {/* CTAs mejorados */}
            <div className="animate-fadeInUp opacity-0 delay-500" style={{ animationFillMode: 'forwards' }}>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/restaurant"
                  className="group relative px-10 py-5 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold text-lg rounded-2xl shadow-2xl hover:shadow-orange-500/50 transition-all duration-300 hover:scale-105 w-full sm:w-auto overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                  <div className="relative flex items-center justify-center gap-3">
                    <Utensils className="w-6 h-6" />
                    <span>Explorar Restaurantes</span>
                    <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/tour"
                  className="group relative px-10 py-5 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold text-lg rounded-2xl shadow-2xl hover:shadow-green-500/50 transition-all duration-300 hover:scale-105 w-full sm:w-auto overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                  <div className="relative flex items-center justify-center gap-3">
                    <Plane className="w-6 h-6" />
                    <span>Descubrir Tours</span>
                    <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                {!isLoggedIn && (
                  <Link
                    href="/auth/register"
                    className="group px-10 py-5 bg-white/10 backdrop-blur-md border-2 border-white/30 hover:bg-white/20 hover:border-white/50 text-white font-bold text-lg rounded-2xl transition-all duration-300 hover:scale-105 w-full sm:w-auto"
                  >
                    <div className="flex items-center justify-center gap-3">
                      <span>Registrate gratis</span>
                      <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </div>
                  </Link>
                )}
              </div>
            </div>

            {/* Scroll indicator mejorado */}
            <div className="animate-fadeInUp opacity-0 delay-600" style={{ animationFillMode: 'forwards' }}>
              <div className="mt-12 flex flex-col items-center gap-2 animate-bounce">
                <span className="text-white/70 text-sm font-medium">Descubrí más</span>
                <svg
                  className="w-6 h-6 text-cyan-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="3"
                    d="M19 14l-7 7m0 0l-7-7m7 7V3"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CARACTERÍSTICAS - Sección nueva */}
      <section className="py-20 bg-gradient-to-b from-white via-blue-50/30 to-white dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              ¿Por qué VibeTrip?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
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

      {/* CATEGORÍAS - Restaurantes y Tours */}
      <section className="py-20 bg-white dark:bg-gray-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              ¿Qué te gustaría hacer?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Elegí tu próxima aventura
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {[
              {
                name: 'Restaurantes',
                icon: <Utensils className="w-16 h-16" />,
                href: '/restaurant',
                gradient: 'from-orange-500 to-red-500',
                // Fixed display per request
                count: `6+`,
                description: 'Descubrí los mejores sabores de tu ciudad',
              },
              {
                name: 'Tours & Excursiones',
                icon: <Plane className="w-16 h-16" />,
                href: '/tour',
                gradient: 'from-green-500 to-emerald-500',
                // Fixed display per request
                count: `5+`,
                description: 'Explorá destinos y experiencias únicas',
              },
            ].map((category, idx) => (
              <Link
                key={category.name}
                href={category.href}
                className="group relative bg-white dark:bg-gray-800 rounded-3xl p-10 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 overflow-hidden animate-scaleIn"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${category.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                />
                <div className="relative z-10">
                  <div className="text-gray-700 dark:text-gray-300 mb-6 transform group-hover:scale-110 group-hover:text-white transition-all duration-300">
                    {category.icon}
                  </div>
                  <h3 className="text-3xl font-bold mb-3 text-gray-900 dark:text-white group-hover:text-white transition-colors">
                    {category.name}
                  </h3>
                  <p className="text-lg text-gray-600 dark:text-gray-400 group-hover:text-white/90 transition-colors mb-4">
                    {category.description}
                  </p>
                  <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 group-hover:text-white/80 transition-colors">
                    {category.count} opciones disponibles
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* RESTAURANTES Y TOURS DESTACADOS */}
      <section className="py-20 bg-gradient-to-b from-white via-gray-50/50 to-white dark:from-gray-950 dark:via-gray-900/50 dark:to-gray-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="flex items-center justify-center gap-2 mb-4">
              <TrendingUp className="w-8 h-8" style={{ color: '#30CFCF' }} />
              <h2
                className="text-4xl md:text-5xl font-extrabold"
                style={{ color: '#30CFCF' }}
              >
                Lo más popular ahora
              </h2>
            </div>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Las experiencias favoritas de nuestros usuarios
            </p>
          </div>

          {loadingData ? (
            <CenteredLoading size="lg" showText={false} />
          ) : (
            <div className="space-y-16">
              {/* Restaurantes Destacados */}
              {restaurants.length > 0 && (
                <div>
                  <div className="flex items-center gap-3 mb-8">
                    <Utensils className="w-8 h-8 text-orange-500" />
                    <h3 className="text-3xl font-bold text-gray-900 dark:text-white">
                      Restaurantes Destacados
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {restaurants.slice(0, 3).map((restaurant) => (
                      <Link
                        key={restaurant.id}
                        href={`/restaurant/${restaurant.id}`}
                        className="group relative bg-white dark:bg-gray-800 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-500 hover:-translate-y-3 overflow-hidden border border-gray-100 dark:border-gray-700"
                      >
                        {/* Image Container with Overlay */}
                        <div className="aspect-[4/3] relative overflow-hidden bg-gradient-to-br from-orange-100 to-red-100 dark:from-orange-900/20 dark:to-red-900/20">
                          {restaurant.imageUrl ? (
                            <>
                              <Image
                                src={restaurant.imageUrl}
                                alt={restaurant.title}
                                fill
                                className="object-cover group-hover:scale-110 transition-transform duration-700"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              />
                              {/* Gradient Overlay */}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-300" />
                            </>
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-orange-500/10 to-red-500/10">
                              <Utensils className="w-24 h-24 text-orange-300 dark:text-orange-700" />
                            </div>
                          )}

                          {/* Floating Badge */}
                          {restaurant.review_score && (
                            <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-full px-3 py-1.5 shadow-lg flex items-center gap-1.5">
                              <Star className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                              <span className="font-bold text-sm text-gray-900 dark:text-white">
                                {restaurant.review_score.toFixed(1)}
                              </span>
                            </div>
                          )}

                          {/* Category Badge */}
                          <div className="absolute top-4 left-4">
                            <Badge className="bg-orange-500 hover:bg-orange-600 text-white border-0 shadow-lg">
                              <Utensils className="w-3 h-3 mr-1" />
                              Restaurante
                            </Badge>
                          </div>
                        </div>

                        {/* Content */}
                        <div className="p-6">
                          <h4 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 group-hover:text-orange-500 transition-colors line-clamp-1">
                            {restaurant.title}
                          </h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2 leading-relaxed">
                            {restaurant.description || 'Descubre una experiencia gastronómica única con los mejores sabores de la región.'}
                          </p>

                          {/* Info Row */}
                          <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700">
                            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                              <MapPin className="w-4 h-4 text-orange-500" />
                              <span className="font-medium">{restaurant.locality || 'Buenos Aires'}</span>
                            </div>
                            {restaurant.capacity && (
                              <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                                <Users className="w-4 h-4" />
                                <span>{restaurant.capacity} pax</span>
                              </div>
                            )}
                          </div>

                          {/* CTA */}
                          <div className="mt-4 flex items-center text-orange-500 font-semibold text-sm group-hover:gap-2 transition-all">
                            Ver detalles
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                  <div className="text-center mt-8">
                    <Link href="/restaurant">
                      <Button
                        size="lg"
                        className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold px-8"
                      >
                        Ver todos los restaurantes
                      </Button>
                    </Link>
                  </div>
                </div>
              )}

              {/* Tours Destacados */}
              {tours.length > 0 && (
                <div>
                  <div className="flex items-center gap-3 mb-8">
                    <Plane className="w-8 h-8 text-green-500" />
                    <h3 className="text-3xl font-bold text-gray-900 dark:text-white">
                      Tours & Excursiones
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {tours.slice(0, 3).map((tour) => (
                      <Link
                        key={tour.id}
                        href={`/tour/${tour.id}`}
                        className="group relative bg-white dark:bg-gray-800 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-500 hover:-translate-y-3 overflow-hidden border border-gray-100 dark:border-gray-700"
                      >
                        {/* Image Container with Overlay */}
                        <div className="aspect-[4/3] relative overflow-hidden bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900/20 dark:to-emerald-900/20">
                          {tour.imageUrl ? (
                            <>
                              <Image
                                src={tour.imageUrl}
                                alt={tour.title}
                                fill
                                className="object-cover group-hover:scale-110 transition-transform duration-700"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              />
                              {/* Gradient Overlay */}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-300" />
                            </>
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-green-500/10 to-emerald-500/10">
                              <Plane className="w-24 h-24 text-green-300 dark:text-green-700" />
                            </div>
                          )}

                          {/* Price Badge */}
                          {tour.price && (
                            <div className="absolute top-4 right-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-full px-4 py-2 shadow-lg">
                              <span className="font-bold text-lg text-green-600 dark:text-green-400">
                                ${tour.price}
                              </span>
                            </div>
                          )}

                          {/* Category Badge */}
                          <div className="absolute top-4 left-4">
                            <Badge className="bg-green-500 hover:bg-green-600 text-white border-0 shadow-lg">
                              <Plane className="w-3 h-3 mr-1" />
                              Tour
                            </Badge>
                          </div>
                        </div>

                        {/* Content */}
                        <div className="p-6">
                          <h4 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 group-hover:text-green-500 transition-colors line-clamp-1">
                            {tour.title}
                          </h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2 leading-relaxed">
                            {tour.description || 'Vive una aventura inolvidable explorando los destinos más fascinantes.'}
                          </p>

                          {/* Info Row */}
                          <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700">
                            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                              <MapPin className="w-4 h-4 text-green-500" />
                              <span className="font-medium">{tour.locality || tour.country || 'Argentina'}</span>
                            </div>
                            {tour.duration && (
                              <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                                <Clock className="w-4 h-4" />
                                <span>{tour.duration}h</span>
                              </div>
                            )}
                          </div>

                          {/* CTA */}
                          <div className="mt-4 flex items-center text-green-500 font-semibold text-sm group-hover:gap-2 transition-all">
                            Ver detalles
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                  <div className="text-center mt-12">
                    <Link href="/tour">
                      <Button
                        size="lg"
                        className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold px-10 py-6 text-lg rounded-full shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105"
                      >
                        Ver todos los tours
                        <ChevronRight className="w-5 h-5 ml-2" />
                      </Button>
                    </Link>
                  </div>
                </div>
              )}

              {/* Empty State */}
              {restaurants.length === 0 && tours.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-950/20 dark:to-teal-950/20 rounded-3xl border border-gray-200 dark:border-gray-700">
                  <div className="w-24 h-24 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-full flex items-center justify-center mb-6 shadow-xl">
                    <Search className="w-12 h-12 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
                    No hay contenido disponible
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-8 text-center max-w-md">
                    Estamos trabajando para traerte las mejores experiencias. Vuelve pronto para descubrir restaurantes y tours increíbles.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* TESTIMONIOS - Mejorado */}
      <section className="py-20 bg-gradient-to-b from-white via-blue-50/40 to-white dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-4"
              style={{ color: '#30CFCF' }}
            >
              Lo que dicen los viajeros
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Historias reales de personas como vos
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {topReviews.length > 0 ? (
              topReviews.slice(0, 3).map((review, idx) => {
                // Mapear score a rating de estrellas (score parece ser 0-2, mapeamos a 3-5 estrellas)
                const rating = review.score === 2 ? 5 : review.score === 1 ? 3 : 4;
                // Obtener nombre del turista o usar email
                const displayName = review.tourist_first_name && review.tourist_last_name
                  ? `${review.tourist_first_name} ${review.tourist_last_name}`
                  : review.tourist_first_name || review.tourist_email.split('@')[0];
                // Avatar mockeado - usar diferentes imágenes para cada índice
                const avatarImages = [
                  'https://i.pravatar.cc/150?img=1',
                  'https://i.pravatar.cc/150?img=12',
                  'https://i.pravatar.cc/150?img=5',
                ];
                const avatarUrl = avatarImages[idx % avatarImages.length];

                return (
                  <div
                    key={`${review.tourist_email}-${idx}`}
                    className="bg-white dark:bg-gray-800 rounded-3xl p-8 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 animate-fadeInUp"
                    style={{ animationDelay: `${idx * 0.2}s` }}
                  >
                    <div className="flex items-center gap-4 mb-6">
                      <div className="relative w-16 h-16 rounded-full overflow-hidden ring-4 ring-blue-100 dark:ring-blue-900">
                        <Image
                          src={avatarUrl}
                          alt={displayName}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg text-gray-900 dark:text-white">
                          {displayName}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Viajero
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-1 mb-4">
                      {[...Array(rating)].map((_, i) => (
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

                    <h5 className="font-bold text-base text-gray-900 dark:text-white mb-2">
                      {review.title}
                    </h5>

                    <p className="text-gray-700 dark:text-gray-300 leading-relaxed italic line-clamp-4">
                      &ldquo;{review.body}&rdquo;
                    </p>
                  </div>
                );
              })
            ) : (
              // Fallback si no hay reseñas del endpoint
              [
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
              ))
            )}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      {!isLoggedIn && (
        <section className="py-20 bg-gradient-to-b from-white via-blue-50/30 to-white dark:from-gray-950 dark:via-gray-900/50 dark:to-gray-950">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2
              className="text-4xl md:text-5xl font-extrabold mb-6"
              style={{ color: '#30CFCF' }}
            >
              ¿Listo para comenzar tu aventura?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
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
