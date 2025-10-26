// Servicio de autenticación para VibeTripFront
// Helper to wrap fetch and normalize network errors to user-friendly messages
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err) {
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
    // El API solo espera email y password
    const res = await safeFetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/tourists`,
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
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/establishments`,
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
    // Enviar los datos como application/x-www-form-urlencoded, usando los campos correctos
    const params = new URLSearchParams({
      username: data.email,
      password: data.password,
      grant_type: 'password', // opcional, pero recomendado por el spec
      scope: '', // opcional, vacío por defecto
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
    // La respuesta debe incluir access_token, token_type y user_type
    // user_type puede ser 'tourist' o 'establishment'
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
  getCurrentProfile: async (token: string, userType: 'tourist' | 'establishment') => {
    const endpoint = userType === 'tourist' ? 'tourists' : 'establishments';
    const res = await safeFetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/${endpoint}/me`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }
    );
    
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
      throw new Error(msg);
    }
    
    return responseData;
  },

  // Método para detectar el tipo de usuario (establishment o tourist)
  detectUserType: async (token: string): Promise<'establishment' | 'tourist'> => {
    console.log('detectUserType - Starting detection with token:', token?.substring(0, 20) + '...');
    
    // Intentar obtener como establishment primero
    try {
      const establishmentUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/establishments/me`;
      console.log('Trying to fetch:', establishmentUrl);
      
      const res = await safeFetch(establishmentUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      
      console.log('Establishment endpoint response status:', res.status);
      
      if (res.ok) {
        const data = await res.json();
        console.log('✅ User is ESTABLISHMENT:', data);
        return 'establishment';
      } else {
        console.log('❌ Establishment endpoint failed with status:', res.status);
        const errorData = await res.json().catch(() => null);
        console.log('Error response:', errorData);
      }
    } catch (err) {
      console.error('❌ Error checking establishment endpoint:', err);
    }

    console.log('⚠️ Defaulting to TOURIST');
    // Si no es establishment, es turista
    return 'tourist';
  },
};
