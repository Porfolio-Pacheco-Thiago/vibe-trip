'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react';
import { authService } from '@/services/authService';

export type UserRole = 'tourist' | 'company';

interface User {
  phone: string;
  last_name: string;
  first_name: string;
  email: string;
  name?: string;
  surname?: string;
  role: UserRole;
  gamification_points?: number;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  loading: boolean;
  login: (user: User, token: string, remember?: boolean) => void;
  logout: () => void;
  refreshUserProfile: () => Promise<void>;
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

    const newUser: User = {
      email, name, surname, role: 'tourist',
      phone: '',
      last_name: '',
      first_name: ''
    }; // Por defecto, registrar como turista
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
      localStorage.setItem('access_token', newToken);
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

  const refreshUserProfile = async () => {
    // Obtener token de diferentes fuentes
    const currentToken = token || 
      localStorage.getItem('access_token') || 
      (document.cookie.match(/(?:^|; )vibetrip_token=([^;]*)/)?.[1] || null);
    
    if (!currentToken) {
      console.warn('⚠️ No token available to refresh profile');
      return;
    }

    try {
      const profile = await authService.getCurrentProfile(currentToken);
      
      if (profile && typeof profile === 'object') {
        const profileData = profile as Record<string, unknown>;
        const apiRole = profileData.role as string;
        const userRole = apiRole === 'owner' ? 'company' : 'tourist';
        
        const updatedUser: User = {
          email: (profileData.email as string) || user?.email || '',
          name: (profileData.name as string) || undefined,
          surname: (profileData.surname as string) || undefined,
          first_name: (profileData.first_name as string) || user?.first_name || '',
          last_name: (profileData.last_name as string) || user?.last_name || '',
          phone: (profileData.phone as string) || user?.phone || '',
          role: userRole,
          gamification_points: (profileData.gamification_points as number) ?? user?.gamification_points ?? 0,
        };

        setUser(updatedUser);

        // Actualizar en localStorage si existe
        const savedUser = localStorage.getItem('vibetrip_user');
        if (savedUser) {
          localStorage.setItem('vibetrip_user', JSON.stringify(updatedUser));
        }

        // Actualizar en sessionStorage si existe
        const sessionUser = sessionStorage.getItem('vibetrip_user');
        if (sessionUser) {
          sessionStorage.setItem('vibetrip_user', JSON.stringify(updatedUser));
        }

        console.log('✅ User profile refreshed:', updatedUser);
      }
    } catch (err) {
      console.error('❌ Error refreshing user profile:', err);
    }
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
        refreshUserProfile,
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
