import React from 'react';
import { BottomTabParamList } from '../types/navigation.types';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import MapScreen from '../screens/MapScreen';
import ProfileScreen from '../screens/ProfileScreen';
import MyShopScreen from '../screens/MyShopScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import MyOrdersScreen from '../screens/MyOrdersScreen';
import SettingsScreen from '../screens/SettingsScreen';
import AboutScreen from '../screens/AboutScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import { COLORS } from '../constants/colors';
import { useAuth } from '../context/AuthContext';

const Tab = createBottomTabNavigator<BottomTabParamList>();
const HomeStack = createNativeStackNavigator();
const MapStack = createNativeStackNavigator();
const MyShopStack = createNativeStackNavigator();
const ProfileStack = createNativeStackNavigator();

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const TabIcon = ({ focused, iconName, label }: { focused: boolean; iconName: IoniconsName; label: string }) => {
  return (
    <View style={[styles.tabItem, focused && styles.tabItemActive]}>
      <Ionicons
        name={iconName}
        size={24}
        color={focused ? COLORS.primary : '#666'}
      />
      <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>{label}</Text>
    </View>
  );
};

// Stack Navigator para el Tab de Inicio
const HomeStackScreen = () => {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeMain" component={HomeScreen} />
    </HomeStack.Navigator>
  );
};

// Stack Navigator para el Tab de Mapa
const MapStackScreen = () => {
  return (
    <MapStack.Navigator screenOptions={{ headerShown: false }}>
      <MapStack.Screen name="MapMain" component={MapScreen} />
    </MapStack.Navigator>
  );
};

// Stack Navigator para el Tab de Mi Tienda (solo vendedores)
const MyShopStackScreen = () => {
  return (
    <MyShopStack.Navigator screenOptions={{ headerShown: false }}>
      <MyShopStack.Screen name="MyShopMain" component={MyShopScreen} />
    </MyShopStack.Navigator>
  );
};

// Stack Navigator para el Tab de Perfil (pantallas con tabs visibles)
const ProfileStackScreen = () => {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileMain" component={ProfileScreen} />
      <ProfileStack.Screen name="EditProfile" component={EditProfileScreen} />
      <ProfileStack.Screen name="MyShop" component={MyShopScreen} />
      <ProfileStack.Screen name="MyOrders" component={MyOrdersScreen} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} />
      <ProfileStack.Screen name="About" component={AboutScreen} />
      <ProfileStack.Screen name="HelpSupport" component={HelpSupportScreen} />
    </ProfileStack.Navigator>
  );
};

const BottomTabNavigator = () => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Determinar si el usuario es vendedor (retailer o wholesaler)
  const isVendor = user?.role === 'retailer' || user?.role === 'wholesaler';
  const isWholesaler = user?.role === 'wholesaler';

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          ...styles.tabBar,
          height: 70 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="Inicio"
        component={HomeStackScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} iconName="home-outline" label="Inicio" />
          ),
        }}
      />
      <Tab.Screen
        name="Mapa"
        component={MapStackScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} iconName="map-outline" label="Mapa" />
          ),
        }}
      />
      {isVendor && (
        <Tab.Screen
          name="MiTienda"
          component={MyShopStackScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon focused={focused} iconName={isWholesaler ? 'truck-outline' : 'storefront-outline'} label={isWholesaler ? 'Distribuidora' : 'Mi Tienda'} />
            ),
          }}
        />
      )}
      <Tab.Screen
        name="Perfil"
        component={ProfileStackScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} iconName="person-outline" label="Perfil" />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#fff',
    borderTopWidth: 0,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    paddingTop: 10,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    minWidth: 75,
    gap: 4,
    height: 52,
  },
  tabItemActive: {
    backgroundColor: '#D4F1E8',
  },
  label: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
    textAlign: 'center',
  },
  labelActive: {
    fontSize: 10,
    color: COLORS.primary,
    fontWeight: '600',
  },
});

export default BottomTabNavigator;
