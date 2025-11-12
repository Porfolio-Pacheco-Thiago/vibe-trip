'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Activity } from '@/lib/activities-data';
import type { RestaurantOut } from '@/services/establishmentService';

interface BookingContextType {
  selectedActivity: Activity | null;
  selectedRestaurant: RestaurantOut | null;
  selectedDate: Date | null;
  selectedTime: string | null;
  setSelectedActivity: (activity: Activity) => void;
  setSelectedRestaurant: (restaurant: RestaurantOut | null) => void;
  setSelectedDate: (date: Date | null) => void;
  setSelectedTime: (time: string | null) => void;
  clearBooking: () => void;
}

const BookingContext = createContext<BookingContextType | undefined>(undefined);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null
  );
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantOut | null>(
    null
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const clearBooking = () => {
    setSelectedActivity(null);
    setSelectedRestaurant(null);
    setSelectedDate(null);
    setSelectedTime(null);
  };

  return (
    <BookingContext.Provider
      value={{
        selectedActivity,
        selectedRestaurant,
        selectedDate,
        selectedTime,
        setSelectedActivity,
        setSelectedRestaurant,
        setSelectedDate,
        setSelectedTime,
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
