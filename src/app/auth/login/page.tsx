'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  EyeIcon,
  EyeOffIcon,
  Mail,
  Lock,
  ArrowRight,
  CircleAlert,
  // Sparkles,
} from 'lucide-react';
// import Image from 'next/image';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Alert, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { getErrorMessage } from '@/lib/error-handler';
import { authService } from '@/services/authService';
import { useAuth } from '@/contexts/auth-context';

interface FormData {
  email: string;
  password: string;
}

interface LoginErrors extends Partial<FormData> {
  server?: string;
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isUnverified, setIsUnverified] = useState(false);

  const validateEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validatePassword = (password: string) => password.length >= 6;

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Partial<FormData> = {};
    setGeneralError(null);
    setIsUnverified(false);

    if (!formData.email)
      newErrors.email = 'El correo electrónico es obligatorio';
    else if (!validateEmail(formData.email))
      newErrors.email = 'Correo inválido';

    if (!formData.password) newErrors.password = 'La contraseña es obligatoria';
    else if (!validatePassword(formData.password))
      newErrors.password = 'Debe tener al menos 6 caracteres';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.login({
        email: formData.email,
        password: formData.password,
      });

      if (res && typeof res === 'object' && 'access_token' in res) {
        const accessToken = res.access_token;

        // Obtener datos del usuario y su role desde /api/v1/auth/me
        let userRole: 'tourist' | 'company' = 'tourist';
        let userEmail = formData.email;
        let userName = '';
        let userPhone = '';
        let userFirstName = '';
        let userLastName = '';
        let userGamificationPoints = 0;

        try {
          const profile = await authService.getCurrentProfile(accessToken);

          if (profile && typeof profile === 'object') {
            const profileData = profile as Record<string, unknown>;
            // Map API role "owner" to frontend role "company"
            const apiRole = profileData.role as string;
            userRole =
              apiRole === 'owner'
                ? 'company'
                : 'tourist';
            userEmail = (profileData.email as string) || userEmail;
            userName = (profileData.name as string) || '';
            userPhone = (profileData.phone as string) || '';
            userFirstName = (profileData.first_name as string) || '';
            userLastName = (profileData.last_name as string) || '';
            userGamificationPoints = (profileData.gamification_points as number) || 0;
          }
        } catch (err) {
          // Si falla, intentar detectar el role con el método
          userRole = await authService.detectUserType(accessToken);
        }

        const userPayload = {
          email: userEmail,
          name: userName,
          role: userRole,
          phone: userPhone,
          first_name: userFirstName,
          last_name: userLastName,
          gamification_points: userGamificationPoints,
        };

        login(userPayload, accessToken, rememberMe);

        // Check if there's a redirect parameter (next or redirect)
        const redirectPath = searchParams.get('next') || searchParams.get('redirect');

        if (redirectPath) {
          // Redirect to the original page
          router.push(decodeURIComponent(redirectPath));
        } else {
          // Redirigir según el rol del usuario (default behavior)
          if (userRole === 'company') {
            router.push('/company');
          } else {
            router.push('/');
          }
        }
      }
    } catch (err) {
      const errorMsg = getErrorMessage(err);

      // Check if error is about unverified email
      if (errorMsg.toLowerCase().includes('no se ha verificado') ||
        errorMsg.toLowerCase().includes('not verified') ||
        errorMsg.toLowerCase().includes('verificar')) {
        setIsUnverified(true);
      }

      setGeneralError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid =
    formData.email &&
    formData.password &&
    validateEmail(formData.email) &&
    validatePassword(formData.password);

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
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
        .animate-shimmer {
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.2),
            transparent
          );
          background-size: 1000px 100%;
          animation: shimmer 2s infinite;
        }
      `}</style>

      {/* Efectos decorativos flotantes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-cyan-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float" />
        <div
          className="absolute top-40 right-10 w-72 h-72 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float"
          style={{ animationDelay: '2s' }}
        />
        <div
          className="absolute -bottom-32 left-1/3 w-72 h-72 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float"
          style={{ animationDelay: '4s' }}
        />
      </div>

      {/* Contenido principal */}
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          {/* Título */}
          <div className="text-center mb-8 animate-fadeInUp">
            <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white mb-2">
              ¡Bienvenido de vuelta!
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-lg">
              Iniciá sesión para continuar tu aventura
            </p>
          </div>

          {/* Formulario */}
          <div
            className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md rounded-3xl p-8 shadow-2xl border border-gray-200 dark:border-gray-700 animate-fadeInUp"
            style={{ animationDelay: '0.2s' }}
          >
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email */}
              <div className="space-y-2">
                <label className="text-gray-700 dark:text-gray-300 font-semibold text-sm">
                  Correo electrónico
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                  </div>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    placeholder="tu@email.com"
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-2xl text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300"
                    autoComplete="email"
                  />
                </div>
                {errors.email && (
                  <p className="text-red-500 dark:text-red-400 text-sm">
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Contraseña */}
              <div className="space-y-2">
                <label className="text-gray-700 dark:text-gray-300 font-semibold text-sm">
                  Contraseña
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) =>
                      handleInputChange('password', e.target.value)
                    }
                    placeholder="Tu contraseña"
                    className="w-full pl-12 pr-12 py-4 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-2xl text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOffIcon className="w-5 h-5" />
                    ) : (
                      <EyeIcon className="w-5 h-5" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-red-500 dark:text-red-400 text-sm">
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Recordarme */}
              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-5 h-5 rounded border-gray-300 dark:border-gray-600 text-cyan-600 focus:ring-cyan-500 focus:ring-offset-0 cursor-pointer"
                  />
                  <span className="text-gray-700 dark:text-gray-300 text-sm font-medium">
                    Recordarme
                  </span>
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 text-sm font-medium transition-colors"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>

              {/* Botón de envío */}
              <button
                type="submit"
                disabled={!isFormValid || isLoading}
                className="w-full py-4 text-white font-bold text-lg rounded-2xl shadow-2xl hover:shadow-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center space-x-2"
                style={{ backgroundColor: '#30CFCF' }}
              >
                {isLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Iniciando sesión...</span>
                  </>
                ) : (
                  <>
                    <span>Iniciar Sesión</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              {/* Mensaje de error general */}
              {generalError && (
                <div className="space-y-3">
                  <Alert variant="destructive" appearance="light" close={true} onClose={() => { setGeneralError(null); setIsUnverified(false); }}>
                    <AlertIcon>
                      <CircleAlert />
                    </AlertIcon>
                    <AlertTitle>{generalError}</AlertTitle>
                  </Alert>

                  {/* Botón para verificar email si no está verificado */}
                  {isUnverified && (
                    <button
                      type="button"
                      onClick={() => router.push(`/auth/verify-email?email=${encodeURIComponent(formData.email)}`)}
                      className="w-full py-2.5 text-sm font-medium rounded-xl border-2 transition-all duration-300 hover:scale-[1.02] flex items-center justify-center space-x-2"
                      style={{
                        borderColor: 'transparent',
                        color: '#30CFCF',
                        backgroundColor: 'transparent'
                      }}
                    >
                      <Mail className="w-4 h-4" />
                      <span>Verificar mi email</span>
                    </button>
                  )}
                </div>
              )}
            </form>

            {/* Enlace a registro */}
            <div className="mt-8 text-center">
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                ¿No tenés cuenta?{' '}
                <Link
                  href="/auth/register"
                  className="font-bold transition-colors duration-200 hover:underline"
                  style={{ color: '#30CFCF' }}
                >
                  Crear cuenta gratis
                </Link>
              </p>
            </div>
          </div>

          {/* Footer */}
          <div
            className="text-center mt-8 animate-fadeInUp"
            style={{ animationDelay: '0.4s' }}
          >
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              Al iniciar sesión, aceptás nuestros{' '}
              <Link
                href="/terms"
                className="text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Términos de Servicio
              </Link>{' '}
              y{' '}
              <Link
                href="/privacy"
                className="text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Política de Privacidad
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
