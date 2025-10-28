// Servicio de autenticación para VibeTripFront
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
    firstName?: string;
    lastName?: string;
  }) => {
    // El API solo espera email y password (firstName/lastName son ignorados)
    const res = await safeFetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/tourists/`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
        }),
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Registro turista fallido';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }
    return responseData;
  },

  registerEstablishment: async (data: {
    email: string;
    password: string;
    name: string;
  }) => {
    const res = await safeFetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/establishments/`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Registro establecimiento fallido';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }
    return responseData;
  },

  login: async (data: { email: string; password: string }) => {
    // Enviar los datos como application/x-www-form-urlencoded
    const params = new URLSearchParams({
      username: data.email,
      password: data.password,
    });
    const res = await safeFetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/auth/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      }
    );
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    if (!res.ok) {
      let msg = res.statusText || 'Login fallido';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      throw new Error(msg);
    }
    // La respuesta debe incluir access_token y token_type
    // Usaremos detectUserType para determinar si es 'tourist' o 'establishment'
    return responseData as {
      access_token: string;
      token_type: string;
      user_type?: 'tourist' | 'establishment';
      email?: string;
      name?: string;
      surname?: string;
    };
  },

  // Método para obtener el usuario actual (obtener perfil)
  // Método para obtener el perfil del usuario actual
  // Usa el endpoint unificado /api/v1/auth/me que funciona para ambos tipos
  getCurrentProfile: async (token: string) => {
    console.log('📋 getCurrentProfile - fetching from /api/v1/auth/me');

    const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/auth/me`;

    const res = await safeFetch(url, {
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
      let msg = res.statusText || 'Error al obtener perfil';
      if (responseData && typeof responseData === 'object') {
        const data = responseData as Record<string, unknown>;
        msg =
          (data.detail as string) ||
          (data.error as string) ||
          (data.message as string) ||
          msg;
      }
      console.error('❌ getCurrentProfile failed:', msg);
      throw new Error(msg);
    }

    console.log('✅ Profile loaded:', responseData);
    return responseData;
  },

  // Método para detectar el tipo de usuario (establishment o tourist)
  // Usa el endpoint /api/v1/auth/me que devuelve el role automáticamente
  detectUserType: async (
    token: string
  ): Promise<'establishment' | 'tourist'> => {
    console.log('🔍 detectUserType - fetching from /api/v1/auth/me');

    try {
      const meUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/auth/me`;
      console.log('  URL:', meUrl);

      const res = await safeFetch(meUrl, {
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
        if (role === 'establishment' || role === 'tourist') {
          console.log('✅ Role detected:', role);
          return role;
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
};
