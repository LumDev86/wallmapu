import React, { useEffect, useState, useCallback } from 'react';
import { MainStackNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { subscriptionService, shopService } from '../services/api';
import { Subscription, SubscriptionPlan, BillingCycle, SubscriptionPlanConfig } from '../types/subscription.types';
import { Shop } from '../types/product.types';
import { COLORS } from '../constants/colors';
import { useAuth } from '../context/AuthContext';

interface SubscriptionScreenProps {
  navigation: MainStackNavigationProp<any>;
}

type PlanViewMode = 'monthly' | 'launch';

const SubscriptionScreen: React.FC<SubscriptionScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [availablePlans, setAvailablePlans] = useState<SubscriptionPlanConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [planView, setPlanView] = useState<PlanViewMode>('monthly');

  // Helper to find a plan by its id (slug)
  const getPlanById = (planId: string): SubscriptionPlanConfig | undefined => {
    return availablePlans.find(p => p.id === planId);
  };

  // Compute monthly installment from semestral installment price
  const getMonthlyInstallment = (plan: SubscriptionPlanConfig): number => {
    if (plan.semestralInstallmentPrice) {
      return Math.round(plan.semestralInstallmentPrice / 6);
    }
    return plan.price;
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      // Obtener información del shop
      const shopData = await shopService.getMyShop();
      setShop(shopData);

      // Obtener planes dinámicos desde el backend
      try {
        const targetRole = user?.role === 'wholesaler' ? 'wholesaler' : 'retailer';
        const plans = await subscriptionService.getPlans(targetRole);
        if (plans.length > 0) {
          setAvailablePlans(plans);
        }
      } catch (planError) {
        console.warn('Could not fetch plans from API, plans may not display');
      }

      // Obtener suscripción actual si existe (usa /subscriptions/me)
      try {
        const subscriptionData = await subscriptionService.getMySubscription();
        if (subscriptionData) {
          setSubscription(subscriptionData);
        } else {
          setSubscription(null);
        }
      } catch (error: any) {
        const status = error.response?.status;
        if (status !== 404) {
          console.error('Error fetching subscription:', error);
        }
        setSubscription(null);
      }
    } catch (error: any) {
      console.error('Error fetching data:', error);
      if (error.response?.status === 404) {
        setShop(null);
      } else {
        Alert.alert(
          'Error',
          'No se pudo cargar la información. Por favor intenta de nuevo.',
          [
            { text: 'Reintentar', onPress: () => fetchData() },
            { text: 'Volver', onPress: () => navigation.goBack() },
          ]
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, []);

  const handleSubscribe = async (planId: string, billingCycle: BillingCycle = 'monthly', launchInstallments?: boolean) => {
    if (!shop) return;

    const planConfig = getPlanById(planId);
    if (!planConfig) return;

    let price: number;
    let period: string;

    if (billingCycle === 'semestral') {
      const installment = getMonthlyInstallment(planConfig);
      price = launchInstallments
        ? (planConfig.semestralInstallmentPrice || planConfig.price * 6)
        : (planConfig.semestralPrice || planConfig.price * 6);
      period = launchInstallments
        ? `semestre (6 cuotas de $${installment.toLocaleString('es-AR')})`
        : 'semestre (pago único)';
    } else {
      price = planConfig.price;
      period = 'mes';
    }

    Alert.alert(
      'Confirmar Suscripción',
      `¿Deseas suscribirte al ${planConfig.name} por $${price.toLocaleString('es-AR')}/${period}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            try {
              setSubscribing(true);
              const response = await subscriptionService.create({
                plan: planId as SubscriptionPlan,
                shopId: shop.id,
                billingCycle,
                autoRenew: billingCycle === 'monthly',
                launchInstallments,
              });

              const paymentUrl = response.init_point || response.initPoint;

              if (paymentUrl) {
                const supported = await Linking.canOpenURL(paymentUrl);
                if (supported) {
                  await Linking.openURL(paymentUrl);
                  Alert.alert(
                    'Pago en proceso',
                    'Por favor completa el pago en Mercado Pago. Usa "Actualizar" para verificar el estado del pago.',
                    [{ text: 'OK', onPress: () => fetchData() }]
                  );
                } else {
                  Alert.alert('Error', 'No se pudo abrir el enlace de pago');
                }
              } else {
                console.error('Subscription created but initPoint is null:', response);
                Alert.alert(
                  'Error de configuración',
                  'La suscripción se creó pero no se pudo generar el enlace de pago de MercadoPago. Por favor contacta al soporte técnico.\n\nID de suscripción: ' + response.id,
                  [{ text: 'OK', onPress: () => fetchData() }]
                );
              }
            } catch (error: any) {
              console.error('Error creating subscription:', error);
              console.error('Error response data:', error.response?.data);
              const status = error.response?.status;
              const message = error.response?.data?.message;

              let errorMsg = 'No se pudo crear la suscripción.';

              if (status === 500) {
                const errorDetails = error.response?.data?.error || '';
                if (errorDetails.includes('cardholderIdentification') ||
                    errorDetails.includes('Mercado Pago') ||
                    errorDetails.includes('MercadoPago')) {
                  Alert.alert(
                    'Error de configuración',
                    'Hay un problema con la configuración de Mercado Pago en el servidor. Por favor contacta al soporte técnico.\n\nError: ' + errorDetails,
                    [{ text: 'OK' }]
                  );
                  return;
                }
                errorMsg = 'Error del servidor. Contacta al soporte.';
              }

              if (status === 400) {
                const msgLower = (message || '').toLowerCase();

                if (msgLower.includes('pendiente') || msgLower.includes('pending') ||
                    msgLower.includes('ya tiene') || msgLower.includes('already has')) {

                  fetchData().then(async () => {
                    try {
                      const pendingSubscription = await subscriptionService.getMySubscription();

                      if (!pendingSubscription) {
                        Alert.alert('Error', 'No se pudo encontrar la suscripción pendiente');
                        return;
                      }

                      Alert.alert(
                        'Suscripción pendiente',
                        'Ya tienes una suscripción pendiente. ¿Deseas cancelarla para crear una nueva?',
                        [
                          { text: 'No', style: 'cancel' },
                          {
                            text: 'Sí, cancelar pendiente',
                            style: 'destructive',
                            onPress: async () => {
                              try {
                                await subscriptionService.cancel(pendingSubscription.id);
                                Alert.alert(
                                  'Suscripción cancelada',
                                  'La suscripción pendiente ha sido cancelada. Ahora puedes crear una nueva.',
                                  [{ text: 'OK', onPress: () => fetchData() }]
                                );
                              } catch (cancelError: any) {
                                Alert.alert(
                                  'Error',
                                  cancelError.response?.data?.message || 'No se pudo cancelar la suscripción pendiente'
                                );
                              }
                            },
                          },
                        ]
                      );
                    } catch (fetchError: any) {
                      Alert.alert(
                        'Error',
                        'No se pudo obtener la información de la suscripción pendiente.'
                      );
                    }
                  });
                  return;
                }

                errorMsg = message || 'La tienda ya tiene una suscripción activa o se excedió el límite de intentos.';
              } else if (status === 403) {
                errorMsg = 'No tienes permiso para crear una suscripción para esta tienda.';
              } else if (status === 500) {
                errorMsg = 'Error del servidor. Puede haber un problema con la configuración de Mercado Pago. Contacta al soporte.';
              }

              Alert.alert('Error', errorMsg);
            } finally {
              setSubscribing(false);
            }
          },
        },
      ]
    );
  };

  const handleRetryPayment = async () => {
    if (!subscription) return;

    try {
      setSubscribing(true);
      const response = await subscriptionService.retryPayment(subscription.id);

      if (response.subscription.initPoint) {
        const supported = await Linking.canOpenURL(response.subscription.initPoint);
        if (supported) {
          await Linking.openURL(response.subscription.initPoint);
          Alert.alert(
            'Reintento de pago',
            'Por favor completa el pago en Mercado Pago.',
            [{ text: 'OK', onPress: () => fetchData() }]
          );
        }
      } else {
        Alert.alert('Éxito', response.message);
        await fetchData();
      }
    } catch (error: any) {
      console.error('Error retrying payment:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'No se pudo reintentar el pago'
      );
    } finally {
      setSubscribing(false);
    }
  };

  const handleCancelSubscription = () => {
    if (!subscription) {
      Alert.alert('Error', 'No se encontró la suscripción a cancelar');
      return;
    }

    const isPending = subscription.status === 'pending';
    const title = isPending ? 'Cancelar Suscripción Pendiente' : 'Cancelar Suscripción';
    const message = isPending
      ? '¿Estás seguro que deseas cancelar la suscripción pendiente? Podrás crear una nueva después.'
      : '¿Estás seguro que deseas cancelar tu suscripción? Perderás acceso a los beneficios al finalizar el período actual.';

    Alert.alert(
      title,
      message,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await subscriptionService.cancel(subscription.id);
              Alert.alert('Suscripción cancelada', 'Tu suscripción ha sido cancelada exitosamente');
              await fetchData();
            } catch (error: any) {
              Alert.alert(
                'Error',
                error.response?.data?.message || 'No se pudo cancelar la suscripción'
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleCheckPaymentStatus = async () => {
    if (!subscription) return;

    try {
      setLoading(true);
      const statusResponse = await subscriptionService.getPaymentStatus(subscription.id);

      if (statusResponse.status === 'active') {
        Alert.alert('Pago confirmado', 'Tu suscripción está activa');
      } else if (statusResponse.status === 'pending') {
        Alert.alert('Pago pendiente', statusResponse.message);
      } else {
        Alert.alert('Estado del pago', statusResponse.message);
      }

      await fetchData();
    } catch (error: any) {
      console.error('Error checking payment status:', error);
      Alert.alert('Error', 'No se pudo verificar el estado del pago');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      active: { text: 'Activo', color: '#4CAF50', icon: 'checkmark-circle' as const },
      pending: { text: 'Pendiente', color: '#FF9800', icon: 'time' as const },
      expired: { text: 'Expirado', color: COLORS.error, icon: 'alert-circle' as const },
      failed: { text: 'Fallido', color: COLORS.error, icon: 'close-circle' as const },
      cancelled: { text: 'Cancelado', color: COLORS.gray, icon: 'ban' as const },
    };

    const badge = badges[status as keyof typeof badges] || badges.pending;

    return (
      <View style={[styles.statusBadge, { backgroundColor: badge.color + '20' }]}>
        <Ionicons name={badge.icon} size={16} color={badge.color} />
        <Text style={[styles.statusText, { color: badge.color }]}>{badge.text}</Text>
      </View>
    );
  };

  const getDaysRemaining = (endDate: string): number => {
    const end = new Date(endDate);
    const now = new Date();
    const diffTime = end.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  const formatDate = (dateString: string): string => {
    if (!dateString) return '—';
    const date = new Date(dateString);
    if (isNaN(date.getTime()) || date.getTime() <= 0) return '—';
    return date.toLocaleDateString('es-AR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getBillingCycleLabel = (cycle: string): string => {
    if (cycle === 'quarterly') return 'Trimestral';
    if (cycle === 'semestral') return 'Semestral (Lanzamiento)';
    return 'Mensual';
  };

  const getBillingPeriodLabel = (cycle: string): string => {
    if (cycle === 'quarterly') return 'trimestre';
    if (cycle === 'semestral') return 'semestre';
    return 'mes';
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!shop) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Suscripción</Text>
          <View style={styles.headerPlaceholder} />
        </View>
        <View style={styles.noShopContainer}>
          <Ionicons name="storefront-outline" size={80} color={COLORS.gray} />
          <Text style={styles.noShopTitle}>Primero necesitas una tienda</Text>
          <Text style={styles.noShopText}>
            Para suscribirte y aparecer en el mapa, primero debes crear tu tienda.
          </Text>
          <TouchableOpacity
            style={styles.createShopButton}
            onPress={() => navigation.replace('CreateShop')}
          >
            <Ionicons name="add-circle-outline" size={24} color={COLORS.white} />
            <Text style={styles.createShopButtonText}>Crear mi tienda</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const renderCurrentSubscription = () => {
    if (!subscription) return null;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Suscripción Actual</Text>

        <View style={styles.subscriptionCard}>
          <View style={styles.subscriptionHeader}>
            <Text style={styles.planName}>{getPlanById(subscription.plan)?.name || subscription.plan}</Text>
            {getStatusBadge(subscription.status)}
          </View>

          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Ionicons name="calendar-outline" size={20} color={COLORS.gray} />
              <Text style={styles.detailLabel}>Fecha de inicio:</Text>
              <Text style={styles.detailValue}>{formatDate(subscription.startDate)}</Text>
            </View>

            <View style={styles.detailRow}>
              <Ionicons name="calendar" size={20} color={COLORS.gray} />
              <Text style={styles.detailLabel}>Fecha de vencimiento:</Text>
              <Text style={styles.detailValue}>{formatDate(subscription.endDate || subscription.nextPaymentDate || '')}</Text>
            </View>

            {subscription.status === 'active' && (
              <View style={styles.detailRow}>
                <Ionicons name="time-outline" size={20} color={COLORS.gray} />
                <Text style={styles.detailLabel}>Días restantes:</Text>
                <Text style={[styles.detailValue, styles.daysRemaining]}>
                  {getDaysRemaining(subscription.endDate || subscription.nextPaymentDate || '')} días
                </Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <Ionicons name="cash-outline" size={20} color={COLORS.gray} />
              <Text style={styles.detailLabel}>Monto:</Text>
              <Text style={styles.detailValue}>
                ${parseFloat(subscription.amount.toString()).toLocaleString('es-AR')}/{getBillingPeriodLabel(subscription.billingCycle)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Ionicons name="repeat-outline" size={20} color={COLORS.gray} />
              <Text style={styles.detailLabel}>Ciclo:</Text>
              <Text style={styles.detailValue}>
                {getBillingCycleLabel(subscription.billingCycle)}
              </Text>
            </View>

            {subscription.autoRenew && subscription.status === 'active' && (
              <View style={styles.detailRow}>
                <Ionicons name="refresh" size={20} color={COLORS.primary} />
                <Text style={styles.detailLabel}>Renovación automática:</Text>
                <Text style={[styles.detailValue, { color: COLORS.primary }]}>Activada</Text>
              </View>
            )}
          </View>

          {/* Código Único de Tienda */}
          {subscription.status === 'active' && shop?.shopCode && (
            <View style={styles.shopCodeSection}>
              <View style={styles.shopCodeHeader}>
                <Ionicons name="qr-code" size={24} color={COLORS.primary} />
                <Text style={styles.shopCodeTitle}>Código de Tienda</Text>
              </View>
              <View style={styles.shopCodeContainer}>
                <Text style={styles.shopCodeValue}>{shop.shopCode}</Text>
              </View>
              <Text style={styles.shopCodeHint}>
                Este código único identifica tu tienda en la plataforma
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            {subscription.status === 'pending' && (
              <>
                <TouchableOpacity
                  style={[styles.actionButton, styles.primaryButton]}
                  onPress={handleCheckPaymentStatus}
                  disabled={subscribing}
                >
                  {subscribing ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <>
                      <Ionicons name="refresh-outline" size={20} color={COLORS.white} />
                      <Text style={styles.primaryButtonText}>Verificar Pago</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.dangerButton]}
                  onPress={handleCancelSubscription}
                  disabled={subscribing}
                >
                  <Ionicons name="close-circle-outline" size={20} color={COLORS.error} />
                  <Text style={styles.dangerButtonText}>Cancelar Pendiente</Text>
                </TouchableOpacity>
              </>
            )}

            {(subscription.status === 'failed' && subscription.canRetryPayment) && (
              <TouchableOpacity
                style={[styles.actionButton, styles.primaryButton]}
                onPress={handleRetryPayment}
                disabled={subscribing}
              >
                {subscribing ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons name="card-outline" size={20} color={COLORS.white} />
                    <Text style={styles.primaryButtonText}>
                      Reintentar Pago ({subscription.attemptsRemaining} intentos)
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {subscription.status === 'expired' && (
              <TouchableOpacity
                style={[styles.actionButton, styles.primaryButton]}
                onPress={() => handleSubscribe(subscription.plan)}
                disabled={subscribing}
              >
                {subscribing ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons name="refresh-circle-outline" size={20} color={COLORS.white} />
                    <Text style={styles.primaryButtonText}>Renovar Suscripción</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {subscription.status === 'active' && (
              <TouchableOpacity
                style={[styles.actionButton, styles.dangerButton]}
                onPress={handleCancelSubscription}
              >
                <Ionicons name="close-circle-outline" size={20} color={COLORS.error} />
                <Text style={styles.dangerButtonText}>Cancelar Suscripción</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Current Plan Features */}
        <View style={styles.featuresSection}>
          <Text style={styles.featuresSectionTitle}>Beneficios Incluidos</Text>
          {(getPlanById(subscription.plan)?.features || []).map((feature, index) => (
            <View key={index} style={styles.featureRow}>
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={COLORS.primary}
              />
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>

        {/* Banner Comercial - Contacto WhatsApp (solo si el plan incluye banner) */}
        {subscription.status === 'active' && (getPlanById(subscription.plan)?.features || []).some(f => f.toLowerCase().includes('banner')) && (
          <TouchableOpacity
            style={styles.bannerContactCard}
            onPress={() => {
              const phone = '5492235278580';
              const message = `Hola! Soy ${shop?.name || 'una tienda'} de Wallmapu. Me interesa publicar un banner comercial.`;
              Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
            }}
          >
            <View style={styles.bannerContactContent}>
              <Ionicons name="megaphone-outline" size={28} color={COLORS.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerContactTitle}>Banner Comercial</Text>
                <Text style={styles.bannerContactDescription}>
                  Publicitá tu tienda con un banner en la app. Contactanos para más info.
                </Text>
              </View>
            </View>
            <View style={styles.bannerContactButtonLarge}>
              <Ionicons name="logo-whatsapp" size={20} color={COLORS.white} />
              <Text style={styles.bannerContactButtonLargeText}>Solicitar Banner</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Cambiar de Plan */}
        {subscription.status === 'active' && availablePlans.length > 1 && (() => {
          const currentPlan = getPlanById(subscription.plan);
          const currentOrder = currentPlan?.displayOrder ?? 0;
          const upgradePlan = availablePlans.find(p => p.id !== subscription.plan && (p.displayOrder ?? 0) > currentOrder);
          const downgradePlan = availablePlans.find(p => p.id !== subscription.plan && (p.displayOrder ?? 0) < currentOrder);
          const canUpgrade = !!upgradePlan;

          return (
          <View style={styles.changePlanSection}>
            <Text style={styles.changePlanTitle}>
              {canUpgrade ? 'Mejorar tu Plan' : '¡Tienes el mejor plan!'}
            </Text>

            {canUpgrade && upgradePlan ? (
              <View style={styles.upgradePlanCard}>
                <View style={styles.upgradeBadge}>
                  <Ionicons name="arrow-up-circle" size={16} color={COLORS.white} />
                  <Text style={styles.upgradeBadgeText}>Upgrade</Text>
                </View>

                <View style={styles.upgradePlanHeader}>
                  <Text style={styles.upgradePlanName}>{upgradePlan.name}</Text>
                  <View style={styles.upgradePriceContainer}>
                    <Text style={styles.upgradePriceSymbol}>$</Text>
                    <Text style={styles.upgradePriceAmount}>
                      {upgradePlan.price.toLocaleString('es-AR')}
                    </Text>
                    <Text style={styles.upgradePricePeriod}>/mes</Text>
                  </View>
                </View>

                <Text style={styles.upgradeDescription}>
                  {upgradePlan.description || 'Obtené más visibilidad y herramientas para crecer'}
                </Text>

                <View style={styles.upgradeFeaturesList}>
                  {upgradePlan.features
                    .filter(f => !(currentPlan?.features || []).includes(f))
                    .map((feature, index) => (
                      <View key={index} style={styles.upgradeFeatureRow}>
                        <Ionicons name="add-circle" size={18} color={COLORS.primary} />
                        <Text style={styles.upgradeFeatureText}>{feature}</Text>
                      </View>
                    ))}
                </View>

                <TouchableOpacity
                  style={styles.upgradeButton}
                  onPress={() => {
                    Alert.alert(
                      `Cambiar a ${upgradePlan.name}`,
                      `Para cambiar al ${upgradePlan.name}, primero debes cancelar tu suscripción actual. El cambio se aplicará cuando expire tu período actual.\n\n¿Deseas continuar?`,
                      [
                        { text: 'Cancelar', style: 'cancel' },
                        {
                          text: 'Sí, cambiar plan',
                          onPress: async () => {
                            try {
                              setLoading(true);
                              await subscriptionService.cancel(subscription.id);
                              Alert.alert(
                                'Plan cancelado',
                                `Tu suscripción actual ha sido cancelada. Ahora puedes suscribirte al ${upgradePlan.name}.`,
                                [{ text: 'OK', onPress: () => fetchData() }]
                              );
                            } catch (error: any) {
                              Alert.alert('Error', error.response?.data?.message || 'No se pudo cancelar la suscripción');
                            } finally {
                              setLoading(false);
                            }
                          },
                        },
                      ]
                    );
                  }}
                  disabled={subscribing}
                >
                  <Ionicons name="rocket" size={20} color={COLORS.white} />
                  <Text style={styles.upgradeButtonText}>Cambiar a {upgradePlan.name}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.bestPlanCard}>
                <Ionicons name="trophy" size={48} color={COLORS.primary} />
                <Text style={styles.bestPlanTitle}>¡Tienes el mejor plan!</Text>
                <Text style={styles.bestPlanDescription}>
                  Disfrutas de todos los beneficios disponibles.
                </Text>

                {downgradePlan && (
                <View style={styles.downgradeOption}>
                  <Text style={styles.downgradeText}>
                    ¿Necesitas cambiar tu plan?
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      Alert.alert(
                        `Cambiar a ${downgradePlan.name}`,
                        `Para cambiar al ${downgradePlan.name}, primero debes cancelar tu suscripción actual.\n\n¿Deseas continuar?`,
                        [
                          { text: 'Cancelar', style: 'cancel' },
                          {
                            text: 'Sí, cambiar plan',
                            style: 'destructive',
                            onPress: async () => {
                              try {
                                setLoading(true);
                                await subscriptionService.cancel(subscription.id);
                                Alert.alert(
                                  'Plan cancelado',
                                  `Tu suscripción actual ha sido cancelada. Ahora puedes suscribirte al ${downgradePlan.name}.`,
                                  [{ text: 'OK', onPress: () => fetchData() }]
                                );
                              } catch (error: any) {
                                Alert.alert('Error', error.response?.data?.message || 'No se pudo cancelar la suscripción');
                              } finally {
                                setLoading(false);
                              }
                            },
                          },
                        ]
                      );
                    }}
                  >
                    <Text style={styles.downgradeLink}>Cambiar a {downgradePlan.name}</Text>
                  </TouchableOpacity>
                </View>
                )}
              </View>
            )}
          </View>
          );
        })()}
      </View>
    );
  };

  const renderMonthlyPlans = () => (
    <View style={styles.plansContainer}>
      {availablePlans.map((plan) => {
        const isRecommended = plan.recommended === true;

        return (
          <View key={plan.id} style={[styles.planCard, isRecommended && styles.planCardRecommended]}>
            {isRecommended && (
              <View style={styles.recommendedBadge}>
                <Text style={styles.recommendedText}>Recomendado</Text>
              </View>
            )}

            <View style={styles.planCardHeader}>
              <Text style={styles.planCardTitle}>{plan.name}</Text>
              <View style={styles.priceContainer}>
                <Text style={styles.priceSymbol}>$</Text>
                <Text style={styles.priceAmount}>
                  {plan.price.toLocaleString('es-AR')}
                </Text>
                <Text style={styles.pricePeriod}>/mes</Text>
              </View>
            </View>

            <View style={styles.planFeaturesList}>
              {plan.features.map((feature, index) => (
                <View key={index} style={styles.planFeatureRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={COLORS.primary}
                  />
                  <Text style={styles.planFeatureText}>{feature}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={[
                styles.subscribeButton,
                isRecommended && styles.subscribeButtonRecommended,
              ]}
              onPress={() => handleSubscribe(plan.id, 'monthly')}
              disabled={subscribing}
            >
              {subscribing ? (
                <ActivityIndicator
                  size="small"
                  color={isRecommended ? COLORS.white : COLORS.primary}
                />
              ) : (
                <>
                  <Ionicons
                    name="rocket-outline"
                    size={20}
                    color={isRecommended ? COLORS.white : COLORS.primary}
                  />
                  <Text
                    style={[
                      styles.subscribeButtonText,
                      isRecommended && styles.subscribeButtonTextRecommended,
                    ]}
                  >
                    Suscribirse
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );

  const renderLaunchPlans = () => (
    <View style={styles.plansContainer}>
      {availablePlans.filter(p => p.semestralPrice).map((plan) => {
        const regularSemestralPrice = plan.price * 6;
        const monthlyInstallment = getMonthlyInstallment(plan);
        const semestralPrice = plan.semestralPrice || regularSemestralPrice;
        const semestralInstallmentPrice = plan.semestralInstallmentPrice || regularSemestralPrice;
        const discountPercent = Math.round((1 - semestralPrice / regularSemestralPrice) * 100);

        return (
          <View key={plan.id} style={[styles.planCard, styles.launchPlanCard]}>
            <View style={styles.launchBadge}>
              <Ionicons name="flame" size={14} color={COLORS.white} />
              <Text style={styles.launchBadgeText}>Lanzamiento</Text>
            </View>

            <View style={styles.planCardHeader}>
              <Text style={styles.planCardTitle}>{plan.name}</Text>
              <Text style={styles.launchSubtitle}>Compromiso mínimo 6 meses</Text>
            </View>

            {/* Opción 1: Pago Único */}
            <View style={styles.launchOptionCard}>
              <View style={styles.launchOptionHeader}>
                <View style={styles.discountBadgeLarge}>
                  <Text style={styles.discountBadgeLargeText}>{discountPercent}% OFF</Text>
                </View>
                <Text style={styles.launchOptionLabel}>Pago Único</Text>
              </View>

              <View style={styles.launchPriceRow}>
                <Text style={styles.originalPrice}>
                  ${regularSemestralPrice.toLocaleString('es-AR')}
                </Text>
                <View style={styles.priceContainer}>
                  <Text style={styles.priceSymbol}>$</Text>
                  <Text style={styles.priceAmount}>
                    {semestralPrice.toLocaleString('es-AR')}
                  </Text>
                </View>
              </View>
              <Text style={styles.launchPriceDetail}>por 6 meses</Text>

              <TouchableOpacity
                style={[styles.subscribeButton, styles.subscribeButtonRecommended]}
                onPress={() => handleSubscribe(plan.id, 'semestral', false)}
                disabled={subscribing}
              >
                {subscribing ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons name="flash" size={20} color={COLORS.white} />
                    <Text style={styles.subscribeButtonTextRecommended}>Pagar ${semestralPrice.toLocaleString('es-AR')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Separador */}
            <View style={styles.launchDivider}>
              <View style={styles.launchDividerLine} />
              <Text style={styles.launchDividerText}>ó</Text>
              <View style={styles.launchDividerLine} />
            </View>

            {/* Opción 2: 6 Cuotas */}
            <View style={styles.launchOptionCard}>
              <Text style={styles.launchOptionLabel}>6 Cuotas Mensuales</Text>

              <View style={styles.priceContainer}>
                <Text style={styles.priceSymbol}>$</Text>
                <Text style={[styles.priceAmount, { fontSize: 32 }]}>
                  {monthlyInstallment.toLocaleString('es-AR')}
                </Text>
                <Text style={styles.pricePeriod}>/mes</Text>
              </View>
              <Text style={styles.launchPriceDetail}>
                Total: ${semestralInstallmentPrice.toLocaleString('es-AR')}
              </Text>

              <TouchableOpacity
                style={styles.subscribeButton}
                onPress={() => handleSubscribe(plan.id, 'semestral', true)}
                disabled={subscribing}
              >
                {subscribing ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <>
                    <Ionicons name="card-outline" size={20} color={COLORS.primary} />
                    <Text style={styles.subscribeButtonText}>6 cuotas de ${monthlyInstallment.toLocaleString('es-AR')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Features */}
            <View style={[styles.planFeaturesList, { marginTop: 16 }]}>
              {plan.features.map((feature, index) => (
                <View key={index} style={styles.planFeatureRow}>
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                  <Text style={styles.planFeatureText}>{feature}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );

  const renderPlanSelection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Elegí tu Plan</Text>
      <Text style={styles.sectionSubtitle}>
        Seleccioná el plan que mejor se adapte a tu negocio
      </Text>

      {/* Botón de ayuda */}
      <View style={styles.helpContainer}>
        <TouchableOpacity
          style={styles.helpButton}
          onPress={() => {
            Alert.alert(
              '¿Tienes una suscripción pendiente?',
              'Si el backend dice que ya tienes una suscripción pero no la ves aquí, intenta actualizando la página deslizando hacia abajo.',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Refrescar ahora',
                  onPress: () => {
                    setRefreshing(true);
                    fetchData().finally(() => setRefreshing(false));
                  },
                },
              ]
            );
          }}
        >
          <Ionicons name="help-circle-outline" size={20} color={COLORS.primary} />
          <Text style={styles.helpButtonText}>¿Problemas con suscripción pendiente?</Text>
        </TouchableOpacity>
      </View>

      {/* Plan View Toggle: Mensual / Lanzamiento - solo si hay planes con precio semestral */}
      {availablePlans.some(p => p.semestralPrice) && (
      <View style={styles.billingToggleContainer}>
        <TouchableOpacity
          style={[
            styles.billingToggleOption,
            planView === 'monthly' && styles.billingToggleOptionActive,
          ]}
          onPress={() => setPlanView('monthly')}
        >
          <Text style={[
            styles.billingToggleText,
            planView === 'monthly' && styles.billingToggleTextActive,
          ]}>Mensual</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.billingToggleOption,
            planView === 'launch' && styles.billingToggleOptionActive,
          ]}
          onPress={() => setPlanView('launch')}
        >
          <Ionicons
            name="flame"
            size={16}
            color={planView === 'launch' ? COLORS.white : '#FF6B35'}
          />
          <Text style={[
            styles.billingToggleText,
            planView === 'launch' && styles.billingToggleTextActive,
          ]}>Lanzamiento</Text>
          <View style={styles.discountBadge}>
            <Text style={styles.discountBadgeText}>Ahorrá</Text>
          </View>
        </TouchableOpacity>
      </View>
      )}

      {planView === 'launch' && (
        <View style={styles.savingsBanner}>
          <Ionicons name="pricetag" size={16} color={COLORS.primary} />
          <Text style={styles.savingsBannerText}>Ahorrá hasta 50% con los planes de lanzamiento</Text>
        </View>
      )}

      {/* Plan Cards */}
      {availablePlans.length === 0 ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={{ marginTop: 12, color: COLORS.gray }}>Cargando planes...</Text>
        </View>
      ) : (
        planView === 'monthly' ? renderMonthlyPlans() : renderLaunchPlans()
      )}

      {/* Info Section */}
      <View style={styles.infoSection}>
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color={COLORS.primary} />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Información importante</Text>
            <Text style={styles.infoText}>
              {planView === 'monthly'
                ? '• La suscripción mensual se renueva automáticamente\n• Puedes cancelar en cualquier momento\n• El pago se procesa de forma segura mediante Mercado Pago\n• Los beneficios se activan inmediatamente después del pago'
                : '• Los planes de lanzamiento tienen un compromiso mínimo de 6 meses\n• Pago único con 50% de descuento sobre el precio regular\n• También disponible en 6 cuotas mensuales\n• Los beneficios se activan inmediatamente después del pago'
              }
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Suscripción</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {subscription ? renderCurrentSubscription() : renderPlanSelection()}
        <View style={styles.bottomPadding} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.lightGray,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: COLORS.primary,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  headerPlaceholder: {
    width: 40,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 24,
    lineHeight: 20,
  },
  subscriptionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 20,
  },
  subscriptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  planName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailsContainer: {
    gap: 16,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: COLORS.gray,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  daysRemaining: {
    color: COLORS.primary,
  },
  actionButtons: {
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
  dangerButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.error,
  },
  dangerButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.error,
  },
  featuresSection: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  featuresSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  featureText: {
    fontSize: 14,
    color: COLORS.text,
  },
  featureTextDisabled: {
    color: COLORS.gray,
    textDecorationLine: 'line-through',
  },
  bannerContactCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  bannerContactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  bannerContactTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  bannerContactDescription: {
    fontSize: 13,
    color: COLORS.gray,
    lineHeight: 18,
  },
  bannerContactButtonLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#25D366',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  bannerContactButtonLargeText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
  plansContainer: {
    gap: 16,
    marginBottom: 24,
  },
  planCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    position: 'relative',
  },
  planCardRecommended: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  launchPlanCard: {
    borderWidth: 2,
    borderColor: '#FF6B35',
  },
  recommendedBadge: {
    position: 'absolute',
    top: -10,
    right: 20,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  recommendedText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  launchBadge: {
    position: 'absolute',
    top: -10,
    left: 20,
    backgroundColor: '#FF6B35',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  launchBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  launchSubtitle: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 4,
  },
  planCardHeader: {
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  planCardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  priceSymbol: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginTop: 4,
  },
  priceAmount: {
    fontSize: 40,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  pricePeriod: {
    fontSize: 16,
    color: COLORS.gray,
    marginTop: 8,
  },
  planFeaturesList: {
    gap: 12,
    marginBottom: 20,
  },
  planFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  planFeatureText: {
    fontSize: 14,
    color: COLORS.text,
    flex: 1,
  },
  planFeatureTextDisabled: {
    color: COLORS.gray,
  },
  subscribeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  subscribeButtonRecommended: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  subscribeButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  subscribeButtonTextRecommended: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  // Launch plan specific styles
  launchOptionCard: {
    backgroundColor: COLORS.lightGray,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  launchOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  launchOptionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  launchPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  originalPrice: {
    fontSize: 18,
    color: COLORS.gray,
    textDecorationLine: 'line-through',
  },
  launchPriceDetail: {
    fontSize: 13,
    color: COLORS.gray,
    textAlign: 'center',
    marginBottom: 12,
  },
  discountBadgeLarge: {
    backgroundColor: '#FF6B35',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  discountBadgeLargeText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  launchDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
  },
  launchDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.lightGray,
  },
  launchDividerText: {
    fontSize: 14,
    color: COLORS.gray,
    paddingHorizontal: 16,
    fontWeight: '600',
  },
  // Billing toggle
  billingToggleContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  billingToggleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  billingToggleOptionActive: {
    backgroundColor: COLORS.primary,
  },
  billingToggleText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray,
  },
  billingToggleTextActive: {
    color: COLORS.white,
  },
  discountBadge: {
    backgroundColor: '#FF6B35',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountBadgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF6B35' + '15',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 16,
    gap: 6,
  },
  savingsBannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FF6B35',
  },
  infoSection: {
    marginTop: 8,
  },
  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 13,
    color: COLORS.gray,
    lineHeight: 20,
  },
  bottomPadding: {
    height: 40,
  },
  noShopContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    backgroundColor: COLORS.white,
  },
  noShopTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 24,
    marginBottom: 12,
    textAlign: 'center',
  },
  noShopText: {
    fontSize: 15,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  createShopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
  },
  createShopButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
  helpContainer: {
    marginBottom: 16,
  },
  helpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
    gap: 8,
  },
  helpButtonText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  // Código único de tienda
  shopCodeSection: {
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  shopCodeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  shopCodeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  shopCodeContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
  },
  shopCodeValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 4,
  },
  shopCodeHint: {
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'center',
    marginTop: 10,
  },
  // Estilos para cambiar de plan
  changePlanSection: {
    marginTop: 20,
  },
  changePlanTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  upgradePlanCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 2,
    borderColor: COLORS.primary,
    position: 'relative',
  },
  upgradeBadge: {
    position: 'absolute',
    top: -12,
    left: 20,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  upgradeBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  upgradePlanHeader: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  upgradePlanName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  upgradePriceContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  upgradePriceSymbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginTop: 2,
  },
  upgradePriceAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  upgradePricePeriod: {
    fontSize: 14,
    color: COLORS.gray,
    marginTop: 6,
  },
  upgradeDescription: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
    marginBottom: 16,
  },
  upgradeFeaturesList: {
    gap: 10,
    marginBottom: 20,
    backgroundColor: '#F0F9F6',
    borderRadius: 12,
    padding: 16,
  },
  upgradeFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  upgradeFeatureText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  upgradeButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  bestPlanCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  bestPlanTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 16,
    marginBottom: 8,
  },
  bestPlanDescription: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 20,
  },
  downgradeOption: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
    alignItems: 'center',
  },
  downgradeText: {
    fontSize: 13,
    color: COLORS.gray,
    marginBottom: 8,
  },
  downgradeLink: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

export default SubscriptionScreen;
