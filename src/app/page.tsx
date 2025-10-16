"use client"

import { useState, useMemo } from "react"
import { activities } from "@/lib/activities-data"
import TrendingCarousel from "@/components/activities/trending-carousel"
import ActivityList from "@/components/activities/activity-list"
import SearchBar from "@/components/search/search-bar"
import LocationFilter from "@/components/filters/location-filter"
import TypeFilter from "@/components/filters/type-filter"
import RatingFilter from "@/components/filters/rating-filter"
import PriceFilter from "@/components/filters/price-filter"
import AvailabilityFilter from "@/components/filters/availability-filter"
import FilterSummary from "@/components/filters/filter-summary"
import { Button } from "@/components/ui/button"
import { ChevronDown, ChevronUp } from "lucide-react"
import { format } from "date-fns"

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({
    location: { country: "", city: "", neighborhood: "" },
    types: [] as string[],
    rating: { min: 1, max: 5 },
    price: { min: 0, max: 10000 },
    availability: null as Date | null,
  })

  const filteredActivities = useMemo(() => {
    return activities.filter((activity) => {
      // Search
      if (searchQuery && !activity.name.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false
      }

      // Location
      if (filters.location.neighborhood && activity.location.neighborhood !== filters.location.neighborhood) {
        return false
      } else if (filters.location.city && activity.location.city !== filters.location.city) {
        return false
      } else if (filters.location.country && activity.location.country !== filters.location.country) {
        return false
      }

      // Type
      if (filters.types.length > 0 && !filters.types.includes(activity.type)) {
        return false
      }

      // Rating
      if (activity.rating < filters.rating.min || activity.rating > filters.rating.max) {
        return false
      }

      // Price
      if (activity.price < filters.price.min || activity.price > filters.price.max) {
        return false
      }

      // Availability
      if (filters.availability) {
        const dateStr = format(filters.availability, "yyyy-MM-dd")
        if (!activity.availableDates?.includes(dateStr)) {
          return false
        }
      }

      return true
    })
  }, [searchQuery, filters])

  const trendingActivities = filteredActivities.filter(
    (activity) => activity.trending && activity.rating >= 4.5 && activity.reviews >= 200,
  )

  const activeFiltersCount = useMemo(() => {
    let count = 0
    if (filters.location.country || filters.location.city || filters.location.neighborhood) count++
    if (filters.types.length > 0) count++
    if (filters.rating.min !== 1 || filters.rating.max !== 5) count++
    if (filters.price.min !== 0 || filters.price.max !== 10000) count++
    if (filters.availability) count++
    return count
  }, [filters])

  const clearAllFilters = () => {
    setSearchQuery("")
    setFilters({
      location: { country: "", city: "", neighborhood: "" },
      types: [],
      rating: { min: 1, max: 5 },
      price: { min: 0, max: 10000 },
      availability: null,
    })
  }

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border bg-card px-4 py-4 md:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SearchBar value={searchQuery} onChange={setSearchQuery} />

          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className="mt-3 w-full justify-between md:hidden"
          >
            <span>Filtros {activeFiltersCount > 0 && `(${activeFiltersCount})`}</span>
            {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>

          {/* Mobile Filters */}
          {showFilters && (
            <div className="mt-4 space-y-4 rounded-lg border border-border p-4 md:hidden">
              <LocationFilter
                country={filters.location.country}
                city={filters.location.city}
                neighborhood={filters.location.neighborhood}
                onCountryChange={(country) => {
                  setFilters((prev) => ({
                    ...prev,
                    location: { country, city: "", neighborhood: "" },
                  }))
                }}
                onCityChange={(city) => {
                  setFilters((prev) => ({
                    ...prev,
                    location: { ...prev.location, city, neighborhood: "" },
                  }))
                }}
                onNeighborhoodChange={(neighborhood) => {
                  setFilters((prev) => ({
                    ...prev,
                    location: { ...prev.location, neighborhood },
                  }))
                }}
                onClear={() => {
                  setFilters((prev) => ({
                    ...prev,
                    location: { country: "", city: "", neighborhood: "" },
                  }))
                }}
              />

              <div className="border-t border-border pt-4">
                <TypeFilter
                  selectedTypes={filters.types}
                  onToggleType={(type) => {
                    setFilters((prev) => ({
                      ...prev,
                      types: prev.types.includes(type) ? prev.types.filter((t) => t !== type) : [...prev.types, type],
                    }))
                  }}
                  onClear={() => {
                    setFilters((prev) => ({ ...prev, types: [] }))
                  }}
                />
              </div>

              <div className="border-t border-border pt-4">
                <RatingFilter
                  min={filters.rating.min}
                  max={filters.rating.max}
                  onChange={([min, max]) => {
                    setFilters((prev) => ({ ...prev, rating: { min, max } }))
                  }}
                  onClear={() => {
                    setFilters((prev) => ({ ...prev, rating: { min: 1, max: 5 } }))
                  }}
                />
              </div>

              <div className="border-t border-border pt-4">
                <PriceFilter
                  min={filters.price.min}
                  max={filters.price.max}
                  onMinChange={(min) => {
                    setFilters((prev) => ({ ...prev, price: { ...prev.price, min } }))
                  }}
                  onMaxChange={(max) => {
                    setFilters((prev) => ({ ...prev, price: { ...prev.price, max } }))
                  }}
                  onClear={() => {
                    setFilters((prev) => ({ ...prev, price: { min: 0, max: 10000 } }))
                  }}
                />
              </div>

              <div className="border-t border-border pt-4">
                <AvailabilityFilter
                  selectedDate={filters.availability}
                  onDateChange={(date) => {
                    setFilters((prev) => ({ ...prev, availability: date }))
                  }}
                  onClear={() => {
                    setFilters((prev) => ({ ...prev, availability: null }))
                  }}
                />
              </div>
            </div>
          )}

          {/* Desktop Filters */}
          <div className="mt-4 hidden grid-cols-5 gap-4 md:grid">
            <LocationFilter
              country={filters.location.country}
              city={filters.location.city}
              neighborhood={filters.location.neighborhood}
              onCountryChange={(country) => {
                setFilters((prev) => ({
                  ...prev,
                  location: { country, city: "", neighborhood: "" },
                }))
              }}
              onCityChange={(city) => {
                setFilters((prev) => ({
                  ...prev,
                  location: { ...prev.location, city, neighborhood: "" },
                }))
              }}
              onNeighborhoodChange={(neighborhood) => {
                setFilters((prev) => ({
                  ...prev,
                  location: { ...prev.location, neighborhood },
                }))
              }}
              onClear={() => {
                setFilters((prev) => ({
                  ...prev,
                  location: { country: "", city: "", neighborhood: "" },
                }))
              }}
            />

            <TypeFilter
              selectedTypes={filters.types}
              onToggleType={(type) => {
                setFilters((prev) => ({
                  ...prev,
                  types: prev.types.includes(type) ? prev.types.filter((t) => t !== type) : [...prev.types, type],
                }))
              }}
              onClear={() => {
                setFilters((prev) => ({ ...prev, types: [] }))
              }}
            />

            <RatingFilter
              min={filters.rating.min}
              max={filters.rating.max}
              onChange={([min, max]) => {
                setFilters((prev) => ({ ...prev, rating: { min, max } }))
              }}
              onClear={() => {
                setFilters((prev) => ({ ...prev, rating: { min: 1, max: 5 } }))
              }}
            />

            <PriceFilter
              min={filters.price.min}
              max={filters.price.max}
              onMinChange={(min) => {
                setFilters((prev) => ({ ...prev, price: { ...prev.price, min } }))
              }}
              onMaxChange={(max) => {
                setFilters((prev) => ({ ...prev, price: { ...prev.price, max } }))
              }}
              onClear={() => {
                setFilters((prev) => ({ ...prev, price: { min: 0, max: 10000 } }))
              }}
            />

            <AvailabilityFilter
              selectedDate={filters.availability}
              onDateChange={(date) => {
                setFilters((prev) => ({ ...prev, availability: date }))
              }}
              onClear={() => {
                setFilters((prev) => ({ ...prev, availability: null }))
              }}
            />
          </div>

          <div className="mt-4">
            <FilterSummary activeFiltersCount={activeFiltersCount} onClearAll={clearAllFilters} />
          </div>

          <div className="mt-3 text-sm text-muted-foreground">Mostrando {filteredActivities.length} actividades</div>
        </div>
      </section>

      {trendingActivities.length > 0 && (
        <section className="px-4 py-6 md:px-6 lg:px-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-foreground md:text-2xl">Más Populares</h2>
            <span className="text-xs text-muted-foreground">Actualizado hoy</span>
          </div>
          <TrendingCarousel activities={trendingActivities} />
        </section>
      )}

      <section className="px-4 py-6 md:px-6 lg:px-8">
        <h2 className="mb-4 text-xl font-bold text-foreground md:text-2xl">Todas las Actividades</h2>
        {filteredActivities.length > 0 ? (
          <ActivityList activities={filteredActivities} />
        ) : (
          <div className="py-12 text-center">
            <p className="text-lg text-muted-foreground">No se encontraron resultados</p>
            <Button
              onClick={clearAllFilters}
              className="mt-4 bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </section>
    </main>
  )
}
