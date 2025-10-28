'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react';

export type UserRole = 'tourist' | 'establishment';

interface User {
  email: string;
  name?: string;
  surname?: string;
  role: UserRole;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  loading: boolean;
  login: (user: User, token: string, remember?: boolean) => void;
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
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Cargar datos de autenticación al montar
  useEffect(() => {
    const loadAuth = async () => {
      const savedToken = localStorage.getItem('access_token');
      const savedUser = localStorage.getItem('vibetrip_user');
      console.log('AuthContext - loadAuth:', { savedToken: !!savedToken, savedUser });
      if (savedToken && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser);
          setToken(savedToken);
          setUser(parsedUser);
        } catch (e) {
          console.error('Error parsing saved user data:', e);
          localStorage.removeItem('access_token');
          localStorage.removeItem('vibetrip_user');
        }
      } else if (savedToken && !savedUser) {
        // Si hay token pero no usuario, obtener datos del usuario desde el backend
        try {
          const res = await fetch('/api/v1/auth/me', {
            headers: { Authorization: `Bearer ${savedToken}` },
          });
          if (res.ok) {
            const userData = await res.json();
            setToken(savedToken);
            setUser(userData);
            // Guardar en localStorage para futuras recargas
            localStorage.setItem('vibetrip_user', JSON.stringify(userData));
          } else {
            setToken(null);
            setUser(null);
            localStorage.removeItem('access_token');
          }
        } catch (e) {
          setToken(null);
          setUser(null);
          localStorage.removeItem('access_token');
        }
      } else {
        // Si no está en localStorage, verificar cookie de sesión
        const match = document.cookie.match(/(?:^|; )access_token=([^;]*)/);
        if (match) {
          setToken(match[1]);
          // Intentar cargar usuario desde sessionStorage
          const sessionUser = sessionStorage.getItem('vibetrip_user');
          if (sessionUser) {
            try {
              const parsedUser = JSON.parse(sessionUser);
              setUser(parsedUser);
            } catch (e) {
              console.error('Error parsing session user data:', e);
            }
          } else {
            // Si hay cookie pero no usuario, también intentar fetch
            try {
              const res = await fetch('/api/v1/auth/me', {
                headers: { Authorization: `Bearer ${match[1]}` },
              });
              if (res.ok) {
                const userData = await res.json();
                setUser(userData);
                localStorage.setItem('vibetrip_user', JSON.stringify(userData));
              }
            } catch {}
          }
        }
      }
      setLoading(false);
    };
    loadAuth();
  }, []);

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

    const newUser: User = { email, name, surname, role: 'tourist' }; // Por defecto, registrar como turista
    setUser(newUser);
    return { success: true };
  };

  const login = (
    userData: User,
    newToken: string,
    remember: boolean = false
  ) => {
    console.log('Auth context login called with:', userData);
    setUser(userData);
    setToken(newToken);

    if (remember) {
      // Guardar en localStorage (persistente)
      localStorage.setItem('access_token', newToken);
      localStorage.setItem('vibetrip_user', JSON.stringify(userData));
      console.log('Saved to localStorage:', userData);
    } else {
      // Guardar solo en sessionStorage (se borra al cerrar navegador)
      sessionStorage.setItem('vibetrip_user', JSON.stringify(userData));
      console.log('Saved to sessionStorage:', userData);
    }

    // Siempre guardar cookie de sesión
    const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24; // 30 días o 1 día
    document.cookie = `access_token=${newToken}; path=/; max-age=${maxAge}`;
  };

  const logout = () => {
    setUser(null);
    setToken(null);

    // Limpiar todo
    localStorage.removeItem('access_token');
    localStorage.removeItem('vibetrip_user');
    sessionStorage.removeItem('vibetrip_user');

    // Borrar cookie
    document.cookie =
      'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoggedIn: !!user,
        loading,
        login,
        logout,
        register,
      }}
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
