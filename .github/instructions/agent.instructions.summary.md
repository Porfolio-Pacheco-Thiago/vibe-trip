# Summary: VibeTrip UI/UX and Architectural Guide

This is a summary of the main development guide. Refer to the full document for details.

## 1. Core Principles

- **Aesthetic**: Modern, clean, and vibrant, with extensive use of gradients, shadows, and rounded corners.
- **Responsiveness**: Mobile-first is the standard. For complex views, creating separate, distinct layouts for mobile and desktop (using `lg:hidden` and `hidden lg:block`) is the preferred pattern.
- **Reusability**: **Always** reuse existing components from `src/components/ui` and follow established patterns. Do not invent new ones without a strong reason.

## 2. Critical "Must-Do" Rules

1.  **Use Semantic Colors**: All colors are CSS variables. Use Tailwind classes like `bg-background`, `text-primary`, `border-border`. **Do not use hardcoded hex codes.**
2.  **Reuse UI Components**: A rich component library exists in `src/components/ui`. Use `Button`, `Card`, `Input`, `Dialog`, etc., from there.
3.  **Use Centralized Notification Systems (CRITICAL)**:
    - **Toasts**: For brief, non-blocking notifications (e.g., "Success!"), use the `toast()` function from the `src/hooks/use-toast.ts` hook.
    - **Alerts**: For confirmation dialogs that require user interaction, use the `showAlert()` function from the `src/hooks/use-alert.tsx` hook.
    - **Confirmation Dialogs**: For destructive actions (delete, cancel), use the `Dialog` component from `src/components/ui/dialog.tsx` with proper confirmation flow.
    - **DO NOT create new alert or toast components.**

## 3. Key Architectural Patterns

- **Data-Driven Pages** (e.g., `ActivitiesPage`):
    - The main page component manages all state (filters, search, data).
    - Data is fetched in a `useEffect` hook that depends on filter state.
    - The page is responsible for its own loading (skeletons) and error states.
    - Heavy, client-side components (like Maps) **must** be loaded with `next/dynamic`.

- **Detail Pages** (e.g., `ActivityDetails`):
    - Often have separate, distinct layouts for mobile and desktop.
    - Fetch their own auxiliary data (like media or related items).
    - Use staggered animations (`animate-fadeIn` with `delay-{n}`) for a polished loading effect.

- **Composite Components**:
    - **Cards (`ActivityCardList`)**: Composed of smaller parts (image carousel, content, buttons). Use props to control variants (e.g., `showEditButton`).
    - **Filters (`PriceFilter`)**: Are "controlled components." They receive their state and update functions via props from the parent page.
    - **Confirmation Dialogs (`ReservationCard`)**: For destructive actions, use `Dialog` component with clear title, description, and action buttons. Always disable buttons during processing.
    - **Status-Based Filtering**: Combine status checks (confirmed/cancelled) with date/time logic when filtering items. Use status badges to visually indicate state.

## 4. Quick Reference Locations

- **UI Components**: `src/components/ui/`
- **Global Styles & Colors**: `src/app/globals.css`
- **Notification Hooks**: `src/hooks/use-toast.ts` & `src/hooks/use-alert.tsx`
- **Reservation Hooks**: `src/hooks/use-reservations.ts`
- **API Services**: `src/services/` (includes `reservationService.ts`)
- **Page-level Components**: `src/components/{feature-name}/`
- **Full Guide**: `.github/instructions/agent.instructions.md`
