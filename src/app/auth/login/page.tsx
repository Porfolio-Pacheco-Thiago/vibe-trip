'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import Image from 'next/image';
import { authService } from '@/services/authService';
import { useAuth } from '@/contexts/auth-context';

interface FormData {
  email: string;
  password: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState<Partial<FormData>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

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
      
      // Guardar en el contexto con opción de recordar
      if (res && typeof res === 'object' && 'access_token' in res) {
        const accessToken = (res as { access_token: string }).access_token;
        
        // Usar el contexto de autenticación
        login(
          { email: formData.email },
          accessToken,
          rememberMe
        );
        
        // Redirigir a la pantalla principal
        router.push('/');
      }
    } catch (err) {
      const errorMsg = typeof err === 'object' && err !== null && 'message' in err ? (err as { message?: string }).message : undefined;
      setGeneralError(errorMsg || 'Error al iniciar sesión');
    }
    setIsLoading(false);
  };

  const isFormValid =
    formData.email &&
    formData.password &&
    validateEmail(formData.email) &&
    validatePassword(formData.password);

  return (
    <div
      className="min-h-dvh grid place-items-center text-white"
      style={{
        backgroundImage: "url('/images/fondo.jpeg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <div className="w-full max-w-[90%] sm:max-w-sm px-4 py-6 sm:p-6">
        {/* Logo */}
        <div className="flex justify-center mb-6 sm:mb-8">
          <Image
            src="/images/logo_blanco.png"
            alt="VibeTripFront Logo"
            width={96} // h-24 aprox en px
            height={96}
            className="h-24 w-auto"
          />
        </div>

        <form className="grid gap-3" onSubmit={handleSubmit}>
          {/* Email */}
          <label className="grid gap-1 mb-6">
            <span className="text-lg font-bold text-white">
              Correo electrónico
            </span>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              placeholder=""
              className="rounded-full px-3 py-2 text-black font-bold"
              autoComplete="email"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                color: 'black',
                fontWeight: 'bold',
                borderColor: errors.email
                  ? 'rgba(239, 68, 68, 0.8)'
                  : 'rgba(255, 255, 255, 0.5)',
                borderWidth: '0.5px',
              }}
            />
            {errors.email && (
              <p className="text-sm text-red-400 mt-1">{errors.email}</p>
            )}
          </label>

          {/* Contraseña */}
          <label className="grid gap-1 mb-8">
            <span className="text-lg font-bold text-white">Contraseña</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={(e) => handleInputChange('password', e.target.value)}
                placeholder=""
                className="rounded-full px-3 py-2 pr-10 text-black font-bold w-full"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.2)',
                  color: 'black',
                  fontWeight: 'bold',
                  borderColor: errors.password
                    ? 'rgba(239, 68, 68, 0.8)'
                    : 'rgba(255, 255, 255, 0.5)',
                  borderWidth: '0.5px',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2 text-white/70 hover:text-white"
              >
                {showPassword ? (
                  <EyeOffIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ) : (
                  <EyeIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                )}
              </button>
            </div>
            <span className="text-xs mt-1 text-left text-white opacity-70">
              La contraseña debe tener al menos 6 caracteres.
            </span>
            {errors.password && (
              <p className="text-sm text-red-400 mt-1">{errors.password}</p>
            )}
          </label>

          {/* Checkbox Recordarme */}
          <label className="flex items-center gap-2 mb-4 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-white/50 text-[#6BC8C4] focus:ring-[#6BC8C4] focus:ring-offset-0 cursor-pointer"
            />
            <span className="text-sm text-white font-medium">
              Recordarme (mantener sesión abierta)
            </span>
          </label>

          {/* Botón Iniciar Sesión */}
          <button
            type="submit"
            disabled={!isFormValid || isLoading}
            className="mt-2 mx-4 sm:mx-10 shadow-lg rounded-full px-3 py-2.5 sm:py-3 hover:bg-gray-50 disabled:opacity-50 cursor-pointer font-bold w-auto"
            style={{
              backgroundColor: '#6BC8C4',
              color: 'white',
              fontWeight: 'bold',
              borderColor: 'rgba(255, 255, 255, 0.5)',
              borderWidth: '0.5px',
            }}
          >
            {isLoading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
          </button>

          {/* Mensaje de error general */}
          {generalError && (
            <div className="mt-3 text-center text-red-300 font-semibold text-base bg-red-900/30 rounded-xl py-2 px-4">
              {generalError}
            </div>
          )}

          {/* Enlace Crear Cuenta */}
          <div className="text-center mt-4">
            <Link
              href="/auth/register"
              className="text-white hover:text-[#6BC8C4] font-medium text-sm transition-colors duration-200"
            >
              ¿No tienes cuenta?{' '}
              <span className="font-bold underline underline-offset-2">
                Crear cuenta
              </span>
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
