// auth-context.tsx - Contexto de autenticación global
'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';

interface User {
  email: string;
  role?: string;
  firstName?: string;
  lastName?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, userData: User, remember: boolean) => void;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Cargar datos de autenticación al montar
  useEffect(() => {
    const loadAuth = () => {
      // Primero intentar cargar desde localStorage (si marcó "Recordarme")
      const savedToken = localStorage.getItem('vibetrip_token');
      const savedUser = localStorage.getItem('vibetrip_user');

      if (savedToken && savedUser) {
        try {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
        } catch (e) {
          console.error('Error parsing saved user data:', e);
          localStorage.removeItem('vibetrip_token');
          localStorage.removeItem('vibetrip_user');
        }
      } else {
        // Si no está en localStorage, verificar cookie de sesión
        const match = document.cookie.match(/(?:^|; )vibetrip_token=([^;]*)/);
        if (match) {
          setToken(match[1]);
          // Intentar cargar usuario desde sessionStorage
          const sessionUser = sessionStorage.getItem('vibetrip_user');
          if (sessionUser) {
            try {
              setUser(JSON.parse(sessionUser));
            } catch (e) {
              console.error('Error parsing session user data:', e);
            }
          }
        }
      }
      setLoading(false);
    };

    loadAuth();
  }, []);

  const login = (newToken: string, userData: User, remember: boolean) => {
    setToken(newToken);
    setUser(userData);

    if (remember) {
      // Guardar en localStorage (persistente)
      localStorage.setItem('vibetrip_token', newToken);
      localStorage.setItem('vibetrip_user', JSON.stringify(userData));
    } else {
      // Guardar solo en sessionStorage (se borra al cerrar navegador)
      sessionStorage.setItem('vibetrip_user', JSON.stringify(userData));
    }

    // Siempre guardar cookie de sesión
    document.cookie = `vibetrip_token=${newToken}; path=/; max-age=${remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24}`;
  };

  const logout = () => {
    setToken(null);
    setUser(null);

    // Limpiar todo
    localStorage.removeItem('vibetrip_token');
    localStorage.removeItem('vibetrip_user');
    localStorage.removeItem('access_token'); // Para compatibilidad
    sessionStorage.removeItem('vibetrip_user');

    // Borrar cookie
    document.cookie =
      'vibetrip_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        login,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}
