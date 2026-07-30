// Servicio de autenticación para VibeTripFront
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

// Helper to wrap fetch and normalize network errors to user-friendly messages
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    // Normalizar errores de red (p. ej. "Failed to fetch") a un mensaje amigable
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

export const authService = {
  registerTourist: async (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => {
    // POST /api/v1/tourists - Required fields: email, first_name, last_name, password
    const res = await safeFetch(buildApiUrl('/tourists'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: data.email,
        first_name: data.firstName,
        last_name: data.lastName,
        password: data.password,
      }),
    });
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Registro turista fallido'
      );
      throw new Error(msg);
    }
    return responseData;
  },

  registerCompany: async (data: {
    email: string;
    password: string;
    name?: string;
  }) => {
    // POST /api/v1/owners - construir payload omitiendo campos vacíos
    const payload: Record<string, unknown> = {
      email: data.email,
      password: data.password,
    };
    if (data.name) payload['name'] = data.name;

    const res = await safeFetch(buildApiUrl('/owners'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Registro de empresa fallido'
      );
      throw new Error(msg);
    }
    return responseData;
  },

  login: async (data: { email: string; password: string }) => {
    // POST /api/v1/auth/token - Enviar como application/x-www-form-urlencoded
    const params = new URLSearchParams({
      username: data.email,
      password: data.password,
    });
    const res = await safeFetch(buildApiUrl('/auth/token'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Login fallido'
      );
      throw new Error(msg);
    }
    // La respuesta debe incluir access_token y token_type
    // Usaremos detectUserType para determinar si es 'tourist' o 'company'
    // Note: API returns "owner" but we map it to "company" in the frontend
    return responseData as {
      access_token: string;
      token_type: string;
      user_type?: 'tourist' | 'company';
      email?: string;
      name?: string;
      surname?: string;
    };
  },

  // GET /api/v1/auth/me - Obtener perfil del usuario actual
  getCurrentProfile: async (token: string) => {
    console.log('📋 getCurrentProfile - fetching from /api/v1/auth/me');

    const res = await safeFetch(buildApiUrl('/auth/me'), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener perfil'
      );
      console.error('❌ getCurrentProfile failed:', msg);
      throw new Error(msg);
    }

    console.log('✅ Profile loaded:', responseData);
    return responseData;
  },

  // GET /api/v1/auth/me - Detectar tipo de usuario (role)
  detectUserType: async (
    token: string
  ): Promise<'company' | 'tourist'> => {
    console.log('🔍 detectUserType - fetching from /api/v1/auth/me');

    try {
      const res = await safeFetch(buildApiUrl('/auth/me'), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      console.log('  Response status:', res.status);

      if (res.ok) {
        const data = await res.json();
        console.log('✅ /api/v1/auth/me response:', data);

        const role = data.role;
        // Map API role "owner" to frontend role "company"
        if (role === 'owner') {
          console.log('✅ Role detected from API: owner -> mapping to company');
          return 'company';
        } else if (role === 'tourist') {
          console.log('✅ Role detected:', role);
          return 'tourist';
        } else {
          console.warn('⚠️ Unknown role:', role, '- defaulting to tourist');
          return 'tourist';
        }
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.error(
          '❌ /api/v1/auth/me failed with status:',
          res.status,
          'error:',
          errorData
        );
      }
    } catch (err) {
      console.error('❌ Exception in detectUserType:', err);
    }

    console.log('⚠️ Could not detect role - defaulting to tourist');
    return 'tourist';
  },

  // POST /api/v1/verify/email - Verificar código de email
  verifyEmailCode: async (data: { email: string; code: string }) => {
    console.log('📧 verifyEmailCode - verifying code for:', data.email);
    
    const res = await safeFetch(
      buildApiUrl(`/auth/verify/email?email=${encodeURIComponent(data.email)}&code=${encodeURIComponent(data.code)}`),
      { method: 'POST' }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Verificación fallida'
      );
      console.error('❌ Email verification failed:', msg);
      throw new Error(msg);
    }
    
    console.log('✅ Email verified successfully');
    return responseData;
  },

  // POST /api/v1/auth/verify/resend - Reenviar código de verificación
  resendVerificationCode: async (email: string) => {
    console.log('📧 resendVerificationCode - resending code to:', email);

    const res = await safeFetch(buildApiUrl(`/auth/verify/resend?email=${encodeURIComponent(email)}`),
      { method: 'POST' }
    );
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al reenviar código'
      );
      console.error('❌ Resend verification code failed:', msg);
      throw new Error(msg);
    }
    
    console.log('✅ Verification code resent successfully');
    return responseData;
  },
};
