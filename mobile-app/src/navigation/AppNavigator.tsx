import React from 'react';
import { AuthStackParamList, MainStackParamList } from '../types/navigation.types';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/Auth/LoginScreen';
import RegisterScreen from '../screens/Auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/Auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/Auth/ResetPasswordScreen';
import CompleteProfileScreen from '../screens/Auth/CompleteProfileScreen';
import BottomTabNavigator from './BottomTabNavigator';
import ProductListScreen from '../screens/ProductListScreen';
import ProductDetailScreen from '../screens/ProductDetailScreen';
import ShopDetailScreen from '../screens/ShopDetailScreen';
import ShopCatalogScreen from '../screens/ShopCatalogScreen';
import SearchScreen from '../screens/SearchScreen';
import CartScreen from '../screens/CartScreen';
import ShopFormScreen from '../screens/ShopFormScreen';
import CreateProductScreen from '../screens/CreateProductScreen';
import EditProductScreen from '../screens/EditProductScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ManagePromotionalBannerScreen from '../screens/ManagePromotionalBannerScreen';
import SubscriptionScreen from '../screens/SubscriptionScreen';
import RequestBannerScreen from '../screens/RequestBannerScreen';
import TermsScreen from '../screens/TermsScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { COLORS } from '../constants/colors';
import WelcomeAnimation from '../components/WelcomeAnimation';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

const AuthNavigator = () => {
  return (
    <AuthStack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <AuthStack.Screen name="Terms" component={TermsScreen} />
      <AuthStack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
    </AuthStack.Navigator>
  );
};

const RootNavigator = ({ initialRoute }: { initialRoute: keyof MainStackParamList }) => {
  return (
    <MainStack.Navigator
      initialRouteName={initialRoute}
      screenOptions={{
        headerShown: false,
      }}
    >
      <MainStack.Screen name="HomeTabs" component={BottomTabNavigator} />
      <MainStack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
      <MainStack.Screen
        name="ProductList"
        component={ProductListScreen}
        options={{ presentation: 'modal' }}
      />
      <MainStack.Screen
        name="ProductDetail"
        component={ProductDetailScreen}
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom'
        }}
      />
      <MainStack.Screen
        name="ShopDetail"
        component={ShopDetailScreen}
        options={{ presentation: 'modal' }}
      />
      <MainStack.Screen
        name="ShopCatalog"
        component={ShopCatalogScreen}
        options={{ presentation: 'modal' }}
      />
      <MainStack.Screen
        name="Search"
        component={SearchScreen}
        options={{ presentation: 'modal' }}
      />
      <MainStack.Screen
        name="Cart"
        component={CartScreen}
        options={{ presentation: 'modal' }}
      />
      <MainStack.Screen name="EditProfile" component={EditProfileScreen} />
      <MainStack.Screen name="CreateShop" component={ShopFormScreen} />
      <MainStack.Screen name="EditShop" component={ShopFormScreen} />
      <MainStack.Screen name="CreateProduct" component={CreateProductScreen} />
      <MainStack.Screen name="EditProduct" component={EditProductScreen} />
      <MainStack.Screen name="ManagePromotionalBanner" component={ManagePromotionalBannerScreen} />
      <MainStack.Screen name="Subscription" component={SubscriptionScreen} />
      <MainStack.Screen name="RequestBanner" component={RequestBannerScreen} />
      <MainStack.Screen name="Terms" component={TermsScreen} />
      <MainStack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      {/* <MainStack.Screen name="TicketsList" component={TicketsListScreen} />
      <MainStack.Screen name="CreateTicket" component={CreateTicketScreen} />
      <MainStack.Screen name="TicketDetail" component={TicketDetailScreen} /> */}
    </MainStack.Navigator>
  );
};

const AppNavigator = () => {
  const { user, loading, needsProfileCompletion, showWelcome, isNewUser, hideWelcome } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Determinar la ruta inicial basado en si necesita completar perfil
  const initialRoute: keyof MainStackParamList = needsProfileCompletion ? 'CompleteProfile' : 'HomeTabs';

  return (
    <NavigationContainer>
      {user ? <RootNavigator initialRoute={initialRoute} /> : <AuthNavigator />}
      {showWelcome && user && (
        <WelcomeAnimation
          userName={user.name}
          isNewUser={isNewUser}
          onAnimationComplete={hideWelcome}
        />
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
});

export default AppNavigator;
