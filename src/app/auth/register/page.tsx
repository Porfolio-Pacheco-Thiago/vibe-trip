'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  EyeIcon,
  EyeOffIcon,
  Mail,
  Lock,
  User,
  Building2,
  ArrowRight,
  CheckCircle,
} from 'lucide-react';
// import Image from 'next/image';
import { authService } from '@/services/authService';
import { useRouter } from 'next/navigation';

interface FormData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  establishmentName?: string;
  accountType: 'tourist' | 'establishment';
}

export default function RegisterPage() {
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    establishmentName: '',
    accountType: 'tourist',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ [k: string]: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  // Simulación de emails ya registrados
  const registeredEmails = ['test@demo.com', 'usuario@ejemplo.com'];

  const validateEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validatePassword = (password: string) => {
    // Al menos 8 caracteres, un número y un caracter especial
    return (
      password.length >= 8 &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9]/.test(password)
    );
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Submit presionado', formData);
    const newErrors: { [k: string]: string } = {};

    if (!formData.email)
      newErrors.email = 'El correo electrónico es obligatorio';
    else if (!validateEmail(formData.email))
      newErrors.email = 'Correo inválido';
    else if (registeredEmails.includes(formData.email.trim().toLowerCase()))
      newErrors.email = 'El correo ya está registrado';

    if (!formData.password) newErrors.password = 'La contraseña es obligatoria';
    else if (formData.password.length < 8)
      newErrors.password = 'Debe tener al menos 8 caracteres';
    else if (!/[0-9]/.test(formData.password))
      newErrors.password = 'Debe tener al menos un número';
    else if (!/[^A-Za-z0-9]/.test(formData.password))
      newErrors.password = 'Debe tener al menos un carácter especial';

    // Validaciones específicas según tipo de cuenta
    if (formData.accountType === 'tourist') {
      if (formData.firstName && formData.firstName.length < 2)
        newErrors.firstName = 'El nombre es muy corto';
      if (formData.lastName && formData.lastName.length < 2)
        newErrors.lastName = 'El apellido es muy corto';
    } else {
      // Para establecimiento, el nombre es obligatorio
      if (!formData.establishmentName)
        newErrors.establishmentName =
          'El nombre del establecimiento es obligatorio';
      else if (formData.establishmentName.length < 2)
        newErrors.establishmentName =
          'El nombre del establecimiento es muy corto';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    setErrors({});
    setSuccess(false);
    try {
      if (formData.accountType === 'tourist') {
        console.log('Llamando a registerTourist');
        await authService.registerTourist({
          email: formData.email,
          password: formData.password,
          firstName: formData.firstName,
          lastName: formData.lastName,
        });
      } else {
        console.log('Llamando a registerEstablishment');
        await authService.registerEstablishment({
          email: formData.email,
          password: formData.password,
          name: formData.establishmentName || '',
        });
        // Login automático tras registro
        const loginResp = await authService.login({
          email: formData.email,
          password: formData.password,
        });
        if (loginResp?.access_token) {
          localStorage.setItem('access_token', loginResp.access_token);
          await new Promise((resolve) => setTimeout(resolve, 100));
          // Forzar recarga completa para que el contexto global lea el token
          window.location.href = '/establishment/profile/edit';
          return;
        } else {
          setErrors({ general: 'No se pudo iniciar sesión automáticamente. Intenta iniciar sesión manualmente.' });
          return;
        }
      }
      setSuccess(true);
      setFormData({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        establishmentName: '',
        accountType: 'tourist',
      });
      setTimeout(() => {
        setSuccess(false);
        if (formData.accountType === 'establishment') {
          router.push('/establishment/profile/edit');
        } else {
          router.push('/auth/login');
        }
      }, 2000);
    } catch (err) {
      const errorMsg =
        typeof err === 'object' && err !== null && 'message' in err
          ? (err as { message: string }).message
          : 'An unexpected error occurred during registration. Please try again later.';
      // Mostrar el error general en la UI (usar la clave 'general' que ya se renderiza)
      setErrors({ general: errorMsg });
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
              ¡Únete a VibeTrip!
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-lg">
              Creá tu cuenta y comenzá tu aventura
            </p>
          </div>

          {/* Formulario */}
          <div
            className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md rounded-3xl p-8 shadow-2xl border border-gray-200 dark:border-gray-700 animate-fadeInUp"
            style={{ animationDelay: '0.2s' }}
          >
            <form
              onSubmit={handleSubmit}
              className="space-y-6"
              autoComplete="off"
            >
              {/* Campos dinámicos según tipo de cuenta */}
              {formData.accountType === 'tourist' ? (
                // Nombre y Apellido para turistas
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-gray-700 dark:text-gray-300 font-semibold text-sm">
                      Nombre{' '}
                      <span className="text-gray-500 dark:text-gray-400">
                        (opcional)
                      </span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <User className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                      </div>
                      <input
                        type="text"
                        value={formData.firstName}
                        onChange={(e) =>
                          handleInputChange('firstName', e.target.value)
                        }
                        placeholder="Tu nombre"
                        className="w-full pl-12 pr-4 py-4 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-2xl text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300"
                        autoComplete="off"
                      />
                    </div>
                    {errors.firstName && (
                      <p className="text-red-500 dark:text-red-400 text-sm">
                        {errors.firstName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-gray-700 dark:text-gray-300 font-semibold text-sm">
                      Apellido{' '}
                      <span className="text-gray-500 dark:text-gray-400">
                        (opcional)
                      </span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <User className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                      </div>
                      <input
                        type="text"
                        value={formData.lastName}
                        onChange={(e) =>
                          handleInputChange('lastName', e.target.value)
                        }
                        placeholder="Tu apellido"
                        className="w-full pl-12 pr-4 py-4 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-2xl text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300"
                        autoComplete="off"
                      />
                    </div>
                    {errors.lastName && (
                      <p className="text-red-500 dark:text-red-400 text-sm">
                        {errors.lastName}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                // Nombre del Establecimiento para establecimientos
                <div className="space-y-2">
                  <label className="text-gray-700 dark:text-gray-300 font-semibold text-sm">
                    Nombre del Establecimiento{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Building2 className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                    </div>
                    <input
                      type="text"
                      value={formData.establishmentName}
                      onChange={(e) =>
                        handleInputChange('establishmentName', e.target.value)
                      }
                      placeholder="Nombre de tu establecimiento"
                      className="w-full pl-12 pr-4 py-4 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-2xl text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all duration-300"
                      autoComplete="off"
                    />
                  </div>
                  {errors.establishmentName && (
                    <p className="text-red-500 dark:text-red-400 text-sm">
                      {errors.establishmentName}
                    </p>
                  )}
                </div>
              )}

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
                <p className="text-gray-500 dark:text-gray-400 text-xs">
                  Mínimo 8 caracteres, un número y un carácter especial
                </p>
                {errors.password && (
                  <p className="text-red-500 dark:text-red-400 text-sm">
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Tipo de cuenta */}
              <div className="space-y-3">
                <label className="text-gray-700 dark:text-gray-300 font-semibold text-sm">
                  Tipo de cuenta
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleInputChange('accountType', 'tourist')}
                    className={`p-4 rounded-2xl border-2 transition-all duration-300 flex items-center justify-center space-x-2 ${
                      formData.accountType === 'tourist'
                        ? 'bg-cyan-100 dark:bg-cyan-900/30 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                        : 'bg-gray-50 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
                    }`}
                  >
                    <User className="w-5 h-5" />
                    <span className="font-medium">Turista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleInputChange('accountType', 'establishment')
                    }
                    className={`p-4 rounded-2xl border-2 transition-all duration-300 flex items-center justify-center space-x-2 ${
                      formData.accountType === 'establishment'
                        ? 'bg-cyan-100 dark:bg-cyan-900/30 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                        : 'bg-gray-50 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                    <span className="font-medium">Establecimiento</span>
                  </button>
                </div>
              </div>

              {/* Botón de envío */}
              <button
                type="submit"
                disabled={!isFormValid || isLoading}
                className="w-full py-4 text-white font-bold text-lg rounded-2xl shadow-2xl hover:shadow-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center space-x-2"
                style={{ backgroundColor: '#30CFCF' }}
                data-testid="register-submit-btn"
              >
                {isLoading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Creando cuenta...</span>
                  </>
                ) : (
                  <>
                    <span>Crear Cuenta</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              {/* Mensaje de error general */}
              {errors.general && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-4 text-red-700 dark:text-red-400 text-center">
                  <div className="flex items-center justify-center space-x-2">
                    <svg
                      className="w-5 h-5"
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
                    <span className="font-medium">{errors.general}</span>
                  </div>
                </div>
              )}

              {/* Mensaje de éxito */}
              {success && (
                <div className="bg-green-100 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl p-4 text-green-500 dark:text-green-400 text-center">
                  <div className="flex items-center justify-center space-x-2">
                    <CheckCircle className="w-5 h-5" />
                    <span className="font-medium">
                      ¡Cuenta creada exitosamente! Ya podés iniciar sesión.
                    </span>
                  </div>
                </div>
              )}
            </form>

            {/* Enlace a login */}
            <div className="mt-8 text-center">
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                ¿Ya tenés cuenta?{' '}
                <Link
                  href="/auth/login"
                  className="font-bold transition-colors duration-200 hover:underline"
                  style={{ color: '#30CFCF' }}
                >
                  Iniciar sesión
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
              Al crear una cuenta, aceptás nuestros{' '}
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
