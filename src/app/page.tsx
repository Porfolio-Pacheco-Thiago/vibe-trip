export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-vibetrip-50 via-white to-gray-50">
      {/* Hero Section */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-4 sm:mb-6 lg:mb-8">
            Bienvenido a{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-vibetrip-400 to-vibetrip-600">
              VibeTripFront
            </span>
          </h1>
          
          <p className="text-lg sm:text-xl text-gray-600 mb-6 sm:mb-8 lg:mb-10 max-w-2xl mx-auto">
            Descubre los mejores destinos, encuentra experiencias únicas y planifica tu próxima aventura
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button className="w-full sm:w-auto px-6 py-3 sm:px-8 sm:py-4 bg-vibetrip-400 text-white font-medium rounded-lg hover:bg-vibetrip-500 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5">
              Explorar Destinos
            </button>
            <a 
              href="/auth/register"
              className="w-full sm:w-auto px-6 py-3 sm:px-8 sm:py-4 bg-white text-vibetrip-600 font-medium rounded-lg border-2 border-vibetrip-400 hover:bg-vibetrip-50 transition-all duration-200 shadow-md hover:shadow-lg inline-block text-center"
            >
              Registrarse
            </a>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-white">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="text-center mb-8 sm:mb-12 lg:mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
              ¿Por qué elegir VibeTripFront?
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-2xl mx-auto">
              La plataforma más completa para planificar tus viajes
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            <div className="p-6 sm:p-8 bg-gray-50 rounded-xl text-center hover:shadow-lg transition-shadow duration-200">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-vibetrip-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                <span className="text-vibetrip-600 text-xl sm:text-2xl">🗺️</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-2 sm:mb-3">
                Destinos Únicos
              </h3>
              <p className="text-sm sm:text-base text-gray-600">
                Descubre lugares increíbles con reseñas auténticas
              </p>
            </div>

            <div className="p-6 sm:p-8 bg-gray-50 rounded-xl text-center hover:shadow-lg transition-shadow duration-200">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-travel-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                <span className="text-travel-600 text-xl sm:text-2xl">⭐</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-2 sm:mb-3">
                Reseñas Verificadas
              </h3>
              <p className="text-sm sm:text-base text-gray-600">
                Opiniones honestas para mejores decisiones
              </p>
            </div>

            <div className="p-6 sm:p-8 bg-gray-50 rounded-xl text-center hover:shadow-lg transition-shadow duration-200">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                <span className="text-primary-600 text-xl sm:text-2xl">🎯</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-2 sm:mb-3">
                Personalizadas
              </h3>
              <p className="text-sm sm:text-base text-gray-600">
                Sugerencias adaptadas a tus gustos
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-gradient-to-r from-vibetrip-400 to-vibetrip-600">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 text-center">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-4 sm:mb-6">
            ¿Listo para tu próxima aventura?
          </h2>
          <p className="text-lg sm:text-xl text-vibetrip-100 mb-6 sm:mb-8 max-w-2xl mx-auto">
            Únete a miles de viajeros que ya confían en VibeTripFront
          </p>
          <button className="w-full sm:w-auto px-6 py-3 sm:px-8 sm:py-4 bg-white text-vibetrip-600 font-semibold rounded-lg hover:bg-gray-50 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5">
            Comenzar Ahora
          </button>
        </div>
      </section>
    </main>
  );
}
