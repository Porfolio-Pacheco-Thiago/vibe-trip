'use client';

import { useState } from 'react';
import Link from 'next/link';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { authService } from '@/services/authService';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

interface FormData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  accountType: 'tourist' | 'establishment';
}

export default function RegisterPage() {
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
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

    if (formData.firstName && formData.firstName.length < 2)
      newErrors.firstName = 'El nombre es muy corto';
    if (formData.lastName && formData.lastName.length < 2)
      newErrors.lastName = 'El apellido es muy corto';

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
        });
      }
      setSuccess(true);
      setFormData({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        accountType: 'tourist',
      });
      setTimeout(() => {
        setSuccess(false);
        router.push('/auth/login');
      }, 2000);
    } catch (err) {
      // Manejo seguro para tipo unknown
      const errorMsg =
        typeof err === 'object' && err !== null && 'message' in err
          ? (err as { message?: string }).message
          : undefined;
      if (errorMsg === 'Email ya registrado') {
        setErrors({ email: 'El correo ya está registrado' });
      } else {
        setErrors({ general: errorMsg || 'Error al registrar' });
      }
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
            width={176} // h-44 aprox en px
            height={176}
            className="h-24 sm:h-44 w-auto"
          />
        </div>

        <form className="grid gap-3" onSubmit={handleSubmit} autoComplete="off">
          {/* Nombre (opcional) */}
          <label className="grid gap-1 mb-4">
            <span className="text-lg font-bold text-white">
              Nombre{' '}
              <span className="text-xs font-normal text-white/60">
                (opcional)
              </span>
            </span>
            <input
              type="text"
              value={formData.firstName}
              onChange={(e) => handleInputChange('firstName', e.target.value)}
              placeholder=""
              className="rounded-full px-3 py-2 text-black font-bold"
              autoComplete="off"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                color: 'black',
                fontWeight: 'bold',
                borderColor: errors.firstName
                  ? 'rgba(239, 68, 68, 0.8)'
                  : 'rgba(255, 255, 255, 0.5)',
                borderWidth: '0.5px',
              }}
            />
            {errors.firstName && (
              <p className="text-sm text-red-400 mt-1">{errors.firstName}</p>
            )}
          </label>

          {/* Apellido (opcional) */}
          <label className="grid gap-1 mb-4">
            <span className="text-lg font-bold text-white">
              Apellido{' '}
              <span className="text-xs font-normal text-white/60">
                (opcional)
              </span>
            </span>
            <input
              type="text"
              value={formData.lastName}
              onChange={(e) => handleInputChange('lastName', e.target.value)}
              placeholder=""
              className="rounded-full px-3 py-2 text-black font-bold"
              autoComplete="off"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                color: 'black',
                fontWeight: 'bold',
                borderColor: errors.lastName
                  ? 'rgba(239, 68, 68, 0.8)'
                  : 'rgba(255, 255, 255, 0.5)',
                borderWidth: '0.5px',
              }}
            />
            {errors.lastName && (
              <p className="text-sm text-red-400 mt-1">{errors.lastName}</p>
            )}
          </label>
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
          <label className="grid gap-1 mb-6">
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
              La contraseña debe tener al menos 8 caracteres, un número y un
              carácter especial.
            </span>
            {errors.password && (
              <p className="text-sm text-red-400 mt-1">{errors.password}</p>
            )}
          </label>

          {/* Tipo de cuenta */}
          <label className="grid gap-1 mb-8">
            <span className="text-lg font-bold text-white">Tipo de cuenta</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleInputChange('accountType', 'tourist')}
                className={`py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium border transition ${
                  formData.accountType === 'tourist'
                    ? 'bg-[#6BC8C4] text-white border-[#6BC8C4]'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
                }`}
              >
                Turista
              </button>
              <button
                type="button"
                onClick={() =>
                  handleInputChange('accountType', 'establishment')
                }
                className={`py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium border transition ${
                  formData.accountType === 'establishment'
                    ? 'bg-[#6BC8C4] text-white border-[#6BC8C4]'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
                }`}
              >
                Establecimiento
              </button>
            </div>
          </label>

          {/* Botón Crear Cuenta */}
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
            data-testid="register-submit-btn"
          >
            {isLoading ? 'Creando cuenta...' : 'Crear Cuenta'}
          </button>

          {/* Mensaje de error general */}
          {errors.general && (
            <div className="mt-3 text-center text-red-300 font-semibold text-base bg-red-900/30 rounded-xl py-2 px-4">
              {errors.general}
            </div>
          )}

          {/* Mensaje de éxito */}
          {success && (
            <div className="mt-4 text-center text-green-300 font-semibold text-base bg-green-900/30 rounded-xl py-2 px-4">
              ¡Cuenta creada exitosamente! Ya podés iniciar sesión.
            </div>
          )}

          {/* Enlace Iniciar Sesión */}
          <div className="text-center mt-4">
            <Link
              href="/auth/login"
              className="text-white hover:text-[#6BC8C4] font-medium text-sm transition-colors duration-200"
            >
              ¿Ya tienes cuenta?{' '}
              <span className="font-bold underline underline-offset-2">
                Iniciar sesión
              </span>
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
