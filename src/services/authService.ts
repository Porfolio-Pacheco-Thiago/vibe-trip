// Servicio de autenticación para VibeTripFront

export const authService = {
  registerTourist: async (data: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) => {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/tourists`,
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
    name?: string;
    // otros campos específicos de establecimiento
  }) => {
    const res = await fetch(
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
};
