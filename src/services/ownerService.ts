/**
 * Owner Service (Company en frontend)
 * Maneja todas las operaciones relacionadas con el perfil del propietario/empresa
 */

import { buildApiUrl } from '@/lib/api-config';

// Helper para normalizar errores de red (misma implementación que en otros servicios)
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// ============================================================================
// TYPES - Owner (Backend) -> Company (Frontend)
// ============================================================================

export interface OwnerLocation {
  place_id?: string | null;
  formatted_address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  country?: string | null;
  locality?: string | null;
  postal_code?: string | null;
  additional_info?: string | null;
}

export interface OwnerProfileAttributes {
  name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  description?: string | null;
  website?: string | null;
  social_networks?: string[] | null;
}

export interface OwnerOut {
  id: number;
  email: string;
  name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  social_networks?: string[] | null;
  website?: string | null;
  description?: string | null;
  place_id?: string | null;
  formatted_address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  country?: string | null;
  locality?: string | null;
  postal_code?: string | null;
  additional_info?: string | null;
  profile_picture_url?: string | null;
  profile_picture_original_filename?: string | null;
  profile_picture_file_size?: number | null;
  profile_picture_mime_type?: string | null;
}

export interface OwnerProfilePictureInfo {
  profile_picture_url?: string | null;
  profile_picture_original_filename?: string | null;
  profile_picture_file_size?: number | null;
  profile_picture_mime_type?: string | null;
}

export interface OwnerUpdateData {
  name?: string;
  contact_phone?: string;
  contact_email?: string;
  description?: string;
  website?: string;
  social_networks?: string[];
  profile_picture?: File;
}

// ============================================================================
// SERVICE
// ============================================================================

export const ownerService = {
  /**
   * GET /api/v1/owners/{owner_id} - Obtener información completa del owner
   */
  getOwnerById: async (ownerId: number, token: string): Promise<OwnerOut> => {
    console.log('🔍 Fetching owner by ID:', ownerId);
    // helper safeFetch (local) - wrap native fetch to provide a friendlier error on network failure
    async function safeFetch(input: RequestInfo, init?: RequestInit) {
      try {
        return await fetch(input, init);
      } catch {
        throw new Error('El servidor no responde. Intente más tarde.');
      }
    }

    const res = await safeFetch(buildApiUrl(`/owners/${ownerId}`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('❌ Error fetching owner:', errorData);
      throw new Error(errorData.detail || 'Error al obtener información del propietario');
    }

    const data = await res.json();
    console.log('✅ Owner data retrieved:', data);
    return data as OwnerOut;
  },

  /**
   * GET /api/v1/owners/{owner_id}/profile - Obtener atributos de perfil (solo texto)
   */
  getOwnerProfile: async (ownerId: number, token: string): Promise<OwnerProfileAttributes> => {
    console.log('🔍 Fetching owner profile attributes:', ownerId);
    
    const res = await safeFetch(buildApiUrl(`/owners/${ownerId}/profile`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('❌ Error fetching owner profile:', errorData);
      throw new Error(errorData.detail || 'Error al obtener perfil del propietario');
    }

    const data = await res.json();
    console.log('✅ Owner profile retrieved:', data);
    return data as OwnerProfileAttributes;
  },

  /**
   * GET /api/v1/owners/{owner_id}/location - Obtener ubicación del owner
   */
  getOwnerLocation: async (ownerId: number, token: string): Promise<OwnerLocation> => {
    console.log('🔍 Fetching owner location:', ownerId);
    
    const res = await safeFetch(buildApiUrl(`/owners/${ownerId}/location`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('❌ Error fetching owner location:', errorData);
      throw new Error(errorData.detail || 'Error al obtener ubicación del propietario');
    }

    const data = await res.json();
    console.log('✅ Owner location retrieved:', data);
    return data as OwnerLocation;
  },

  /**
   * GET /api/v1/owners/{owner_id}/profile-picture - Obtener info de foto de perfil
   */
  getOwnerProfilePicture: async (ownerId: number, token: string): Promise<OwnerProfilePictureInfo> => {
    console.log('🔍 Fetching owner profile picture info:', ownerId);
    
    const res = await safeFetch(buildApiUrl(`/owners/${ownerId}/profile-picture`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('❌ Error fetching owner profile picture:', errorData);
      throw new Error(errorData.detail || 'Error al obtener foto de perfil');
    }

    const data = await res.json();
    console.log('✅ Owner profile picture info retrieved:', data);
    return data as OwnerProfilePictureInfo;
  },

  /**
   * PUT /api/v1/owners/{owner_id} - Actualizar información del owner
   * Acepta form data con foto de perfil opcional
   */
  updateOwner: async (
    ownerId: number,
    data: OwnerUpdateData,
    token: string
  ): Promise<OwnerOut> => {
    console.log('📝 Updating owner:', ownerId, data);

    // Crear FormData para enviar
    const formData = new FormData();

    if (data.name !== undefined) formData.append('name', data.name);
    if (data.contact_phone !== undefined) formData.append('contact_phone', data.contact_phone);
    if (data.contact_email !== undefined) formData.append('contact_email', data.contact_email);
    if (data.description !== undefined) formData.append('description', data.description);
    if (data.website !== undefined) formData.append('website', data.website);
    
    // Social networks como JSON string
    if (data.social_networks !== undefined) {
      formData.append('social_networks', JSON.stringify(data.social_networks));
    }
    
    // Profile picture file
    if (data.profile_picture) {
      formData.append('profile_picture', data.profile_picture);
    }

    const res = await safeFetch(buildApiUrl(`/owners/${ownerId}`), {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        // No establecer Content-Type, FormData lo hace automáticamente
      },
      body: formData,
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('❌ Error updating owner:', errorData);
      throw new Error(errorData.detail || 'Error al actualizar propietario');
    }

    const responseData = await res.json();
    console.log('✅ Owner updated successfully:', responseData);
    return responseData as OwnerOut;
  },

  /**
   * PUT /api/v1/owners/{owner_id}/location - Actualizar ubicación del owner
   */
  updateOwnerLocation: async (
    ownerId: number,
    location: OwnerLocation,
    token: string
  ): Promise<OwnerLocation> => {
    console.log('📍 Updating owner location:', ownerId, location);

    const res = await safeFetch(buildApiUrl(`/owners/${ownerId}/location`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(location),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      console.error('❌ Error updating owner location:', errorData);
      throw new Error(errorData.detail || 'Error al actualizar ubicación');
    }

    const responseData = await res.json();
    console.log('✅ Owner location updated successfully:', responseData);
    return responseData as OwnerLocation;
  },

  /**
   * Obtener el owner actual desde el token JWT
   * Usa el endpoint /api/v1/auth/me y luego obtiene los datos completos
   */
  getCurrentOwner: async (token: string): Promise<OwnerOut> => {
    console.log('🔍 Fetching current owner from JWT token');
    
    // Primero obtenemos el user desde auth/me
    const meRes = await safeFetch(buildApiUrl('/auth/me'), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!meRes.ok) {
      throw new Error('Error al obtener información del usuario actual');
    }

    const meData = await meRes.json();
    console.log('✅ Current user from /auth/me:', meData);

    // El endpoint /auth/me devuelve el ID del owner
    const ownerId = meData.id;
    
    if (!ownerId) {
      throw new Error('No se encontró ID de propietario en el token');
    }

    // Ahora obtenemos los datos completos del owner
    return await ownerService.getOwnerById(ownerId, token);
  },
};
