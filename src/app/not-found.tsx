import Link from 'next/link';
import Image from 'next/image';
import { Home, Search, ArrowLeft, Compass, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#30cfcf]/10 via-white to-[#bfa2ff]/10 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 flex items-center justify-center p-4">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#30cfcf]/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#bfa2ff]/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-[#ffd166]/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="relative max-w-4xl w-full">
        <div className="text-center space-y-8">
          {/* Logo animado */}
          <div className="flex justify-center mb-8 animate-bounce">
            <div className="relative w-32 h-32 lg:w-40 lg:h-40">
              <div className="absolute inset-0 bg-gradient-to-br from-[#30cfcf] to-[#bfa2ff] rounded-3xl blur-xl opacity-50 animate-pulse"></div>
              <div className="relative w-full h-full bg-white dark:bg-gray-800 rounded-3xl shadow-2xl flex items-center justify-center p-4">
                <Image
                  src="/images/logo_celeste.png"
                  alt="VibeTrip Logo"
                  width={120}
                  height={120}
                  className="object-contain dark:hidden"
                  priority
                />
                <Image
                  src="/images/logo_blanco.png"
                  alt="VibeTrip Logo"
                  width={120}
                  height={120}
                  className="object-contain hidden dark:block"
                  priority
                />
              </div>
            </div>
          </div>

          {/* Código de error con efecto 3D */}
          <div className="relative">
            <h1 className="text-[180px] md:text-[250px] font-black leading-none">
              <span className="bg-gradient-to-br from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] bg-clip-text text-transparent drop-shadow-2xl">
                404
              </span>
            </h1>
            <div className="absolute inset-0 bg-gradient-to-br from-[#30cfcf]/20 to-[#bfa2ff]/20 blur-3xl -z-10 scale-150"></div>
          </div>

          {/* Mensaje principal */}
          <div className="space-y-4 -mt-8">
            <h2 className="text-3xl md:text-5xl font-black bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
              ¡Ups! Página no encontrada
            </h2>
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed">
              Parece que te has perdido en tu aventura. La página que buscás no existe o fue movida a otra ubicación.
            </p>
          </div>

          {/* Iconos decorativos */}
          <div className="flex justify-center gap-6 py-8">
            <div className="w-16 h-16 bg-gradient-to-br from-[#30cfcf]/20 to-[#28b5b5]/20 rounded-2xl flex items-center justify-center animate-bounce">
              <MapPin className="w-8 h-8 text-[#30cfcf]" />
            </div>
            <div className="w-16 h-16 bg-gradient-to-br from-[#bfa2ff]/20 to-[#9f82ff]/20 rounded-2xl flex items-center justify-center animate-bounce" style={{ animationDelay: '0.1s' }}>
              <Compass className="w-8 h-8 text-[#bfa2ff]" />
            </div>
            <div className="w-16 h-16 bg-gradient-to-br from-[#ffd166]/20 to-[#ffb833]/20 rounded-2xl flex items-center justify-center animate-bounce" style={{ animationDelay: '0.2s' }}>
              <Search className="w-8 h-8 text-[#ffd166]" />
            </div>
          </div>

          {/* Botones de acción */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4">
            <Link href="/">
              <Button 
                size="lg"
                className="w-full sm:w-auto h-14 px-8 bg-gradient-to-r from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] hover:from-[#28b5b5] hover:via-[#30cfcf] hover:to-[#9f82ff] text-white font-bold text-lg shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105"
              >
                <Home className="w-5 h-5 mr-2" />
                Volver al Inicio
              </Button>
            </Link>
            
            <Link href="/restaurant">
              <Button 
                size="lg"
                variant="outline"
                className="w-full sm:w-auto h-14 px-8 border-2 border-[#30cfcf]/30 hover:border-[#30cfcf] hover:bg-[#30cfcf]/10 font-semibold text-lg transition-all duration-300 hover:scale-105"
              >
                <Search className="w-5 h-5 mr-2" />
                Explorar Restaurantes
              </Button>
            </Link>
          </div>

          {/* Sugerencias adicionales */}
          <div className="pt-12 border-t border-gray-200 dark:border-gray-800 mt-12">
            <p className="text-sm text-gray-500 dark:text-gray-500 mb-4 font-medium">
              ¿Necesitás ayuda para encontrar algo?
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/restaurant" className="text-sm text-[#30cfcf] hover:text-[#28b5b5] font-semibold transition-colors underline underline-offset-4">
                Restaurantes
              </Link>
              <span className="text-gray-300 dark:text-gray-700">•</span>
              <Link href="/tour" className="text-sm text-[#30cfcf] hover:text-[#28b5b5] font-semibold transition-colors underline underline-offset-4">
                Tours
              </Link>
              <span className="text-gray-300 dark:text-gray-700">•</span>
              <Link href="/" className="text-sm text-[#30cfcf] hover:text-[#28b5b5] font-semibold transition-colors underline underline-offset-4">
                Inicio
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
