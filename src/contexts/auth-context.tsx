'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

interface User {
  email: string;
  name?: string;
  surname?: string;
}

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  login: (user: User) => void;
  logout: () => void;
  register: (
    email: string,
    password: string,
    name?: string,
    surname?: string
  ) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const register = async (
    email: string,
    password: string,
    name?: string,
    surname?: string
  ): Promise<{ success: boolean; error?: string }> => {
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Validate password
    const passwordRegex = /^(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;
    if (!passwordRegex.test(password)) {
      return { success: false, error: 'La contraseña no cumple requisitos' };
    }

    // Check if email exists (mock)
    const existingEmails = ['test@example.com'];
    if (existingEmails.includes(email)) {
      return { success: false, error: 'El correo ya existe' };
    }

    const newUser = { email, name, surname };
    setUser(newUser);
    return { success: true };
  };

  const login = (user: User) => {
    setUser(user);
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn: !!user, login, logout, register }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
