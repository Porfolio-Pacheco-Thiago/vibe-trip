## Project Overview

This is a Next.js web application for VibeTrip, a platform similar to TripAdvisor. The application is built with a focus on a modern, responsive, and animated user interface.

**Key Technologies:**

*   **Framework:** Next.js (with App Router)
*   **Language:** TypeScript
*   **Styling:** Tailwind CSS
*   **Linting & Formatting:** ESLint & Prettier

**Architecture:**

*   The frontend is a Next.js application.
*   It communicates with a backend API for data and authentication. The base URL for the API is configured in `src/lib/api-config.ts`.
*   Authentication is handled using a token-based system, with services defined in `src/services/authService.ts`.
*   The application uses context (`src/contexts/auth-context.tsx`, `src/contexts/booking-context.tsx`) for state management.
*   The UI is built with a component-based architecture, with components located in `src/components`.

## Building and Running

*   **Development:** To run the development server, use the following command:

    ```bash
    npm run dev
    ```

*   **Building:** To create a production build, use the following command:

    ```bash
    npm run build
    ```

*   **Starting:** To start the production server, use the following command:

    ```bash
    npm run start
    ```

*   **Linting:** To check for linting errors, use the following command:

    ```bash
    npm run lint
    ```

*   **Formatting:** To format the code, use the following command:

    ```bash
    npm run format
    ```

## Development Conventions

*   Follow the instructions in `.github/instructions/VibeTripInstrucciones.instructions.md` to maintain the style and quality of the project.
*   The project uses Tailwind CSS for styling. Customizations are defined in `tailwind.config.ts`.
*   The project uses TypeScript. Make sure to follow the types and interfaces defined in the project.
*   The project uses ESLint and Prettier for code quality. Make sure to run the linting and formatting scripts before committing any changes.

## Activity Page Architecture

The activity listing page (`src/app/activity/page.tsx`) has been refactored to improve performance and maintainability.

*   **Server Component (`page.tsx`):** The main page is a Next.js Server Component. It is responsible for fetching the initial list of activities from the API on the server. This provides a faster initial page load with server-side rendering (SSR).

*   **Client Component (`ActivityPageClient.tsx`):** The server component renders a client component (`src/app/activity/ActivityPageClient.tsx`) and passes the initial activities to it. This client component handles all user interactions, including:
    *   Searching and filtering.
    *   Pagination.
    *   Sorting.

*   **Modular UI Components:** The UI of the activity page is broken down into smaller, reusable components located in `src/components/activities/`:
    *   `PageHeader.tsx`
    *   `FiltersPanel.tsx`
    *   `ActiveFilters.tsx`
    *   `TrendingSection.tsx`
    *   `ResultsSection.tsx`

*   **Debounced Search:** The search functionality uses a custom `useDebounceWithImmediate` hook (`src/hooks/use-debounce-with-immediate.ts`) to provide a responsive search experience with debouncing and immediate search on "Enter" key press.

This architecture separates the data fetching concerns from the UI and user interaction logic, following modern Next.js best practices.
