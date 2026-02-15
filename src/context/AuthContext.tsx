import React, { createContext, useState, useContext, useEffect, useRef, ReactNode } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { authService, subscriptionService } from '../services/api';
import { registerForPushNotificationsAsync, savePushToken } from '../services/notifications';
import { User, LoginRequest, RegisterRequest } from '../types/auth.types';

interface AuthContextData {
  user: User | null;
  loading: boolean;
  needsProfileCompletion: boolean;
  showWelcome: boolean;
  isNewUser: boolean;
  isGoogleSignInAvailable: boolean;
  hasActiveSubscription: boolean;
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<{ needsCompletion: boolean }>;
  loginWithGoogle: (role?: string) => Promise<void>;
  logout: () => Promise<void>;
  clearData: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  setNeedsProfileCompletion: (value: boolean) => void;
  hideWelcome: () => void;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);
  const [isGoogleSignInAvailable, setIsGoogleSignInAvailable] = useState(false);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const notificationListener = useRef<Notifications.EventSubscription>();
  const responseListener = useRef<Notifications.EventSubscription>();

  useEffect(() => {
    initializeAuth();

    // Listener para notificaciones recibidas en foreground
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      // Notificacion recibida en foreground
    });

    // Listener para cuando el usuario toca una notificacion
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      // Notificacion tocada por el usuario
    });

    return () => {
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
    };
  }, []);

  const registerPushToken = async () => {
    try {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        await savePushToken(token);
        // Push token registrado
      }
    } catch {
      // No se pudo registrar push token
    }
  };

  const checkSubscription = async (currentUser: User | null) => {
    if (!currentUser) {
      setHasActiveSubscription(false);
      return;
    }
    // Si el backend ya envía subscriptionStatus en el user, usarlo directamente
    if (currentUser.subscriptionStatus) {
      setHasActiveSubscription(currentUser.subscriptionStatus === 'active');
      return;
    }
    // Fallback: para clientes usar hasSubscription, para comerciantes consultar API
    if (currentUser.role === 'client') {
      setHasActiveSubscription(!!currentUser.hasSubscription);
    } else {
      try {
        const sub = await subscriptionService.getMySubscription();
        setHasActiveSubscription(sub?.status === 'active');
      } catch {
        setHasActiveSubscription(false);
      }
    }
  };

  const refreshSubscription = async () => {
    await checkSubscription(user);
  };

  const initializeAuth = async () => {
    try {
      // NO configurar Google Sign-In en Expo Go (no tiene módulos nativos)
      const isExpoGo = Constants.appOwnership === 'expo';

      if (!isExpoGo && (Platform.OS === 'android' || Platform.OS === 'ios')) {
        try {
          // Importación dinámica para evitar errores en Expo Go
          const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
          const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '855339673822-5tagccghm8kplp5rc58njhhh432p1cl3.apps.googleusercontent.com';
          GoogleSignin.configure({
            webClientId,
            offlineAccess: true,
            scopes: ['profile', 'email'],
          });
          setIsGoogleSignInAvailable(true);
          // Google Sign-In configured
        } catch (googleError) {
          // Google Sign-In not available
          setIsGoogleSignInAvailable(false);
        }
      } else if (isExpoGo) {
        // Running in Expo Go - Google Sign-In not available
        setIsGoogleSignInAvailable(false);
      }

      // Cargar datos almacenados y validar con el backend
      const storedUser = await authService.getStoredUser();
      if (storedUser) {
        try {
          const validatedUser = await authService.getMe();
          setUser(validatedUser);
          await checkSubscription(validatedUser);
          registerPushToken();
        } catch {
          await authService.clearStorage();
          setUser(null);
        }
      }
    } catch (error) {
      // Error initializing auth
    } finally {
      setLoading(false);
    }
  };

  const login = async (data: LoginRequest) => {
    try {
      const response = await authService.login(data);
      setUser(response.user);
      await checkSubscription(response.user);
      setIsNewUser(false);
      setShowWelcome(true);
      registerPushToken();
    } catch (error) {
      throw error;
    }
  };

  const register = async (data: RegisterRequest): Promise<{ needsCompletion: boolean }> => {
    try {
      const response = await authService.register(data);
      const isClient = data.role === 'client';

      // Si es cliente, marcar que necesita completar perfil
      if (isClient) {
        setNeedsProfileCompletion(true);
      }

      setUser(response.user);
      setIsNewUser(true);
      setShowWelcome(true);
      registerPushToken();
      return { needsCompletion: isClient };
    } catch (error) {
      throw error;
    }
  };


  const loginWithGoogle = async (role?: string) => {
    // Verificar si Google Sign-In está disponible
    if (!isGoogleSignInAvailable) {
      throw new Error('Google Sign-In no está disponible en Expo Go.\n\nPara usar esta función, necesitas crear un build de desarrollo con:\n\nnpx expo run:android\no\nnpx expo run:ios');
    }

    try {
      // Importación dinámica para evitar errores en Expo Go
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');

      // Check if Play Services are available
      await GoogleSignin.hasPlayServices();

      // Sign in
      const userInfo = await GoogleSignin.signIn();

      // Get the ID token from the correct path
      const idToken = userInfo.data?.idToken;

      if (idToken) {
        const response = await authService.loginWithGoogle(idToken, role);
        setUser(response.user);
        await checkSubscription(response.user);

        if (response.isNewUser) {
          setIsNewUser(true);
          // Si es nuevo usuario client, marcar que necesita completar perfil
          const userRole = response.user.role;
          if (userRole === 'client') {
            setNeedsProfileCompletion(true);
          }
        } else {
          setIsNewUser(false);
        }

        setShowWelcome(true);
        registerPushToken();
      } else {
        throw new Error('No se pudo obtener el ID token de Google');
      }
    } catch (error: any) {
      throw error;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
      setUser(null);
      setHasActiveSubscription(false);
    } catch {
      // Error logging out
    }
  };

  const clearData = async () => {
    try {
      await authService.clearStorage();
      setUser(null);
    } catch {
      // Error clearing data
    }
  };

  const refreshUser = async () => {
    try {
      const updatedUser = await authService.getMe();
      setUser(updatedUser);
      await checkSubscription(updatedUser);
    } catch (error) {
      // Error refreshing user
    }
  };

  const hideWelcome = () => {
    setShowWelcome(false);
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      needsProfileCompletion,
      showWelcome,
      isNewUser,
      isGoogleSignInAvailable,
      hasActiveSubscription,
      login,
      register,
      loginWithGoogle,
      logout,
      clearData,
      refreshUser,
      refreshSubscription,
      setNeedsProfileCompletion,
      hideWelcome
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
