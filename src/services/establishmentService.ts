// Servicio para establecimientos y gestión de horarios en VibeTripFront

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1`;

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// Tipos para Establishement - Actualizados según documentación backend
export interface EstablishmentAttributes {
  contact_phone?: string;      // Backend: contact_phone (10-15 dígitos)
  contact_email?: string;      // Backend: contact_email (email válido)
  name?: string;               // Backend: name (1-150 caracteres)
  social_networks?: string[];  // Backend: social_networks (array de URLs)
  website?: string;            // Backend: website (URL válida)
  description?: string;        // Backend: description
  type?: string;               // Backend: type (enum: RESTAURANT, HOTEL, etc.)
}

export interface EstablishmentOut {
  id: number;
  email: string;
  contact_phone?: string;
  contact_email?: string;
  name?: string;
  social_networks?: string[];
  website?: string;
  description?: string;
  type?: string;
}

// Tipos para Opening Hours - Actualizados según documentación backend
// El backend espera campos planos (monday_open_hour, monday_close_hour), NO objetos anidados
export interface OpeningHoursCreate {
  establishment_id: number;
  monday_open_hour?: string;    // Formato: "HH:MM" (ej: "09:00")
  monday_close_hour?: string;   // Formato: "HH:MM" (ej: "18:00")
  tuesday_open_hour?: string;
  tuesday_close_hour?: string;
  wednesday_open_hour?: string;
  wednesday_close_hour?: string;
  thursday_open_hour?: string;
  thursday_close_hour?: string;
  friday_open_hour?: string;
  friday_close_hour?: string;
  saturday_open_hour?: string;
  saturday_close_hour?: string;
  sunday_open_hour?: string;    // null o ausente = cerrado ese día
  sunday_close_hour?: string;
}

export interface OpeningHoursUpdate {
  monday_open_hour?: string;
  monday_close_hour?: string;
  tuesday_open_hour?: string;
  tuesday_close_hour?: string;
  wednesday_open_hour?: string;
  wednesday_close_hour?: string;
  thursday_open_hour?: string;
  thursday_close_hour?: string;
  friday_open_hour?: string;
  friday_close_hour?: string;
  saturday_open_hour?: string;
  saturday_close_hour?: string;
  sunday_open_hour?: string;
  sunday_close_hour?: string;
}

export interface OpeningHoursOut {
  id: number;
  establishment_id: number;
  monday_open_hour?: string;
  monday_close_hour?: string;
  tuesday_open_hour?: string;
  tuesday_close_hour?: string;
  wednesday_open_hour?: string;
  wednesday_close_hour?: string;
  thursday_open_hour?: string;
  thursday_close_hour?: string;
  friday_open_hour?: string;
  friday_close_hour?: string;
  saturday_open_hour?: string;
  saturday_close_hour?: string;
  sunday_open_hour?: string;
  sunday_close_hour?: string;
}

export const establishmentService = {
  // PUT /api/v1/establishments/{establishment_id} - Actualizar datos del establecimiento
  updateEstablishment: async (
    establishmentId: number,
    data: EstablishmentAttributes,
    token: string
  ): Promise<EstablishmentAttributes> => {
    const res = await safeFetch(
      `${BASE_URL}/establishments/${establishmentId}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 400) {
        throw new Error('Error de validación. Verifica los datos enviados.');
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          'No autorizado. Solo puedes actualizar tu propio establecimiento.'
        );
      }
      if (res.status === 404) {
        throw new Error('Establecimiento no encontrado');
      }
      let msg = res.statusText || 'Error al actualizar establecimiento';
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

    return responseData as EstablishmentAttributes;
  },

  // POST /api/v1/establishment-opening-hours/ - Crear horarios de apertura
  createOpeningHours: async (
    data: OpeningHoursCreate
  ): Promise<OpeningHoursOut> => {
    const res = await safeFetch(`${BASE_URL}/establishment-opening-hours/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 400) {
        throw new Error('Error de validación. Verifica los datos enviados.');
      }
      if (res.status === 404) {
        throw new Error('Establecimiento no encontrado');
      }
      if (res.status === 409) {
        throw new Error(
          'Este establecimiento ya tiene horarios configurados. Usa PUT para actualizarlos.'
        );
      }
      let msg = res.statusText || 'Error al crear horarios';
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

    return responseData as OpeningHoursOut;
  },

  // PUT /api/v1/establishment-opening-hours/{establishment_id} - Actualizar horarios
  updateOpeningHours: async (
    establishmentId: number,
    data: OpeningHoursUpdate
  ): Promise<OpeningHoursOut> => {
    const res = await safeFetch(
      `${BASE_URL}/establishment-opening-hours/${establishmentId}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 400) {
        throw new Error('Error de validación. Verifica los datos enviados.');
      }
      if (res.status === 404) {
        throw new Error(
          'No se encontraron horarios para este establecimiento. Usa POST para crearlos.'
        );
      }
      let msg = res.statusText || 'Error al actualizar horarios';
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

    return responseData as OpeningHoursOut;
  },

  // GET /api/v1/establishment-opening-hours/{establishment_id} - Obtener horarios
  getOpeningHours: async (
    establishmentId: number
  ): Promise<OpeningHoursOut> => {
    const res = await safeFetch(
      `${BASE_URL}/establishment-opening-hours/${establishmentId}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}

    if (!res.ok) {
      if (res.status === 404) {
        throw new Error(
          'No se encontraron horarios para este establecimiento.'
        );
      }
      let msg = res.statusText || 'Error al obtener horarios';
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

    return responseData as OpeningHoursOut;
  },
};
