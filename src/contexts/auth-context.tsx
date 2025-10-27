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
    const loadAuth = () => {
      // Primero intentar cargar desde localStorage (si marcó "Recordarme")
      const savedToken = localStorage.getItem('vibetrip_token');
      const savedUser = localStorage.getItem('vibetrip_user');

      console.log('AuthContext - loadAuth from localStorage:', {
        savedToken: !!savedToken,
        savedUser,
      });

      if (savedToken && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser);
          console.log(
            '✅ Loaded from localStorage:',
            parsedUser,
            'role:',
            parsedUser.role
          );
          setToken(savedToken);
          setUser(parsedUser);
        } catch (e) {
          console.error('❌ Error parsing saved user data:', e);
          localStorage.removeItem('vibetrip_token');
          localStorage.removeItem('vibetrip_user');
        }
      } else {
        // Si no está en localStorage, verificar cookie de sesión + sessionStorage
        const match = document.cookie.match(/(?:^|; )vibetrip_token=([^;]*)/);
        console.log(
          'AuthContext - Checking sessionStorage, cookie found:',
          !!match
        );

        if (match) {
          const cookieToken = match[1];
          setToken(cookieToken);

          // Intentar cargar usuario desde sessionStorage
          const sessionUser = sessionStorage.getItem('vibetrip_user');
          console.log(
            'AuthContext - sessionStorage user found:',
            !!sessionUser
          );

          if (sessionUser) {
            try {
              const parsedUser = JSON.parse(sessionUser);
              console.log(
                '✅ Loaded from sessionStorage:',
                parsedUser,
                'role:',
                parsedUser.role
              );
              setUser(parsedUser);
            } catch (e) {
              console.error('❌ Error parsing session user data:', e);
            }
          } else {
            console.warn('⚠️ Cookie exists but no user in sessionStorage');
          }
        } else {
          console.log('⚠️ No authentication data found in storage');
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
    console.log('🔐 Auth context login called');
    console.log('  userData:', userData);
    console.log('  userData.role:', userData.role);
    console.log('  remember:', remember);

    setUser(userData);
    setToken(newToken);

    if (remember) {
      // Guardar en localStorage (persistente)
      localStorage.setItem('vibetrip_token', newToken);
      localStorage.setItem('vibetrip_user', JSON.stringify(userData));
      console.log('✅ Saved to localStorage:');
      console.log('   - vibetrip_user:', JSON.stringify(userData));
      console.log(
        '   - role in storage:',
        JSON.parse(localStorage.getItem('vibetrip_user') || '{}').role
      );
    } else {
      // Guardar solo en sessionStorage (se borra al cerrar navegador)
      sessionStorage.setItem('vibetrip_user', JSON.stringify(userData));
      console.log('✅ Saved to sessionStorage:');
      console.log('   - vibetrip_user:', JSON.stringify(userData));
      console.log(
        '   - role in storage:',
        JSON.parse(sessionStorage.getItem('vibetrip_user') || '{}').role
      );
    }

    // Siempre guardar cookie de sesión
    const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24; // 30 días o 1 día
    document.cookie = `vibetrip_token=${newToken}; path=/; max-age=${maxAge}`;
    console.log('✅ Cookie set with max-age:', maxAge);
  };

  const logout = () => {
    setUser(null);
    setToken(null);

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
