import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type AdminRole = 'admin' | 'super_admin';

export interface Admin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

interface AuthContextType {
  admin: Admin | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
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

  const logout = () => {
    setAdmin(null);
    localStorage.removeItem('crm_admin');
  };

  return (
    <AuthContext.Provider value={{ admin, isAuthenticated: !!admin, isLoading, login, logout }}>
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
