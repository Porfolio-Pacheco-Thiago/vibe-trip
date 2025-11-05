import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { activityService, type AppActivity } from '@/services/activityService';
import { authService } from '@/services/authService';
import { getErrorMessage } from '@/lib/error-handler';

interface UseActivityOwnershipOptions {
  activityId: number;
  requireOwnership?: boolean;
}

interface UseActivityOwnershipResult {
  activity: AppActivity | null;
  loading: boolean;
  error: string | null;
  isOwner: boolean;
  ownershipVerified: boolean;
}

/**
 * Custom hook to verify activity ownership and load activity data
 * Used for edit/delete operations that require ownership validation
 */
export function useActivityOwnership({
  activityId,
  requireOwnership = true,
}: UseActivityOwnershipOptions): UseActivityOwnershipResult {
  const { user, token, isLoggedIn } = useAuth();
  const [activity, setActivity] = useState<AppActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [ownershipVerified, setOwnershipVerified] = useState(false);

  useEffect(() => {
    const verifyOwnership = async () => {
      try {
        setLoading(true);
        setError(null);

        // Check authentication
        if (!isLoggedIn || user?.role !== 'establishment' || !token) {
          if (requireOwnership) {
            setError('Debes iniciar sesión como establecimiento para acceder a esta actividad');
          }
          setLoading(false);
          return;
        }

        // Load activity data
        const activityData = await activityService.fetchAppActivityById(activityId);
        setActivity(activityData);

        // Verify ownership if required
        if (requireOwnership) {
          try {
            const profile = await authService.getCurrentProfile(token);
            const establishmentId = (profile as any)?.id;

            if (!establishmentId) {
              setError('No se pudo verificar la propiedad de la actividad');
              setLoading(false);
              return;
            }

            // Check if activity belongs to this establishment
            const establishmentActivities = await activityService.getEstablishmentActivities(
              establishmentId,
              token
            );
            const ownershipCheck = establishmentActivities.some(a => a.id === activityId);
            
            setIsOwner(ownershipCheck);

            if (!ownershipCheck) {
              setError('No tienes permiso para editar esta actividad. Solo puedes editar tus propias actividades.');
              setLoading(false);
              return;
            }

            setOwnershipVerified(true);
          } catch (ownershipErr) {
            console.error('Error verificando propiedad:', ownershipErr);
            setError('No se pudo verificar la propiedad de la actividad');
            setLoading(false);
            return;
          }
        } else {
          // If ownership not required, just mark as verified
          setOwnershipVerified(true);
        }
      } catch (err) {
        console.error('Error al cargar actividad:', err);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    if (activityId) {
      verifyOwnership();
    }
  }, [activityId, isLoggedIn, user, token, requireOwnership]);

  return {
    activity,
    loading,
    error,
    isOwner,
    ownershipVerified,
  };
}
