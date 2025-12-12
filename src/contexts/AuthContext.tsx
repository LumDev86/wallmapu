import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type AdminRole = 'admin' | 'super_admin';

export interface Admin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

interface RegisterData {
  email: string;
  password: string;
  name: string;
  phone: string;
  role: string;
}

interface AuthContextType {
  admin: Admin | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Demo admins
const demoAdmins: (Admin & { password: string })[] = [
  { id: '1', email: 'admin@crm.com', password: 'admin123', name: 'Admin Usuario', role: 'admin' },
  { id: '2', email: 'superadmin@crm.com', password: 'super123', name: 'Super Admin', role: 'super_admin' }
];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for stored session
    const storedAdmin = localStorage.getItem('crm_admin');
    if (storedAdmin) {
      try {
        setAdmin(JSON.parse(storedAdmin));
      } catch (e) {
        localStorage.removeItem('crm_admin');
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));

    const found = demoAdmins.find(a => a.email === email && a.password === password);
    
    if (found) {
      const { password: _, ...adminData } = found;
      setAdmin(adminData);
      localStorage.setItem('crm_admin', JSON.stringify(adminData));
      return { success: true };
    }

    return { success: false, error: 'Credenciales inválidas' };
  };

  const register = async (data: RegisterData): Promise<{ success: boolean; error?: string }> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 800));

    // Validate required fields
    if (!data.email || !data.password || !data.name || !data.phone) {
      return { success: false, error: 'Todos los campos son obligatorios' };
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.email)) {
      return { success: false, error: 'Formato de email inválido' };
    }

    // Validate phone format (flexible validation)
    // Accepts: +54..., 54..., or just numbers with at least 8 digits
    const phoneRegex = /^(\+?\d{2,3})?\d{8,15}$/;
    if (!phoneRegex.test(data.phone.replace(/\s|-/g, ''))) {
      return { success: false, error: 'Formato de teléfono inválido. Ingresa al menos 8 dígitos' };
    }

    // Check if email already exists
    const existingUser = demoAdmins.find(a => a.email === data.email);
    if (existingUser) {
      return { success: false, error: 'Este correo electrónico ya está registrado' };
    }

    // In a real app, this would create a new user in the database
    // For demo purposes, we'll just return success
    // The data structure would be:
    // {
    //   email: data.email,
    //   password: data.password,
    //   name: data.name,
    //   phone: data.phone,
    //   role: data.role (always "admin")
    // }

    return { success: true };
  };

  const logout = () => {
    setAdmin(null);
    localStorage.removeItem('crm_admin');
  };

  return (
    <AuthContext.Provider value={{ admin, isAuthenticated: !!admin, isLoading, login, register, logout }}>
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
