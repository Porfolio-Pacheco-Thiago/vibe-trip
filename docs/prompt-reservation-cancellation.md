# Frontend Implementation Prompt: Reservation Cancellation Feature (US-15)

## Overview

This document provides a comprehensive implementation guide for adding reservation cancellation functionality to the VibeTrip frontend. The feature allows tourists to cancel their own reservations (both restaurant and tour) with proper validation, confirmation, and error handling.

## Current State Analysis

### Existing Components & Files

1. **Tourist Reservations Page**: `src/app/tourist/(dashboard)/reservations/page.tsx`
   - Displays list of tourist reservations
   - Uses `BookingFilter` component for filtering (active/past/all)
   - Currently filters by date only, not by status

2. **Reservation Card Component**: `src/components/booking/booking-card.tsx`
   - Displays individual reservation details
   - Has a cancel button that uses a two-click pattern (needs improvement)
   - Currently disabled for past reservations

3. **Reservation Service**: `src/services/reservationService.ts`
   - Contains mocked cancellation functions (`cancelRestaurantReservation`, `cancelTourReservation`)
   - Needs real API implementation

4. **Reservation Hooks**: `src/hooks/use-reservations.ts`
   - `useTouristReservations()` hook exists but lacks cancellation functionality
   - `useRestaurantReservations()` has cancellation but it's mocked

5. **Booking Filter Component**: `src/components/booking/booking-filter.tsx`
   - Currently supports: 'all', 'active', 'past'
   - Needs to account for cancelled status

### Backend API Endpoints

**Tour Reservation Cancellation:**
- `POST /api/v1/tours/reservations/{reservation_id}/cancel`
- Requires: JWT token with TOURIST role
- Success (200): `{ message: string, reservation_id: number, cancelled_at: string }`
- Errors: 400 (already cancelled/too soon), 403 (permission), 404 (not found)

**Restaurant Reservation Cancellation:**
- `POST /api/v1/restaurants/reservations/{reservation_id}/cancel`
- Same response format as tour cancellation

**Updated Tourist Reservations Endpoint:**
- `GET /api/v1/tourists/reservations/{tourist_id}?reservation_status=confirmed|cancelled`
- Returns reservations with `status` and `cancelled_at` fields

## Implementation Tasks

### Task 1: Update TypeScript Types

**File**: `src/services/reservationService.ts`

**Changes:**
1. Update `TouristReservation` interface to include:
   ```typescript
   export interface TouristReservation {
     reservation_id: number;
     place_name: string;
     reservation_time: string;
     reservation_date: string;
     attendees: number;
     tour_id?: number;
     restaurant_id?: number;
     status: 'confirmed' | 'cancelled';  // NEW
     cancelled_at: string | null;        // NEW (ISO 8601 datetime)
   }
   ```

2. Update `RestaurantReservationOut` interface:
   ```typescript
   export interface RestaurantReservationOut {
     id: number;  // Ensure this exists
     user_id: number;
     restaurant_id: number;
     reservation_date: string;
     reservation_time: string;
     attendees: number;
     status: 'confirmed' | 'cancelled';  // NEW
     cancelled_at: string | null;        // NEW
   }
   ```

3. Update `TourReservationOut` interface:
   ```typescript
   export interface TourReservationOut {
     id: number;  // Ensure this exists
     tourist_id: number;
     tour_id: number;
     reservation_date: string;
     reservation_time: string;
     attendees: number;
     status: 'confirmed' | 'cancelled';  // NEW
     cancelled_at: string | null;        // NEW
   }
   ```

4. Update `Reservation` interface in `src/components/booking/booking-card.tsx`:
   ```typescript
   export interface Reservation {
     id?: number;
     reservation_id?: number;
     user_id?: number;
     tourist_id?: number;
     restaurant_id?: number;
     tour_id?: number;
     reservation_date: string;
     reservation_time: string;
     attendees: number;
     type?: 'restaurant' | 'tour';
     status?: 'confirmed' | 'cancelled';  // NEW
     cancelled_at?: string | null;        // NEW
   }
   ```

### Task 2: Implement Real API Cancellation Methods

**File**: `src/services/reservationService.ts`

**Replace the mocked `cancelRestaurantReservation` function:**

```typescript
/**
 * Cancel a restaurant reservation
 * POST /api/v1/restaurants/reservations/{reservation_id}/cancel
 */
export async function cancelRestaurantReservation(
  reservationId: number,
  token: string
): Promise<{ message: string; reservation_id: number; cancelled_at: string }> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/restaurants/reservations/${reservationId}/cancel`),
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al cancelar la reserva (${res.status})`
      );
      throw new Error(errorMessage);
    }

    return await res.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}
```

**Replace the mocked `cancelTourReservation` function:**

```typescript
/**
 * Cancel a tour reservation
 * POST /api/v1/tours/reservations/{reservation_id}/cancel
 */
export async function cancelTourReservation(
  reservationId: number,
  token: string
): Promise<{ message: string; reservation_id: number; cancelled_at: string }> {
  try {
    const res = await safeFetch(
      buildApiUrl(`/tours/reservations/${reservationId}/cancel`),
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al cancelar la reserva del tour (${res.status})`
      );
      throw new Error(errorMessage);
    }

    return await res.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}
```

**Update `getTouristReservations` to support status filtering:**

```typescript
/**
 * Get all reservations for the authenticated tourist
 * GET /api/v1/tourists/reservations/{tourist_id}?reservation_status=confirmed|cancelled
 */
export async function getTouristReservations(
  touristId: number,
  token: string,
  reservationStatus?: 'confirmed' | 'cancelled'
): Promise<TouristReservation[]> {
  try {
    const params = new URLSearchParams();
    if (reservationStatus) {
      params.append('reservation_status', reservationStatus);
    }
    const queryString = params.toString();
    const url = buildApiUrl(`/tourists/reservations/${touristId}${queryString ? `?${queryString}` : ''}`);
    
    const res = await safeFetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      if (res.status === 404) {
        return [];
      }
      const errorData = await res.json().catch(() => null);
      const errorMessage = extractErrorMessageFromResponse(
        errorData,
        `Error al obtener las reservas del turista (${res.status})`
      );
      throw new Error(errorMessage);
    }

    return await res.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw error;
  }
}
```

**Update the service export:**

```typescript
export const reservationService = {
  getRestaurantReservations,
  getTourReservations,
  cancelRestaurantReservation,
  cancelTourReservation,
  getTouristReservations,
};
```

### Task 3: Add Cancellation Handler to Tourist Reservations Hook

**File**: `src/hooks/use-reservations.ts`

**Update `UseTouristReservationsResult` interface:**

```typescript
interface UseTouristReservationsResult {
  reservations: TouristReservation[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  cancelReservation: (reservation: TouristReservation) => Promise<void>;  // NEW
}
```

**Update `useTouristReservations` hook:**

Add the cancellation handler after the `fetchReservations` function:

```typescript
const cancelReservation = useCallback(
  async (reservation: TouristReservation) => {
    if (!token) {
      toast({
        title: 'Error',
        description: 'No hay token de autenticación disponible',
        variant: 'destructive',
      });
      return;
    }

    const reservationId = reservation.reservation_id;
    if (!reservationId) {
      toast({
        title: 'Error',
        description: 'ID de reserva no válido',
        variant: 'destructive',
      });
      return;
    }

    try {
      const isTour = !!reservation.tour_id;
      
      if (isTour) {
        await reservationService.cancelTourReservation(reservationId, token);
      } else {
        await reservationService.cancelRestaurantReservation(reservationId, token);
      }

      // Update local state - mark as cancelled
      setReservations((prev) =>
        prev.map((r) =>
          r.reservation_id === reservationId
            ? { ...r, status: 'cancelled' as const, cancelled_at: new Date().toISOString() }
            : r
        )
      );

      toast({
        title: 'Reserva cancelada',
        description: 'La reserva ha sido cancelada exitosamente.',
        variant: 'default',
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'No se pudo cancelar la reserva';
      toast({
        title: 'Error al cancelar',
        description: errorMessage,
        variant: 'destructive',
      });
      throw err; // Re-throw to allow component to handle it
    }
  },
  [token]
);
```

**Update the return statement:**

```typescript
return {
  reservations,
  loading,
  error,
  refresh: fetchReservations,
  cancelReservation,  // NEW
};
```

### Task 4: Update ReservationCard Component with Proper Confirmation Dialog

**File**: `src/components/booking/booking-card.tsx`

**Changes:**

1. **Import Dialog components** (if not already imported):
   ```typescript
   import {
     Dialog,
     DialogContent,
     DialogHeader,
     DialogTitle,
     DialogDescription,
     DialogFooter,
   } from '@/components/ui/dialog';
   ```

2. **Replace the two-click cancellation pattern** with a proper Dialog confirmation:

   Remove the `showConfirm` state and update `handleCancelClick`:

   ```typescript
   const [showCancelDialog, setShowCancelDialog] = useState(false);
   
   const handleCancelClick = () => {
     if (!onCancel || isCancelling) return;
     setShowCancelDialog(true);
   };

   const handleConfirmCancel = async () => {
     if (!onCancel || isCancelling) return;
     
     setIsCancelling(true);
     try {
       await onCancel(reservation);
       setShowCancelDialog(false);
     } catch (error) {
       // Error handling is done in parent component
       setIsCancelling(false);
     }
   };
   ```

3. **Update the cancel button** to open dialog instead of two-click:

   ```typescript
   {/* Cancel Button - only show if onCancel is provided and reservation is confirmed */}
   {onCancel && reservation.status !== 'cancelled' && (
     <div className="pt-2 border-t">
       <Button
         size="sm"
         variant="outline"
         className="w-full gap-2 text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50 disabled:cursor-not-allowed"
         onClick={handleCancelClick}
         disabled={isCancelling || isPastReservation}
         title={isPastReservation ? 'No se pueden cancelar reservas pasadas' : ''}
       >
         <Trash2 className="h-4 w-4" />
         {isCancelling ? 'Cancelando...' : 'Cancelar reserva'}
       </Button>
     </div>
   )}
   ```

4. **Add status badge** to show cancelled status:

   Add after the CardHeader (for tourist view):

   ```typescript
   {isTourist && reservation.status === 'cancelled' && (
     <div className="px-6 pt-2">
       <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
         <AlertCircle className="h-3 w-3" />
         Cancelada
         {reservation.cancelled_at && (
           <span className="ml-1">
             {new Date(reservation.cancelled_at).toLocaleDateString('es-ES')}
           </span>
         )}
       </span>
     </div>
   )}
   ```

5. **Add confirmation Dialog** before the closing tag:

   ```typescript
   {/* Cancellation Confirmation Dialog */}
   <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
     <DialogContent>
       <DialogHeader>
         <DialogTitle>Confirmar cancelación</DialogTitle>
         <DialogDescription>
           ¿Estás seguro que deseas cancelar esta reserva? Esta acción no se puede deshacer.
         </DialogDescription>
       </DialogHeader>
       <div className="py-4 space-y-2 text-sm">
         <div className="flex items-center gap-2">
           <Calendar className="h-4 w-4 text-muted-foreground" />
           <span>
             {reservationDate.toLocaleDateString('es-ES', {
               weekday: 'long',
               year: 'numeric',
               month: 'long',
               day: 'numeric',
             })}
           </span>
         </div>
         <div className="flex items-center gap-2">
           <Clock className="h-4 w-4 text-muted-foreground" />
           <span>
             {reservationDate.toLocaleTimeString('es-ES', {
               hour: '2-digit',
               minute: '2-digit',
             })}
           </span>
         </div>
         <div className="flex items-center gap-2">
           <Users className="h-4 w-4 text-muted-foreground" />
           <span>
             {reservation.attendees}{' '}
             {reservation.attendees === 1 ? 'asistente' : 'asistentes'}
           </span>
         </div>
       </div>
       <DialogFooter>
         <Button
           variant="outline"
           onClick={() => setShowCancelDialog(false)}
           disabled={isCancelling}
         >
           Mantener reserva
         </Button>
         <Button
           variant="destructive"
           onClick={handleConfirmCancel}
           disabled={isCancelling}
         >
           {isCancelling ? (
             <>
               <LoadingSpinner size="sm" className="mr-2" />
               Cancelando...
             </>
           ) : (
             'Confirmar cancelación'
           )}
         </Button>
       </DialogFooter>
     </DialogContent>
   </Dialog>
   ```

6. **Update the disabled logic** for cancel button:

   The button should be disabled if:
   - Reservation is already cancelled (`reservation.status === 'cancelled'`)
   - Reservation is in the past (`isPastReservation`)
   - Currently cancelling (`isCancelling`)
   - Less than 24 hours before reservation (this validation should be done on backend, but we can add a visual indicator)

### Task 5: Update Tourist Reservations Page

**File**: `src/app/tourist/(dashboard)/reservations/page.tsx`

**Changes:**

1. **Update the hook usage** to include cancellation handler:

   ```typescript
   const { reservations, loading, error, cancelReservation } = useTouristReservations();
   ```

2. **Update filtering logic** to account for cancelled status:

   ```typescript
   const filteredReservations = useMemo(() => {
     const now = new Date();
     
     return reservations.filter((res) => {
       const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
       
       // Filter by status first
       if (selectedFilter === 'active') {
         // Active = confirmed and future
         return res.status === 'confirmed' && resDate >= now;
       } else if (selectedFilter === 'past') {
         // Past = confirmed and past date
         return res.status === 'confirmed' && resDate < now;
       } else if (selectedFilter === 'cancelled') {
         // Show only cancelled
         return res.status === 'cancelled';
       }
       return true; // 'all' - show everything
     });
   }, [reservations, selectedFilter]);
   ```

3. **Update counts calculation**:

   ```typescript
   const counts = useMemo(() => {
     const now = new Date();
     const active = reservations.filter(res => {
       const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
       return res.status === 'confirmed' && resDate >= now;
     }).length;
     const past = reservations.filter(res => {
       const resDate = new Date(`${res.reservation_date}T${res.reservation_time}`);
       return res.status === 'confirmed' && resDate < now;
     }).length;
     const cancelled = reservations.filter(res => res.status === 'cancelled').length;
     
     return {
       all: reservations.length,
       active,
       past,
       cancelled,  // NEW
     };
   }, [reservations]);
   ```

4. **Pass cancellation handler to ReservationCard**:

   ```typescript
   <ReservationCard
     key={`${reservation.reservation_id}-${index}`}
     reservation={{
       ...reservation,
       reservation_id: reservation.reservation_id,
       type: reservation.tour_id ? 'tour' : 'restaurant',
       status: reservation.status,
       cancelled_at: reservation.cancelled_at,
     }}
     isTourist={true}
     token={token || undefined}
     onCancel={cancelReservation}
   />
   ```

### Task 6: Update BookingFilter Component (Optional Enhancement)

**File**: `src/components/booking/booking-filter.tsx`

**Add 'cancelled' filter option:**

```typescript
export type BookingFilterType = 'all' | 'active' | 'past' | 'cancelled';

// In the filters array:
const filters: { value: BookingFilterType; label: string; icon: React.ReactNode }[] = [
  {
    value: 'all',
    label: 'Todas',
    icon: <List className="h-4 w-4" />,
  },
  {
    value: 'active',
    label: 'Activas',
    icon: <Clock className="h-4 w-4" />,
  },
  {
    value: 'past',
    label: 'Pasadas',
    icon: <Calendar className="h-4 w-4" />,
  },
  {
    value: 'cancelled',
    label: 'Canceladas',
    icon: <AlertCircle className="h-4 w-4" />,
  },
];

// Update counts interface:
counts?: {
  all: number;
  active: number;
  past: number;
  cancelled?: number;  // NEW
};
```

### Task 7: Error Handling & Edge Cases

**Handle specific error cases:**

1. **24-hour rule violation**: Backend returns 400 with message about 24-hour rule
   - Display user-friendly message: "No se puede cancelar una reserva con menos de 24 horas de anticipación"

2. **Already cancelled**: Backend returns 400
   - Update UI to reflect cancelled status (shouldn't happen if UI is correct, but handle gracefully)

3. **Permission denied (403)**: User trying to cancel someone else's reservation
   - Display: "No tienes permiso para cancelar esta reserva"

4. **Reservation not found (404)**: Reservation was deleted
   - Remove from list and show toast: "La reserva no existe o ya fue eliminada"

**Implementation in `cancelReservation` handler:**

```typescript
catch (err) {
  let errorMessage = 'No se pudo cancelar la reserva';
  
  if (err instanceof Error) {
    const message = err.message.toLowerCase();
    if (message.includes('24 horas') || message.includes('24 hours')) {
      errorMessage = 'No se puede cancelar una reserva con menos de 24 horas de anticipación';
    } else if (message.includes('ya está cancelada') || message.includes('already cancelled')) {
      errorMessage = 'Esta reserva ya está cancelada';
    } else if (message.includes('permiso') || message.includes('permission')) {
      errorMessage = 'No tienes permiso para cancelar esta reserva';
    } else if (message.includes('no encontrada') || message.includes('not found')) {
      errorMessage = 'La reserva no existe o ya fue eliminada';
      // Remove from list
      setReservations((prev) => prev.filter((r) => r.reservation_id !== reservation.reservation_id));
    } else {
      errorMessage = err.message;
    }
  }
  
  toast({
    title: 'Error al cancelar',
    description: errorMessage,
    variant: 'destructive',
  });
  throw err;
}
```

## Testing Checklist

### Functional Tests

- [ ] Cancel button appears for confirmed, future reservations
- [ ] Cancel button does NOT appear for:
  - Already cancelled reservations
  - Past reservations
- [ ] Clicking cancel button opens confirmation dialog
- [ ] Confirmation dialog shows correct reservation details
- [ ] "Mantener reserva" button closes dialog without cancelling
- [ ] "Confirmar cancelación" button cancels the reservation
- [ ] Success toast appears after successful cancellation
- [ ] Reservation status updates to "cancelled" in UI
- [ ] Cancelled reservation appears in "Canceladas" filter
- [ ] Cancelled reservation does NOT appear in "Activas" filter
- [ ] Status badge shows "Cancelada" with date
- [ ] Error handling works for:
  - 24-hour rule violation
  - Already cancelled
  - Permission denied
  - Not found
  - Network errors

### UI/UX Tests

- [ ] Cancel button is visually distinct (destructive variant)
- [ ] Loading state shows "Cancelando..." during API call
- [ ] Button is disabled during cancellation
- [ ] Dialog has proper animations
- [ ] Status badge is clearly visible
- [ ] Filter counts update correctly
- [ ] Mobile responsive design works
- [ ] Dark mode styling is correct

### Integration Tests

- [ ] API calls use correct endpoints
- [ ] Authentication token is included in headers
- [ ] Reservation ID is correctly passed
- [ ] Response data is properly parsed
- [ ] State updates correctly after cancellation
- [ ] No console errors or warnings

## Acceptance Criteria Mapping

| Acceptance Criterion | Implementation |
|---------------------|----------------|
| Tourist can access list of active reservations | ✅ Already implemented - `/tourist/reservations` page |
| Each active reservation has a "Cancel" button | ✅ Task 4 - Add cancel button to ReservationCard |
| Clicking cancel shows confirmation dialog | ✅ Task 4 - Implement Dialog confirmation |
| Upon cancellation, reservation is marked as cancelled | ✅ Task 3 - Update state after cancellation |
| User receives confirmation of successful cancellation | ✅ Task 3 - Success toast notification |
| Cancelled reservations don't appear in active list | ✅ Task 5 - Update filtering logic |
| Only tourist who created reservation can cancel | ✅ Backend handles - frontend shows appropriate errors |
| Cannot cancel within 24 hours | ✅ Backend handles - frontend shows error message |
| Already cancelled cannot be cancelled again | ✅ Task 4 - Hide button for cancelled reservations |
| Clear error messages for failed attempts | ✅ Task 7 - Comprehensive error handling |

## Files Summary

### Files to Modify

1. `src/services/reservationService.ts` - Add real API methods, update types
2. `src/hooks/use-reservations.ts` - Add cancellation handler to tourist hook
3. `src/components/booking/booking-card.tsx` - Add Dialog confirmation, status badge
4. `src/app/tourist/(dashboard)/reservations/page.tsx` - Update filtering, pass handler
5. `src/components/booking/booking-filter.tsx` - Add cancelled filter option (optional)

### No New Files Required

All functionality can be added to existing files following the established patterns.

## Design System Compliance

- ✅ Uses existing `Dialog` component for confirmation
- ✅ Uses `toast` for success/error notifications
- ✅ Uses `Button` component with proper variants
- ✅ Follows existing spacing and styling patterns
- ✅ Respects dark mode (uses semantic color classes)
- ✅ Mobile-responsive design
- ✅ Proper loading states with `LoadingSpinner`

## Additional Notes

1. **Status Field**: The `status` field is READ-ONLY from the backend. Never send it in POST/PUT requests.

2. **Optimistic Updates**: The implementation updates local state optimistically after successful cancellation. If needed, you can call `refresh()` to refetch from server.

3. **Filter Enhancement**: The cancelled filter is optional but recommended for better UX. If not implemented, cancelled reservations will only appear in "all" view.

4. **24-Hour Validation**: The frontend doesn't need to validate the 24-hour rule (backend handles it), but you can add a visual indicator if a reservation is within 24 hours.

5. **Testing**: Test with both restaurant and tour reservations to ensure both cancellation endpoints work correctly.

