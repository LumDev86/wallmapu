import React, { createContext, useState, useContext, useEffect, useRef, ReactNode } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { authService } from '../services/api';
import { registerForPushNotificationsAsync, savePushToken } from '../services/notifications';
import { User, LoginRequest, RegisterRequest } from '../types/auth.types';

interface AuthContextData {
  user: User | null;
  loading: boolean;
  needsProfileCompletion: boolean;
  showWelcome: boolean;
  isNewUser: boolean;
  isGoogleSignInAvailable: boolean;
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<{ needsCompletion: boolean }>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearData: () => Promise<void>;
  refreshUser: () => Promise<void>;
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
  const notificationListener = useRef<Notifications.EventSubscription>();
  const responseListener = useRef<Notifications.EventSubscription>();

  useEffect(() => {
    initializeAuth();

    // Listener para notificaciones recibidas en foreground
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notificacion recibida:', notification.request.content.title);
    });

    // Listener para cuando el usuario toca una notificacion
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notificacion tocada:', response.notification.request.content.data);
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
        console.log('Push token registrado:', token.substring(0, 30) + '...');
      }
    } catch (error) {
      console.warn('No se pudo registrar push token:', error);
    }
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
          console.log('✅ Google Sign-In configured successfully');
        } catch (googleError) {
          console.warn('⚠️ Error configuring Google Sign-In:', googleError);
          setIsGoogleSignInAvailable(false);
        }
      } else if (isExpoGo) {
        console.log('ℹ️ Running in Expo Go - Google Sign-In not available');
        setIsGoogleSignInAvailable(false);
      }

      // Cargar datos almacenados
      const storedUser = await authService.getStoredUser();
      if (storedUser) {
        setUser(JSON.parse(storedUser));
        // Registrar push token al restaurar sesion
        registerPushToken();
      }
    } catch (error) {
      console.error('❌ Error initializing auth:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (data: LoginRequest) => {
    try {
      const response = await authService.login(data);
      setUser(response.user);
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


  const loginWithGoogle = async () => {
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

      console.log('Google Sign-In Response:', {
        hasData: !!userInfo.data,
        userEmail: userInfo.data?.user?.email,
        allKeys: Object.keys(userInfo),
      });

      // Get the ID token from the correct path
      const idToken = userInfo.data?.idToken;

      if (idToken) {
        console.log('Sending idToken to backend...');
        // Send to backend
        const response = await authService.loginWithGoogle(idToken);
        setUser(response.user);
        // Asumimos que es usuario existente con Google (login)
        setIsNewUser(false);
        setShowWelcome(true);
        registerPushToken();
      } else {
        console.error('No idToken found. UserInfo:', JSON.stringify(userInfo, null, 2));
        throw new Error('No se pudo obtener el ID token de Google');
      }
    } catch (error: any) {
      console.error('Error en Google login:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
      setUser(null);
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  const clearData = async () => {
    try {
      await authService.clearStorage();
      setUser(null);
    } catch (error) {
      console.error('Error clearing data:', error);
    }
  };

  const refreshUser = async () => {
    try {
      console.log('🔄 Refreshing user data...');
      const updatedUser = await authService.getMe();
      console.log('✅ User refreshed successfully:', {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
      });
      setUser(updatedUser);
    } catch (error) {
      console.error('❌ Error refreshing user:', error);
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
      login,
      register,
      loginWithGoogle,
      logout,
      clearData,
      refreshUser,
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
