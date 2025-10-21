'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Activity } from '@/lib/activities-data';

interface BookingContextType {
  selectedActivity: Activity | null;
  selectedDate: Date | null;
  setSelectedActivity: (activity: Activity) => void;
  setSelectedDate: (date: Date | null) => void;
  clearBooking: () => void;
}

const BookingContext = createContext<BookingContextType | undefined>(undefined);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const clearBooking = () => {
    setSelectedActivity(null);
    setSelectedDate(null);
  };

  return (
    <BookingContext.Provider
      value={{
        selectedActivity,
        selectedDate,
        setSelectedActivity,
        setSelectedDate,
        clearBooking,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const context = useContext(BookingContext);
  if (context === undefined) {
    throw new Error('useBooking must be used within a BookingProvider');
  }
  return context;
}
