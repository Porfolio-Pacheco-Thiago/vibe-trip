The `ActivityPageClient.test.tsx` is consistently failing with an `AggregateError` during the `render` call, even after extensive debugging and simplification.

**Context:**
- The project uses Next.js, TypeScript, Jest, and React Testing Library.
- The basic Jest setup is confirmed to be working (simple component tests pass).
- The `ActivityPageClient` component uses several hooks (`useState`, `useEffect`, `useMemo`, `useRef`, `useDebounce`) and interacts with `activityService` to fetch data.
- The `activityService` is mocked using `jest.mock('@/services/activityService')`, and `fetchPaginatedAppActivities` is mocked to return resolved values.
- The global `fetch` function is mocked in `jest.setup.js` to prevent actual network requests.
- The `ActivityPageClient` component was temporarily simplified to just return `<div>Hello</div>`, and the test was simplified to just render it and assert for "Hello", but the `AggregateError` persisted.
- The `useDebounceWithImmediate` hook was reverted to the simpler `useDebounce` hook, and related changes in `ActivityPageClient.tsx`, `PageHeader.tsx`, and `SearchBar.tsx` were made.
- The current test file `src/__tests__/app/activity/ActivityPageClient.test.tsx` is simplified to only test the initial render.

**Problem:**
The `render` function in `ActivityPageClient.test.tsx` is throwing an `AggregateError`, preventing any tests from running successfully. The error message itself is generic and doesn't provide specific details about the cause.

**Goal:**
Identify and fix the root cause of the `AggregateError` in `ActivityPageClient.test.tsx` to allow the tests to run successfully.

**Current File Contents:**

```typescript
// /home/muribe/CursorProjects/VibeTripFront/jest.setup.js
require('@testing-library/jest-dom');

global.fetch = jest.fn(() =>
  Promise.resolve({
    json: () => Promise.resolve({}),
  })
);
```

```typescript
// /home/muribe/CursorProjects/VibeTripFront/src/__tests__/app/activity/ActivityPageClient.test.tsx
import { render, screen } from '@testing-library/react';
import ActivityPageClient from '@/app/activity/ActivityPageClient';
import { AppActivity, activityService } from '@/services/activityService';

jest.mock('@/services/activityService');

const mockActivities: AppActivity[] = [
  {
    id: 1,
    name: 'Test Activity 1',
    type: 'experiencia',
    rating: 4.5,
    reviews: 100,
    price: 100,
    location: {
      country: 'Argentina',
      city: 'Buenos Aires',
      neighborhood: 'Palermo',
      address: 'Test Address 1',
      coordinates: { lat: 0, lng: 0 },
    },
    image: '/placeholder.svg',
    description: 'Test Description 1',
    media: { photos: ['/placeholder.svg'] },
  },
  {
    id: 2,
    name: 'Test Activity 2',
    type: 'experiencia',
    rating: 4.0,
    reviews: 50,
    price: 200,
    location: {
      country: 'Argentina',
      city: 'Buenos Aires',
      neighborhood: 'Palermo',
      address: 'Test Address 2',
      coordinates: { lat: 0, lng: 0 },
    },
    image: '/placeholder.svg',
    description: 'Test Description 2',
    media: { photos: ['/placeholder.svg'] },
  },
];

describe('ActivityPageClient', () => {
  it('should render the initial activities', async () => {
    (activityService.fetchPaginatedAppActivities as jest.Mock).mockResolvedValue({ activities: mockActivities, total: 2 });
    render(
      <ActivityPageClient
        initialActivities={mockActivities}
        initialTotalPages={1}
      />
    );

    expect(await screen.findByText('Test Activity 1')).toBeInTheDocument();
    expect(await screen.findByText('Test Activity 2')).toBeInTheDocument();
  });
});
```

```typescript
// /home/muribe/CursorProjects/VibeTripFront/src/app/activity/ActivityPageClient.tsx
'use client';

import PageHeader from '@/components/activities/PageHeader';
import FiltersPanel from '@/components/activities/FiltersPanel';
import ActiveFilters from '@/components/activities/ActiveFilters';
import TrendingSection from '@/components/activities/TrendingSection';
import ResultsSection from '@/components/activities/ResultsSection';
import { useDebounce } from '@/hooks/use-debounce';
import { useState, useMemo, useEffect, useRef } from 'react';
import { activityService, type AppActivity } from '@/services/activityService';
import { getErrorMessage } from '@/lib/error-handler';
import { format } from 'date-fns';

interface ActivityPageClientProps {
  initialActivities: AppActivity[];
  initialTotalPages: number;
}

export default function ActivityPageClient({ initialActivities, initialTotalPages }: ActivityPageClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 500);

  const [showFilters, setShowFilters] = useState(false);
  const [activities, setActivities] = useState<AppActivity[]>(initialActivities);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<
    'popular' | 'price-asc' | 'price-desc' | 'rating'
  >('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [filters, setFilters] = useState({
    location: { country: '', city: '', neighborhood: '' },
    types: [] as string[],
    rating: { min: 1, max: 5 },
    price: { min: 0, max: 10000 },
    availability: null as Date | null,
  });

  const PAGE_SIZE = 10;

  const isInitialMount = useRef(true);

  // Cargar actividades desde la API
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // If search bar is cleared, reset to page 1
    if (debouncedSearchQuery === '' && currentPage !== 1) {
      setCurrentPage(1);
      return; // Skip this fetch, let the currentPage change trigger a new fetch
    }

    let mounted = true;
    setLoading(true);

    const fetchActivities = async () => {
      try {
        const { activities: fetchedActivities, total } = await activityService.fetchPaginatedAppActivities({
          page: currentPage,
          limit: PAGE_SIZE,
          search: debouncedSearchQuery,
        });

        if (mounted) {
          setActivities(fetchedActivities);
          setTotalPages(Math.ceil(total / PAGE_SIZE));
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(getErrorMessage(err));
        }
      }
      if (mounted) {
        setLoading(false);
      }
    };

    fetchActivities();

    return () => {
      mounted = false;
    };
  }, [currentPage, debouncedSearchQuery]);

  const filteredActivities = useMemo(() => {
    let filtered = activities.filter((activity) => {
      // Search
      if (
        searchQuery &&
        !activity.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !activity.description?.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      // Location
      if (
        filters.location.neighborhood &&
        activity.location.neighborhood !== filters.location.neighborhood
      ) {
        return false;
      }
      if (filters.location.city && activity.location.city !== filters.location.city) {
        return false;
      }
      if (filters.location.country && activity.location.country !== filters.location.country) {
        return false;
      }
      // Type
      if (filters.types.length > 0 && !filters.types.includes(activity.type)) {
        return false;
      }
      // Rating
      if (activity.rating > 0 && (activity.rating < filters.rating.min || activity.rating > filters.rating.max)) {
        return false;
      }
      // Price
      if (activity.price < filters.price.min || activity.price > filters.price.max) {
        return false;
      }
      // Availability
      if (filters.availability) {
        const dateStr = format(filters.availability, 'yyyy-MM-dd');
        if (!activity.availableDates?.includes(dateStr)) {
          return false;
        }
      }
      return true;
    });

    // Ordenamiento
    switch (sortBy) {
      case 'popular':
        filtered.sort((a, b) => {
          if (b.rating !== a.rating) return b.rating - a.rating;
          return b.reviews - a.reviews;
        });
        break;
      case 'price-asc':
        filtered.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        filtered.sort((a, b) => b.price - b.price);
        break;
      case 'rating':
        filtered.sort((a, b) => b.rating - a.rating);
        break;
    }

    return filtered;
  }, [filters, activities, sortBy, searchQuery]);

  const [topPopularActivities, setTopPopularActivities] = useState<AppActivity[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);

  useEffect(() => {
    const fetchTopPopular = async () => {
      setTrendingLoading(true);
      try {
        const { activities } = await activityService.fetchPaginatedAppActivities({
          page: 1,
          limit: 10,
        });
        setTopPopularActivities(activities);
      } catch (error) {
        console.error('Failed to fetch top popular activities', error);
      } finally {
        setTrendingLoading(false);
      }
    };
    fetchTopPopular();
  }, []);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (
      filters.location.country ||
      filters.location.city ||
      filters.location.neighborhood
    )
      count++;
    if (filters.types.length > 0) count++;
    if (filters.rating.min !== 1 || filters.rating.max !== 5) count++;
    if (filters.price.min !== 0 || filters.price.max !== 10000) count++;
    if (filters.availability) count++;
    return count;
  }, [filters]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilters({
      location: { country: '', city: '', neighborhood: '' },
      types: [],
      rating: { min: 1, max: 5 },
      price: { min: 0, max: 10000 },
      availability: null,
    });
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50/30 via-white to-purple-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      <style jsx global>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes pulse-subtle {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.8;
          }
        }
        .animate-slideDown {
          animation: slideDown 0.3s ease-out;
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out;
        }
      `}</style>

      <PageHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onFiltersToggle={() => setShowFilters(!showFilters)}
        activeFiltersCount={activeFiltersCount}
      />

      {showFilters && (
        <FiltersPanel
          filters={filters}
          onFiltersChange={setFilters}
          onClearAll={clearAllFilters}
          onClose={() => setShowFilters(false)}
          activeFiltersCount={activeFiltersCount}
        />
      )}

      {activeFiltersCount > 0 && (
        <ActiveFilters filters={filters} onFiltersChange={setFilters} />
      )}

      <TrendingSection activities={topPopularActivities} loading={trendingLoading} />

      <ResultsSection
        loading={loading}
        error={error}
        filteredActivities={filteredActivities}
        searchQuery={searchQuery}
        sortBy={sortBy}
        onSortByChange={(value) => setSortBy(value)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalPages={totalPages}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        onClearAllFilters={clearAllFilters}
      />
    </main>
  );
}