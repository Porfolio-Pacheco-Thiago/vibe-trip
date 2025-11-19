# VibeTrip UI/UX Design System & Implementation Guide

This document outlines the design principles, UI patterns, and development conventions for the VibeTrip frontend application. Adherence to these guidelines is crucial for maintaining visual consistency, a high-quality user experience, and code reusability.

## 1. General Philosophy & Aesthetic 

The VibeTrip UI is modern, clean, and vibrant, with a focus on creating an engaging and intuitive user experience. The design prioritizes clarity and ease of use, employing a mobile-first responsive approach.

- **Visual Style**: Minimalist with splashes of bright, energetic brand colors. Extensive use of gradients, subtle shadows, and rounded corners (`rounded-xl`, `rounded-2xl`) to create a premium, modern feel.
- **Spacing**: Generous use of whitespace to reduce clutter and improve readability.
- **Interactivity**: Subtle animations (`animate-fadeIn`, `animate-slide-up`) and transitions provide feedback and delight without being distracting. Hover and focus states are clearly defined, often with `hover:scale-[1.02]` or `hover:shadow-lg`.
- **Responsiveness**: The UI must adapt gracefully from small mobile screens to large desktop monitors. Many components have entirely separate layouts for mobile and desktop (e.g., `ActivityDetails`), which is a preferred pattern for complex views.

## 2. Color Palette

The color system is managed via CSS variables defined in `src/app/globals.css`. This allows for easy theming (light and dark modes). **Always use these semantic variables in your Tailwind classes**, not hardcoded hex codes.

- **Primary Brand Color**: A vibrant turquoise, used for primary calls-to-action, links, and focus indicators.
  - `var(--brand-primary)`: `#30cfcf`
  - Use with `bg-primary`, `text-primary`, `ring-primary`. Also used in gradients like `from-cyan-500 to-teal-500`.

- **Secondary Brand Color**: A warm golden yellow, used for highlights, ratings, and special promotions (e.g., "Trending" badges).
  - `var(--brand-secondary)`: `#ffd166`
  - Use with `bg-secondary`, `text-secondary`.

- **Tertiary Brand Color**: A soft lavender, used for accents or categorical differentiation.
  - `var(--brand-tertiary)`: `#bfa2ff`
  - Use with `bg-tertiary`, `text-tertiary`.

### Semantic Colors

These variables automatically adapt to the current theme (light/dark).

- **Backgrounds**: `bg-background`, `bg-card`, `bg-popover`, `bg-muted`.
- **Text/Foregrounds**: `text-foreground`, `text-card-foreground`, `text-primary-foreground`, `text-muted-foreground`.
- **Status Colors**: `bg-destructive`/`text-destructive` (errors), `bg-success`/`text-success` (success).

## 3. Typography

The project uses the `Inter` font, configured in `src/app/layout.tsx`. All font sizes are responsive and defined in `tailwind.config.ts`.

- **Usage**: Use standard Tailwind `text-{size}` utilities (e.g., `text-base`, `text-lg`, `text-2xl`).
- **Example**: A page title might be `text-3xl font-bold`, while body copy is `text-base`.

## 4. Layout, Spacing, and Responsiveness

- **Breakpoints**: Custom breakpoints are defined in `tailwind.config.ts`. Design with a mobile-first approach, then use `sm:`, `md:`, `lg:`, etc., to adapt for larger screens.
- **Containers**: The main content of most pages should be wrapped in a container with `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`.
- **Spacing**: Use Tailwind's standard spacing scale (`p-4`, `m-8`, etc.).
- **Border Radius**: The default border radius is `0.625rem` (10px). Use utilities like `rounded-lg`, `rounded-xl`, and `rounded-2xl` for consistency.

## 5. Core UI Components (`src/components/ui`)

The project includes a rich set of pre-built, styled components in `src/components/ui`. **You MUST reuse these components instead of creating new ones from scratch.**

- **`Button`**: Found in `src/components/ui/button.tsx`. It has several variants: `default`, `secondary`, `destructive`, `outline`, `ghost`, and `link`.
- **`Card`**: Found in `src/components/ui/card.tsx`. Use `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, and `CardFooter` to structure content consistently.
- **`Input`**: Found in `src/components/ui/input.tsx`. A standard styled text input field.
- **`Dialog`**: Found in `src/components/ui/dialog.tsx`. For modal pop-ups.
- **`Select`**: A styled dropdown component in `src/components/ui/select.tsx`.
- **`LoadingSpinner`**: A component for indicating loading states, found in `src/components/ui/loading-spinner.tsx`.

## 6. Notifications & User Feedback (CRITICAL)

The application has a centralized, non-blocking system for user feedback. **DO NOT create custom alert or notification components.**

### Toasts (Custom Toast System)

For brief, temporary notifications (e.g., "Profile updated successfully").
- **Location**: `src/components/ui/toaster.tsx` and the hook `src/hooks/use-toast.ts`.
- **Implementation**: 
  ```typescript
  import { toast } from '@/hooks/use-toast';
  
  // Success toast
  toast({
    title: "Success!",
    description: "Profile updated successfully",
    variant: "default",
  });
  
  // Error toast
  toast({
    title: "Error",
    description: "Something went wrong",
    variant: "destructive",
  });
  ```
- **Note**: The project includes `sonner` as a dependency, but the primary toast system uses the custom implementation from `use-toast.ts`. The `Toaster` component is already included in the root layout.

### Alerts (Dialog-based)

For critical confirmations that require user interaction (e.g., "Are you sure you want to delete this?").
- **Location**: `src/components/ui/alert-container.tsx` and the hook `src/hooks/use-alert.tsx`.
- **Implementation**: 
  ```typescript
  import { useAlert } from '@/hooks/use-alert';
  
  const { showAlert } = useAlert();
  
  showAlert({
    title: 'Confirm',
    description: 'Are you sure you want to delete this?',
    variant: 'destructive',
    appearance: 'solid',
  });
  ```
- **Variants**: `'secondary' | 'primary' | 'destructive' | 'success' | 'info' | 'warning'`
- **Appearance**: `'solid' | 'outline' | 'light'`

## 7. Animations

Subtle animations are defined in `tailwind.config.ts` and should be used to enhance user experience.
- `animate-fade-in`: For elements appearing on the screen (defined in Tailwind config).
- `animate-slide-up`: For elements entering from the bottom (e.g., modals).
- `animate-scale-in`: For pop-ups or focused elements.
- `animate-fadeIn`: Custom CSS class used in components (defined inline in some components). For elements appearing on the screen.
- `animate-fadeInUp`: Custom CSS class for elements entering from bottom with fade effect.
- **Staggered Animations**: On detail pages, apply `animate-fadeIn` with increasing `delay-{n}` classes (e.g., `delay-100`, `delay-200`) to create a graceful loading sequence.
- **Motion Preferences**: The application respects `prefers-reduced-motion` and automatically disables animations for users who prefer reduced motion (defined in `globals.css`).

## 8. High-Level Architectural Patterns

### Data-Driven Pages (Pattern: `ActivitiesPage`)

For complex pages that display lists of data with filtering, searching, and pagination.
- **State Management**: The top-level page component (e.g., `ActivitiesPage`) is responsible for managing all state, including fetched data, filters, search queries, loading status, and errors.
- **Data Fetching**: Data is fetched within a `useEffect` hook that has dependencies on all filters and search terms. This ensures data is refetched whenever a parameter changes.
- **Loading/Error States**: The page must handle its own loading and error states gracefully. Use skeleton loaders (e.g., `ActivityListLoading`) during initial load and display a user-friendly error message with a `BackButton` if a fetch fails.
- **Dynamic Imports**: Heavy, client-side-only components like maps (`InteractiveSearchMap`) **must** be loaded using `next/dynamic` with `ssr: false` to prevent server-side rendering issues.

### Detail Pages (Pattern: `ActivityDetails`)

For pages that display the details of a single item.
- **Component-Driven Data Fetching**: The page component can fetch its own auxiliary data (e.g., media, related establishment info) in `useEffect` hooks.
- **Responsive Layouts**: Implement distinct, optimized layouts for mobile and desktop within the same component file. Use `lg:hidden` to show the mobile layout and `hidden lg:block` for the desktop layout. This is preferred over complex CSS for significantly different views.
- **Rich Visuals**: Employ gradients, shadows, and animations to create a premium feel. Use staggered `animate-fadeIn` with `delay-{n}` on different sections to guide the user's eye.

## 9. Composite Component Patterns

### Display Cards (Pattern: `ActivityCardList`)

- **Composition**: Cards are self-contained modules composed of other components, such as an `ActivityImageCarousel`, a content section (title, description), and a set of action buttons.
- **Conditional Rendering**: Use props (e.g., `showEditButton`) to conditionally render elements within the card, making it adaptable to different contexts (e.g., a public view vs. an owner's management view).
- **Interactivity**: The entire card is typically wrapped in a `<Link>` to navigate to the detail view.

### Filter Components (Pattern: `PriceFilter`)

- **Controlled Components**: Filters are designed as "controlled components." They do not manage their own state.
- **Props**: They receive their current value (`min`, `max`) and callback functions (`onMinChange`, `onMaxChange`, `onClear`) as props from the parent page.
- **Modularity**: This pattern makes them highly modular and reusable. The parent page retains full control over the application's filter state.

### Media Carousels (Pattern: in `ActivityDetails`)

- **Structure**: A primary media view (for image or video) with a horizontal list of thumbnails below it.
- **State Management**: The parent component manages the `currentImageIndex` state.
- **Interactivity**: Clicking a thumbnail updates the index and changes the main media view. Previous/Next buttons provide another way to navigate. The active thumbnail is highlighted (e.g., with `ring-2 ring-cyan-500`).
- **Media Types**: The carousel should handle both images (`<Image>`) and videos (`<video>`) gracefully.

### Confirmation Dialogs for Destructive Actions (Pattern: `ReservationCard`)

For actions that cannot be undone (e.g., canceling a reservation, deleting an item), use a `Dialog` component for confirmation.

- **Location**: Use `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, and `DialogFooter` from `src/components/ui/dialog.tsx`.
- **Pattern**: 
  ```typescript
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleActionClick = () => {
    setShowConfirmDialog(true);
  };

  const handleConfirm = async () => {
    setIsProcessing(true);
    try {
      await performDestructiveAction();
      setShowConfirmDialog(false);
    } catch (error) {
      // Error handling
    } finally {
      setIsProcessing(false);
    }
  };

  // In JSX:
  <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Confirm Action</DialogTitle>
        <DialogDescription>
          Are you sure? This action cannot be undone.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={handleConfirm} disabled={isProcessing}>
          {isProcessing ? 'Processing...' : 'Confirm'}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  ```
- **Best Practices**:
  - Always show a clear description of what will happen
  - Use `variant="destructive"` for the confirm button on destructive actions
  - Disable buttons during processing to prevent double-clicks
  - Show loading state in the button during async operations
  - **DO NOT** use two-click patterns or toast-only confirmations for destructive actions

### Status-Based Filtering (Pattern: `TouristReservationsPage`)

When filtering data by status (e.g., confirmed, cancelled, active, past), combine status checks with date/time logic.

- **Pattern**:
  ```typescript
  const filteredItems = useMemo(() => {
    const now = new Date();
    return items.filter((item) => {
      const itemDate = new Date(`${item.date}T${item.time}`);
      
      if (selectedFilter === 'active') {
        return item.status === 'confirmed' && itemDate >= now;
      } else if (selectedFilter === 'past') {
        return item.status === 'confirmed' && itemDate < now;
      } else if (selectedFilter === 'cancelled') {
        return item.status === 'cancelled';
      }
      return true; // 'all'
    });
  }, [items, selectedFilter]);
  ```
- **Status Badges**: Display status visually using badges:
  ```typescript
  {item.status === 'cancelled' && (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
      <AlertCircle className="h-3 w-3" />
      Cancelada
    </span>
  )}
  ```

## 10. Project Structure & Directory Organization

Understanding the project structure is essential for maintaining code organization and finding the right place for new features.

### Root Directory

- `src/`: All source code lives here
- `public/`: Static assets (images, logos, placeholders)
- `.github/instructions/`: This documentation file
- `tailwind.config.ts`: Tailwind CSS configuration
- `tsconfig.json`: TypeScript configuration
- `next.config.ts`: Next.js configuration
- `package.json`: Dependencies and scripts

### Source Directory (`src/`)

```
src/
├── app/                    # Next.js App Router pages and layouts
│   ├── activity/          # Activity-related pages
│   ├── auth/               # Authentication pages (login, register, verify)
│   ├── booking/            # Booking flow pages
│   ├── establishment/     # Establishment management pages
│   ├── establishments/     # Public establishment pages
│   ├── tourist/            # Tourist-specific pages
│   ├── globals.css         # Global styles and CSS variables
│   ├── layout.tsx          # Root layout with providers
│   └── page.tsx            # Home page
├── components/             # React components
│   ├── activities/         # Activity-specific components
│   ├── auth/               # Authentication components
│   ├── booking/            # Booking components
│   ├── business/           # Business/establishment components
│   ├── establishment/      # Establishment display components
│   ├── filters/            # Filter components (PriceFilter, etc.)
│   ├── layout/             # Layout components (Navbar, Footer)
│   ├── map/                # Map-related components
│   ├── search/             # Search components
│   ├── shared/             # Shared/reusable components
│   ├── theme/              # Theme-related components
│   └── ui/                 # Base UI components (Button, Card, etc.)
├── contexts/               # React Context providers
│   ├── auth-context.tsx    # Authentication context
│   ├── booking-context.tsx # Booking state context
│   └── auth-provider.tsx   # Alternative auth provider (legacy)
├── hooks/                  # Custom React hooks
│   ├── use-alert.tsx       # Alert hook
│   ├── use-auth-token.ts   # Auth token hook
│   ├── use-mobile.ts       # Mobile detection hook
│   ├── use-reservations.ts # Reservation management hooks
│   └── use-toast.ts        # Toast hook
├── lib/                    # Utility libraries
│   ├── api-config.ts      # API configuration
│   ├── error-handler.ts    # Error handling utilities
│   └── utils.ts            # General utilities
├── services/               # API service layer
│   ├── activityService.ts
│   ├── activityMediaService.ts
│   ├── authService.ts
│   ├── establishmentService.ts
│   ├── establishmentMediaService.ts
│   └── reservationService.ts
├── types/                  # TypeScript type definitions (currently empty, types defined inline)
└── utils/                  # Additional utilities
    └── geocode-helper.ts   # Geocoding utilities
```

### Key Conventions

- **Pages**: All pages are in `src/app/` following Next.js App Router conventions. Each route folder contains a `page.tsx` file.
- **Components**: Organized by feature/domain. Shared components go in `components/shared/` or `components/ui/`.
- **Services**: All API calls are abstracted into service files in `src/services/`. Services handle error handling and data transformation.
- **Contexts**: Global state management using React Context. Each context has its own file.
- **Hooks**: Reusable logic extracted into custom hooks. Place in `src/hooks/`.
- **Types**: TypeScript interfaces and types. Currently defined inline in service files, but can be moved to `src/types/` for shared types.

## 11. API Configuration & Services

### API Configuration

The API base URL is configured in `src/lib/api-config.ts`.

- **Environment Variable**: `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000/api/v1` in development)
- **Functions**:
  - `getApiBaseUrl()`: Returns the base API URL
  - `buildApiUrl(endpoint)`: Constructs a full API URL from an endpoint path

**Usage**:
```typescript
import { buildApiUrl } from '@/lib/api-config';

const url = buildApiUrl('/activities/');
// Returns: http://localhost:8000/api/v1/activities/
```

### Service Layer Pattern

All API communication goes through service files in `src/services/`. Services:

1. **Handle API calls**: Use `fetch` with proper error handling
2. **Transform data**: Convert API responses to application types
3. **Handle errors**: Use `extractErrorMessageFromResponse` from `src/lib/error-handler.ts`
4. **Type safety**: Export TypeScript interfaces for request/response types

**Example Service Structure**:
```typescript
// src/services/activityService.ts
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';

export interface ActivityOut {
  id: number;
  name: string;
  // ... other fields
}

export const activityService = {
  getAll: async (): Promise<ActivityOut[]> => {
    const res = await fetch(buildApiUrl('/activities/'));
    if (!res.ok) {
      const errorData = await res.json();
      throw new Error(extractErrorMessageFromResponse(errorData, 'Failed to fetch activities'));
    }
    return res.json();
  },
  // ... other methods
};
```

### Available Services

- `activityService`: CRUD operations for activities
- `activityMediaService`: Image and video management for activities
- `authService`: Authentication (login, register, token management)
- `establishmentService`: CRUD operations for establishments
- `establishmentMediaService`: Media management for establishments
- `reservationService`: Reservation management (get, cancel for restaurants and tours)

### Optimistic State Updates

When performing mutations (create, update, delete, cancel), update local state optimistically after a successful API call:

```typescript
// In a hook or component
const cancelReservation = useCallback(async (reservation: Reservation) => {
  try {
    await reservationService.cancelReservation(reservation.id, token);
    
    // Optimistically update local state
    setReservations((prev) =>
      prev.map((r) =>
        r.id === reservation.id
          ? { ...r, status: 'cancelled' as const, cancelled_at: new Date().toISOString() }
          : r
      )
    );
    
    toast({ title: 'Success', description: 'Reservation cancelled' });
  } catch (err) {
    // Error handling - state will remain unchanged
    toast({ title: 'Error', description: 'Failed to cancel', variant: 'destructive' });
    throw err;
  }
}, [token]);
```

**Benefits**: Immediate UI feedback, better UX. If the API call fails, the error handler can revert the change or show an error message.

## 12. Authentication Patterns

### Authentication Context

The app uses `AuthProvider` from `src/contexts/auth-context.tsx` to manage authentication state globally.

**Key Features**:
- Token-based authentication (JWT)
- User role management (`'tourist' | 'owner'`)
- Persistent sessions (localStorage for "remember me", sessionStorage otherwise)
- Cookie-based session storage

**Usage**:
```typescript
import { useAuth } from '@/contexts/auth-context';

function MyComponent() {
  const { user, token, isLoggedIn, login, logout } = useAuth();
  
  if (!isLoggedIn) {
    // Redirect to login
  }
  
  // Access user data
  const userRole = user?.role; // 'tourist' | 'owner'
}
```

### Authentication Flow

1. **Login**: User submits credentials → `authService.login()` → Store token → Update context
2. **Registration**: User submits form → `authService.registerTourist()` or `registerOwner()` → Auto-login or redirect to verification
3. **Token Management**: Tokens stored in localStorage (if "remember me") or sessionStorage, plus cookies
4. **Logout**: Clear all storage → Reset context → Redirect to home

### Route Protection

Use `useAuthToken` hook for protected routes:

```typescript
import { useAuthToken } from '@/hooks/use-auth-token';

export default function ProtectedPage() {
  const { token, loading } = useAuthToken({ 
    redirectTo: '/auth/login',
    required: true 
  });
  
  if (loading) return <LoadingSpinner />;
  // Component content
}
```

### User Roles

- **`'tourist'`**: Regular users who can browse and book activities
- **`'owner'`**: Business owners who can create and manage multiple establishments and activities

Check user role before showing role-specific features:
```typescript
const { user } = useAuth();
const isOwner = user?.role === 'owner';
```

## 13. Routing & Next.js App Router

This project uses Next.js 15 with the App Router. Understanding the routing conventions is crucial.

### Route Structure

Routes are defined by the folder structure in `src/app/`:

- `app/page.tsx` → `/` (home page)
- `app/activity/page.tsx` → `/activity` (activities list)
- `app/activity/[id]/page.tsx` → `/activity/123` (activity detail)
- `app/activity/[id]/edit/page.tsx` → `/activity/123/edit` (edit activity)
- `app/auth/login/page.tsx` → `/auth/login`

### Dynamic Routes

Use `[param]` for dynamic segments:
- `[id]`: Single dynamic parameter
- Access via `params` prop in page components:
  ```typescript
  export default function ActivityPage({ params }: { params: { id: string } }) {
    const activityId = params.id;
  }
  ```

### Layouts

- `app/layout.tsx`: Root layout (wraps all pages)
- `app/auth/layout.tsx`: Auth-specific layout (if exists)
- Layouts are nested and wrap their route segments

### Client vs Server Components

- **Server Components** (default): Can fetch data directly, no `'use client'` directive
- **Client Components**: Add `'use client'` at the top for interactivity, hooks, browser APIs

**Pattern**: Use Server Components by default, add `'use client'` only when needed (state, effects, event handlers).

### Navigation

Use Next.js `Link` and `useRouter`:

```typescript
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// Link component
<Link href="/activity/123">View Activity</Link>

// Programmatic navigation
const router = useRouter();
router.push('/activity/123');
router.back();
```

### Loading States

- `app/loading.tsx`: Loading UI for the route segment
- Use Suspense boundaries for granular loading states

## 14. TypeScript & Error Handling

### TypeScript Configuration

- **Strict Mode**: Enabled in `tsconfig.json`
- **Path Aliases**: `@/*` maps to `src/*` (e.g., `@/components/ui/button`)
- **Type Safety**: Always define types for props, API responses, and state

### Error Handling Pattern

The app uses a centralized error handling system in `src/lib/error-handler.ts`:

**Functions**:
- `getErrorMessage(error)`: Converts any error to a user-friendly string
- `extractErrorMessageFromResponse(responseData, fallback)`: Extracts error messages from API responses

**Usage in Services**:
```typescript
try {
  const data = await activityService.getAll();
} catch (error) {
  const message = getErrorMessage(error);
  toast({ title: "Error", description: message, variant: "destructive" });
}
```

**Error Response Structure**: The API may return errors in various formats:
- `{ detail: "Error message" }`
- `{ message: "Error message" }`
- `{ error: "Error message" }`

The error handler tries these in order and falls back to a default message.

### Type Definitions

Types are currently defined inline in service files. For shared types, consider:
- Creating `src/types/` directory
- Exporting interfaces from a central location
- Using type utilities for common patterns

**Example**:
```typescript
// src/types/activity.ts
export interface Activity {
  id: number;
  name: string;
  // ...
}
```

## 15. Environment Variables & Development

### Environment Variables

Create a `.env.local` file in the project root (not committed to git):

```bash
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1

# Production example:
# NEXT_PUBLIC_API_URL=https://rpletec.fun/api/v1
```

**Important**: Only variables prefixed with `NEXT_PUBLIC_` are exposed to the browser. Use these for public configuration like API URLs.

### Development Workflow

**Available Scripts** (from `package.json`):
- `npm run dev`: Start development server with Turbopack (`next dev --turbopack`)
- `npm run build`: Create production build (`next build --turbopack`)
- `npm run start`: Start production server (`next start`)
- `npm run lint`: Run ESLint (`eslint .`)
- `npm run format`: Format code with Prettier (`prettier --write .`)
- `npm run format:check`: Check formatting without modifying files

### Development Best Practices

1. **Before Committing**:
   - Run `npm run lint` to check for errors
   - Run `npm run format` to ensure consistent formatting
   - Test the feature in development mode

2. **Code Quality**:
   - Follow TypeScript strict mode
   - Use ESLint rules (configured in `eslint.config.mjs`)
   - Use Prettier for formatting (configured with Tailwind plugin)

3. **Testing Locally**:
   - Ensure backend API is running (default: `http://localhost:8000`)
   - Check browser console for errors
   - Test responsive design on different screen sizes
   - Verify dark mode functionality

### Key Technologies

- **Next.js 15.5.6**: React framework with App Router
- **React 19.1.0**: UI library
- **TypeScript 5**: Type safety
- **Tailwind CSS 4**: Styling
- **Radix UI**: Accessible component primitives
- **Lucide React**: Icon library
- **date-fns**: Date manipulation
- **Leaflet/React-Leaflet**: Maps
- **next-themes**: Theme management (light/dark mode)

## 16. Maps & Location Services

The application uses Leaflet and React-Leaflet for map functionality. Maps are client-side only and must be dynamically imported.

### Map Components

- **`InteractiveSearchMap`** (`src/components/map/interactive-search-map.tsx`): Full-featured search map with bounds selection, markers for activities and establishments, and user location.
- **`LeafletMap`** (`src/components/business/location-map/LeafletMap.tsx`): Editable map for selecting coordinates (used in forms).
- **`LeafletReadOnlyMap`** (`src/components/business/location-map/LeafletReadOnlyMap.tsx`): Read-only map for displaying locations.

### Dynamic Import Pattern

**CRITICAL**: All map components must be dynamically imported with `ssr: false` to prevent server-side rendering issues:

```typescript
import dynamic from 'next/dynamic';

const InteractiveSearchMap = dynamic(
  () => import('@/components/map/interactive-search-map'),
  { ssr: false }
);
```

### Map Configuration

- **Tile Provider**: OpenStreetMap (default)
- **Default Center**: Configurable per component
- **Icons**: Custom SVG icons for activities (blue) and establishments (green)
- **Features**: Marker clustering, bounds selection, user location, popups

### Geocoding

The app includes geocoding utilities in `src/utils/geocode-helper.ts` for converting addresses to coordinates and vice versa.

## 17. Theme Management (Light/Dark Mode)

The application supports light and dark themes using `next-themes`.

### Theme Provider

The `ThemeProvider` is configured in `src/app/layout.tsx`:

```typescript
<ThemeProvider
  attribute="class"
  enableSystem
  disableTransitionOnChange
  storageKey="theme"
  defaultTheme="system"
>
```

### Theme Toggle

Use the `ThemeToggle` component (`src/components/theme/theme-toggle.tsx`) to allow users to switch themes.

### Theme-Aware Styling

- **CSS Variables**: All colors are defined as CSS variables in `globals.css` that automatically adapt to the theme.
- **Tailwind Classes**: Use semantic color classes (`bg-background`, `text-foreground`, etc.) instead of hardcoded colors.
- **Dark Mode Classes**: Use `dark:` prefix for dark mode specific styles:
  ```tsx
  <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100">
  ```

### Theme Storage

The theme preference is stored in localStorage under the key `theme` and persists across sessions.

## 18. Quick Reference Guide

This section provides quick access to common patterns and file locations for agents working on this codebase.

### Common File Locations

| Purpose | Location |
|---------|----------|
| API Configuration | `src/lib/api-config.ts` |
| Error Handling | `src/lib/error-handler.ts` |
| Authentication Context | `src/contexts/auth-context.tsx` |
| Booking Context | `src/contexts/booking-context.tsx` |
| Toast Hook | `src/hooks/use-toast.ts` |
| Alert Hook | `src/hooks/use-alert.tsx` |
| Reservations Hook | `src/hooks/use-reservations.ts` |
| Activity Service | `src/services/activityService.ts` |
| Auth Service | `src/services/authService.ts` |
| Reservation Service | `src/services/reservationService.ts` |
| UI Components | `src/components/ui/` |
| Global Styles | `src/app/globals.css` |
| Tailwind Config | `tailwind.config.ts` |

### Common Patterns

**Creating a New Page**:
1. Create folder in `src/app/[route-name]/`
2. Add `page.tsx` file
3. Use `'use client'` if you need interactivity
4. Wrap content in container: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`

**Making an API Call**:
1. Add method to appropriate service in `src/services/`
2. Use `buildApiUrl()` from `src/lib/api-config.ts`
3. Handle errors with `extractErrorMessageFromResponse()`
4. Use try/catch and show toast on error

**Adding a New Filter**:
1. Create component in `src/components/filters/`
2. Make it a controlled component (props for value and callbacks)
3. Follow `PriceFilter` pattern
4. Add to filter state in parent page component

**Protecting a Route**:
```typescript
import { useAuthToken } from '@/hooks/use-auth-token';

export default function ProtectedPage() {
  const { token, loading } = useAuthToken({ required: true });
  if (loading) return <LoadingSpinner />;
  // ... page content
}
```

**Showing a Toast**:
```typescript
import { toast } from '@/hooks/use-toast';

toast({ title: "Success", description: "Operation completed" });
```

**Showing an Alert**:
```typescript
import { useAlert } from '@/hooks/use-alert';

const { showAlert } = useAlert();
showAlert({ title: "Confirm", description: "Are you sure?" });
```

**Confirmation Dialog for Destructive Actions**:
```typescript
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const [showDialog, setShowDialog] = useState(false);

<Dialog open={showDialog} onOpenChange={setShowDialog}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Confirm Action</DialogTitle>
      <DialogDescription>This action cannot be undone.</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
      <Button variant="destructive" onClick={handleConfirm}>Confirm</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

**Status-Based Filtering**:
```typescript
const filtered = useMemo(() => {
  return items.filter(item => {
    if (filter === 'active') return item.status === 'confirmed' && isFuture(item);
    if (filter === 'cancelled') return item.status === 'cancelled';
    return true; // 'all'
  });
}, [items, filter]);
```

### Code Quality Checklist

Before submitting code, ensure:
- [ ] TypeScript types are defined for all props and state
- [ ] Error handling is implemented (try/catch with user-friendly messages)
- [ ] Loading states are shown during async operations
- [ ] Responsive design works on mobile, tablet, and desktop
- [ ] Dark mode is tested and works correctly
- [ ] ESLint passes (`npm run lint`)
- [ ] Code is formatted (`npm run format`)
- [ ] No console errors in browser
- [ ] Accessibility considerations (semantic HTML, ARIA labels where needed)

### Getting Help

- **Design System**: See sections 1-7 for UI/UX guidelines
- **Architecture**: See sections 8-9 for component patterns
- **Project Structure**: See section 10 for directory organization
- **API Integration**: See section 11 for service layer patterns
- **Authentication**: See section 12 for auth patterns
- **Routing**: See section 13 for Next.js routing
- **Development**: See section 15 for workflow and scripts