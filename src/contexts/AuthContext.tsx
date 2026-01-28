import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authAPI, User } from '@/services/api';

interface RegisterData {
  email: string;
  password: string;
  name: string;
  phone?: string;
  role: string;
  province?: string;
  city?: string;
  address?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const storedData = localStorage.getItem('crm_admin');
      if (storedData) {
        try {
          const data = JSON.parse(storedData);
          const userData = await authAPI.me();
          setUser(userData);
        } catch (e) {
          localStorage.removeItem('crm_admin');
        }
      }
      setIsLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await authAPI.login(email, password);
      const authData = {
        token: response.token,
        user: response.user,
      };
      localStorage.setItem('crm_admin', JSON.stringify(authData));
      setUser(response.user);
      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Error al iniciar sesión. Verifica tus credenciales.'
      };
    }
  };

  const register = async (data: RegisterData): Promise<{ success: boolean; error?: string }> => {
    try {
      if (!data.email || !data.password || !data.name) {
        return { success: false, error: 'Nombre, email y contraseña son obligatorios' };
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(data.email)) {
        return { success: false, error: 'Formato de email inválido' };
      }

      // Validar teléfono solo si se proporciona
      if (data.phone && data.phone.trim()) {
        const phoneRegex = /^(\+?\d{2,3})?\d{8,15}$/;
        if (!phoneRegex.test(data.phone.replace(/\s|-/g, ''))) {
          return { success: false, error: 'Formato de teléfono inválido. Ingresa al menos 8 dígitos' };
        }
      }

      await authAPI.register(data);
      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Error al registrarse. Intenta nuevamente.'
      };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('crm_admin');
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, register, logout }}>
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
