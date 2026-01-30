import React, { useState, useCallback } from 'react';
import { BottomTabScreenNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { shopService, subscriptionService, bannerService } from '../services/api';
import { Shop } from '../types/product.types';
import { Subscription } from '../types/subscription.types';
import { Banner, BannerStatus } from '../types/banner.types';
import { COLORS } from '../constants/colors';

interface ProfileScreenProps {
  navigation: BottomTabScreenNavigationProp<'Perfil'>;
}

const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const { user, logout } = useAuth();

  // Estados para datos de vendedor
  const [shop, setShop] = useState<Shop | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [loadingShop, setLoadingShop] = useState(false);
  const [loadingSubscription, setLoadingSubscription] = useState(false);
  const [loadingBanner, setLoadingBanner] = useState(false);

  const isVendor = user?.role === 'retailer' || user?.role === 'wholesaler';

  // Planes que permiten solicitar banners
  const plansWithBannerAccess = ['advanced', 'premium', 'wholesaler'];
  const canRequestBanner = subscription?.plan && plansWithBannerAccess.includes(subscription.plan);

  // Cargar datos de tienda, suscripción y banner cada vez que la pantalla gana foco
  useFocusEffect(
    useCallback(() => {
      if (isVendor) {
        fetchShopData();
        fetchSubscriptionData();
        fetchBannerData();
      }
    }, [isVendor])
  );

  const fetchShopData = async () => {
    try {
      setLoadingShop(true);
      const shopData = await shopService.getMyShop();
      setShop(shopData);
    } catch (error: any) {
      if (error.response?.status !== 404) {
        console.error('Error fetching shop:', error);
      }
      // Si no tiene tienda, shop quedará null
      setShop(null);
    } finally {
      setLoadingShop(false);
    }
  };

  const fetchSubscriptionData = async () => {
    try {
      setLoadingSubscription(true);
      console.log('📋 ProfileScreen - Fetching subscription...');
      const subData = await subscriptionService.getMySubscription();
      console.log('📋 ProfileScreen - Subscription data:', JSON.stringify(subData, null, 2));
      setSubscription(subData);
    } catch (error: any) {
      const status = error.response?.status;
      console.log('📋 ProfileScreen - Subscription error:', status, error.message);
      // 404 = no tiene suscripción (esperado)
      // 500 = error del servidor (no bloquear la UI)
      if (status !== 404 && status !== 500) {
        console.error('Error fetching subscription:', error);
      }
      // Si no tiene suscripción o hay error del servidor, quedará null
      setSubscription(null);
    } finally {
      setLoadingSubscription(false);
    }
  };

  const fetchBannerData = async () => {
    try {
      setLoadingBanner(true);
      const bannerData = await bannerService.getMyRequest();
      setBanner(bannerData);
    } catch (error: any) {
      if (error.response?.status !== 404) {
        console.error('Error fetching banner:', error);
      }
      setBanner(null);
    } finally {
      setLoadingBanner(false);
    }
  };

  const handleNavigateToMyProducts = () => {
    if (!shop) {
      Alert.alert(
        'Sin tienda',
        'Aún no has creado tu tienda. ¿Deseas crearla ahora?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Crear tienda', onPress: () => navigation.navigate('CreateShop') },
        ]
      );
      return;
    }

    navigation.navigate('ProductList', {
      shopId: shop.id,
      title: 'Mis Productos',
      shopName: shop.name,
    });
  };

  const handleLogout = () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro de que deseas cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar Sesión',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  };

  const getRoleLabel = (role: string) => {
    const roles: Record<string, string> = {
      client: 'Cliente',
      retailer: 'Minorista',
      wholesaler: 'Mayorista',
      admin: 'Administrador',
    };
    return roles[role] || role;
  };

  const getInitials = (name: string) => {
    const names = name.split(' ');
    if (names.length >= 2) {
      return `${names[0][0]}${names[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {/* Header con avatar */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            {user?.photo ? (
              <Image source={{ uri: user.photo }} style={styles.avatar} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{getInitials(user?.name || 'U')}</Text>
              </View>
            )}
            <TouchableOpacity style={styles.editAvatarButton}>
              <Ionicons name="camera" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{getRoleLabel(user?.role || '')}</Text>
          </View>
        </View>

        {/* Información Personal */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información Personal</Text>
          <View style={styles.card}>
            <InfoRow icon="person-outline" label="Nombre completo" value={user?.name || ''} />
            <InfoRow icon="mail-outline" label="Email" value={user?.email || ''} />
            <InfoRow icon="call-outline" label="Teléfono" value={user?.phone || 'No agregado'} />
            {/* Mostrar ubicación solo para clientes */}
            {!isVendor && (
              <>
                <InfoRow
                  icon="map-outline"
                  label="Provincia"
                  value={user?.province || 'No agregado'}
                />
                <InfoRow
                  icon="location-outline"
                  label="Ciudad"
                  value={user?.city || 'No agregado'}
                />
                <InfoRow
                  icon="home-outline"
                  label="Dirección"
                  value={user?.address || 'No agregado'}
                />
              </>
            )}
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <Ionicons name="create-outline" size={20} color={COLORS.primary} />
              <Text style={styles.editButtonText}>Editar información</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Información de la tienda (solo para minoristas y mayoristas) */}
        {isVendor && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mi Tienda</Text>
            {loadingShop ? (
              <View style={[styles.card, styles.loadingCard]}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.loadingText}>Cargando información de la tienda...</Text>
              </View>
            ) : shop ? (
              <View style={styles.card}>
                <InfoRow
                  icon="storefront-outline"
                  label="Nombre de la tienda"
                  value={shop.name}
                />
                <InfoRow
                  icon="location-outline"
                  label="Dirección"
                  value={shop.address || 'No configurado'}
                />
                <InfoRow
                  icon="time-outline"
                  label="Horario"
                  value={shop.schedule ? 'Configurado' : 'No configurado'}
                />
                <InfoRow
                  icon="cube-outline"
                  label="Productos"
                  value={`${shop.products?.length || 0} productos`}
                />
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={handleNavigateToMyProducts}
                >
                  <Ionicons name="cube-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.editButtonText}>Ver mis productos</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.editButton, { marginTop: 8 }]}
                  onPress={() => navigation.navigate('EditShop', { shopId: shop.id })}
                >
                  <Ionicons name="create-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.editButtonText}>Editar tienda</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.card}>
                <View style={styles.noShopContainer}>
                  <Ionicons name="storefront-outline" size={48} color="#ccc" />
                  <Text style={styles.noShopText}>Aún no has creado tu tienda</Text>
                  <Text style={styles.noShopSubtext}>
                    Crea tu tienda para empezar a vender tus productos
                  </Text>
                  <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={() => navigation.navigate('CreateShop')}
                  >
                    <Ionicons name="add-circle-outline" size={20} color="#fff" />
                    <Text style={styles.primaryButtonText}>Crear mi tienda</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Banner Publicitario (solo para minoristas y mayoristas) */}
        {isVendor && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Publicidad</Text>
            {loadingSubscription || loadingBanner ? (
              <View style={[styles.card, styles.loadingCard]}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.loadingText}>Cargando...</Text>
              </View>
            ) : subscription && subscription.status === 'active' ? (
              <View style={styles.card}>
                <View style={styles.subscriptionActive}>
                  <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                  <Text style={styles.subscriptionActiveText}>
                    Suscripción Activa - Plan {subscription.plan === 'basic' || subscription.plan === 'retailer' ? 'Básico' : subscription.plan === 'advanced' ? 'Avanzado' : 'Premium'}
                  </Text>
                </View>

                {!canRequestBanner ? (
                  // Plan básico - no puede solicitar banner
                  <View style={styles.noBanner}>
                    <Ionicons name="lock-closed-outline" size={48} color="#ccc" />
                    <Text style={styles.noBannerText}>Banners no disponibles</Text>
                    <Text style={styles.noBannerSubtext}>
                      Tu plan actual no incluye banners publicitarios. Actualiza a un plan Avanzado o Premium para promocionar tu tienda.
                    </Text>
                    <TouchableOpacity
                      style={styles.primaryButton}
                      onPress={() => navigation.navigate('Subscription')}
                    >
                      <Ionicons name="arrow-up-circle-outline" size={20} color="#fff" />
                      <Text style={styles.primaryButtonText}>Actualizar plan</Text>
                    </TouchableOpacity>
                  </View>
                ) : banner ? (
                  <View style={styles.bannerPreview}>
                    {banner.status === BannerStatus.ACTIVE ? (
                      <>
                        <View style={styles.bannerStatusBadge}>
                          <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
                          <Text style={[styles.bannerStatusText, { color: '#4CAF50' }]}>Banner Activo</Text>
                        </View>
                        {banner.imageUrl && (
                          <Image source={{ uri: banner.imageUrl }} style={styles.bannerImage} />
                        )}
                        <Text style={styles.bannerPreviewTitle}>{banner.title}</Text>
                        {banner.description && (
                          <Text style={styles.bannerPreviewSubtitle}>{banner.description}</Text>
                        )}
                      </>
                    ) : banner.status === BannerStatus.PENDING_REVIEW ? (
                      <>
                        <View style={styles.bannerStatusBadge}>
                          <Ionicons name="time" size={16} color="#F59E0B" />
                          <Text style={[styles.bannerStatusText, { color: '#F59E0B' }]}>Pendiente de revisión</Text>
                        </View>
                        <Text style={styles.bannerPreviewTitle}>{banner.title}</Text>
                        <Text style={styles.noBannerSubtext}>
                          Tu solicitud está siendo revisada por un administrador
                        </Text>
                      </>
                    ) : banner.status === BannerStatus.REJECTED ? (
                      <>
                        <View style={styles.bannerStatusBadge}>
                          <Ionicons name="close-circle" size={16} color="#EF4444" />
                          <Text style={[styles.bannerStatusText, { color: '#EF4444' }]}>Rechazado</Text>
                        </View>
                        <Text style={styles.bannerPreviewTitle}>{banner.title}</Text>
                        {banner.rejectedReason && (
                          <Text style={[styles.noBannerSubtext, { color: '#EF4444' }]}>
                            Motivo: {banner.rejectedReason}
                          </Text>
                        )}
                        <TouchableOpacity
                          style={styles.primaryButton}
                          onPress={() => navigation.navigate('RequestBanner')}
                        >
                          <Ionicons name="refresh" size={20} color="#fff" />
                          <Text style={styles.primaryButtonText}>Solicitar de nuevo</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <>
                        <View style={styles.bannerStatusBadge}>
                          <Ionicons name="pause-circle" size={16} color="#6B7280" />
                          <Text style={[styles.bannerStatusText, { color: '#6B7280' }]}>Inactivo</Text>
                        </View>
                        <Text style={styles.bannerPreviewTitle}>{banner.title}</Text>
                      </>
                    )}
                  </View>
                ) : (
                  <View style={styles.noBanner}>
                    <Ionicons name="images-outline" size={48} color="#ccc" />
                    <Text style={styles.noBannerText}>Aún no has solicitado un banner</Text>
                    <Text style={styles.noBannerSubtext}>
                      Solicita un banner para promocionar tu tienda en el Home de la app
                    </Text>
                    <TouchableOpacity
                      style={styles.primaryButton}
                      onPress={() => navigation.navigate('RequestBanner')}
                    >
                      <Ionicons name="add-circle-outline" size={20} color="#fff" />
                      <Text style={styles.primaryButtonText}>Solicitar banner</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.subscriptionPromo}>
                <View style={styles.promoIcon}>
                  <Ionicons name="megaphone" size={32} color={COLORS.primary} />
                </View>
                <Text style={styles.promoTitle}>Promociona tu tienda</Text>
                <Text style={styles.promoText}>
                  Suscríbete al plan Premium y destaca tu tienda con banners publicitarios
                  en la aplicación
                </Text>
                <View style={styles.promoBenefits}>
                  <View style={styles.benefitRow}>
                    <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                    <Text style={styles.benefitText}>Banner en pantalla principal</Text>
                  </View>
                  <View style={styles.benefitRow}>
                    <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                    <Text style={styles.benefitText}>Mayor visibilidad</Text>
                  </View>
                  <View style={styles.benefitRow}>
                    <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                    <Text style={styles.benefitText}>Estadísticas detalladas</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.subscribeButton}
                  onPress={() => navigation.navigate('Subscription')}
                >
                  <Ionicons name="star" size={20} color="#fff" />
                  <Text style={styles.subscribeButtonText}>Suscribirse ahora</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Opciones del menú */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Opciones</Text>
          <View style={styles.card}>
            {user?.role === 'client' && (
              <MenuOption
                icon="receipt-outline"
                label="Mis Pedidos"
                onPress={() => navigation.navigate('MyOrders')}
              />
            )}
            {(user?.role === 'retailer' || user?.role === 'wholesaler') && (
              <>
                <MenuOption
                  icon="cube-outline"
                  label="Mis Productos"
                  onPress={handleNavigateToMyProducts}
                />
                <MenuOption
                  icon="card-outline"
                  label="Suscripción"
                  onPress={() => navigation.navigate('Subscription')}
                />
              </>
            )}
            <MenuOption
              icon="settings-outline"
              label="Configuración"
              onPress={() => navigation.navigate('Settings')}
            />
          </View>
        </View>

        {/* Legal e Información */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal e Información</Text>
          <View style={styles.card}>
            <MenuOption
              icon="help-circle-outline"
              label="Preguntas Frecuentes"
              onPress={() => navigation.navigate('HelpSupport')}
            />
            <MenuOption
              icon="document-text-outline"
              label="Términos y Condiciones"
              onPress={() => navigation.navigate('Terms')}
            />
            <MenuOption
              icon="shield-checkmark-outline"
              label="Política de Privacidad"
              onPress={() => navigation.navigate('PrivacyPolicy')}
            />
            <MenuOption
              icon="information-circle-outline"
              label="Acerca de"
              onPress={() => navigation.navigate('About')}
            />
          </View>
        </View>

        {/* Botón de cerrar sesión */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
            <Text style={styles.logoutText}>Cerrar Sesión</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
};

interface InfoRowProps {
  icon: string;
  label: string;
  value: string;
}

const InfoRow: React.FC<InfoRowProps> = ({ icon, label, value }) => {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoRowLeft}>
        <Ionicons name={icon as any} size={20} color="#666" />
        <View style={styles.infoRowContent}>
          <Text style={styles.infoLabel}>{label}</Text>
          <Text style={styles.infoValue}>{value}</Text>
        </View>
      </View>
    </View>
  );
};

interface MenuOptionProps {
  icon: string;
  label: string;
  onPress: () => void;
}

const MenuOption: React.FC<MenuOptionProps> = ({ icon, label, onPress }) => {
  return (
    <TouchableOpacity style={styles.menuOption} onPress={onPress}>
      <View style={styles.menuOptionLeft}>
        <Ionicons name={icon as any} size={22} color={COLORS.text} />
        <Text style={styles.menuOptionText}>{label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#999" />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 60,
    paddingBottom: 30,
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    overflow: 'hidden',
  },
  avatarText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
  },
  editAvatarButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 12,
  },
  roleBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  roleText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  infoRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  infoRowContent: {
    marginLeft: 12,
    flex: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '600',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 12,
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    gap: 8,
  },
  editButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  menuOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  menuOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuOptionText: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#FFE5E5',
  },
  logoutText: {
    color: '#FF3B30',
    fontSize: 16,
    fontWeight: '600',
  },
  subscriptionActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    marginBottom: 16,
  },
  subscriptionActiveText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4CAF50',
  },
  bannerPreview: {
    marginTop: 8,
  },
  bannerStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  bannerStatusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bannerImage: {
    width: '100%',
    height: 120,
    borderRadius: 12,
    marginBottom: 12,
  },
  bannerPreviewLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  bannerImageContainer: {
    width: '100%',
    height: 120,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  bannerImagePlaceholder: {
    fontSize: 32,
  },
  noBanner: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  noBannerText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
    marginBottom: 8,
  },
  noBannerSubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  subscriptionPromo: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  promoIcon: {
    width: 70,
    height: 70,
    backgroundColor: '#F0F9F6',
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  promoTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  promoText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  promoBenefits: {
    width: '100%',
    marginBottom: 24,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  benefitText: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  subscribeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  noShopContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  noShopText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
    marginBottom: 8,
  },
  noShopSubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  bannerPreviewTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  bannerPreviewSubtitle: {
    fontSize: 14,
    color: '#666',
  },
});

export default ProfileScreen;
