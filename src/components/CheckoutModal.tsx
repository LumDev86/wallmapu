import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { orderService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Cart } from '../types/cart.types';

interface CheckoutModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  cart: Cart;
  shopInfo?: {
    id: string;
    name: string;
    address?: string;
    city?: string;
    province?: string;
    bankAccount?: string;
    bankAlias?: string;
    accountHolder?: string;
    bankName?: string;
    cuit?: string;
    fiscalAddress?: string;
  };
}

type DeliveryType = 'delivery' | 'pickup';
type PaymentMethod = 'transferencia' | 'efectivo';

// Función para formatear CUIT
const formatCuit = (cuit: string): string => {
  const cleanCuit = cuit.replace(/\D/g, '');
  if (cleanCuit.length === 11) {
    return `${cleanCuit.slice(0, 2)}-${cleanCuit.slice(2, 10)}-${cleanCuit.slice(10)}`;
  }
  return cuit;
};

const CheckoutModal: React.FC<CheckoutModalProps> = ({
  visible,
  onClose,
  onSuccess,
  cart,
  shopInfo,
}) => {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);

  // Form state
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transferencia');
  const [notes, setNotes] = useState('');

  const handleCheckout = async () => {
    // Validar datos de entrega si es delivery
    if (deliveryType === 'delivery') {
      if (!user?.address || !user?.city || !user?.province) {
        Alert.alert(
          'Datos incompletos',
          'Por favor completa tu dirección en tu perfil antes de continuar con envío a domicilio.'
        );
        return;
      }
    }

    try {
      setLoading(true);

      const response = await orderService.createWhatsappCheckout({
        deliveryType,
        paymentMethod,
        deliveryAddress: deliveryType === 'delivery' ? user?.address : undefined,
        deliveryCity: deliveryType === 'delivery' ? user?.city : undefined,
        deliveryProvince: deliveryType === 'delivery' ? user?.province : undefined,
        deliveryBarrio: deliveryType === 'delivery' ? user?.barrio : undefined,
        notes: notes || undefined,
      });

      console.log('✅ Checkout WhatsApp creado:', response);

      // Abrir WhatsApp
      if (response.shops && response.shops.length > 0) {
        const shop = response.shops[0];
        console.log('🔗 URL de WhatsApp:', shop.whatsappUrl);
        console.log('📏 Longitud de URL:', shop.whatsappUrl?.length);

        if (shop.whatsappUrl) {
          try {
            const supported = await Linking.canOpenURL(shop.whatsappUrl);
            console.log('✅ ¿URL soportada?:', supported);

            if (supported) {
              console.log('🚀 Intentando abrir WhatsApp...');
              await Linking.openURL(shop.whatsappUrl);
              console.log('✅ WhatsApp abierto exitosamente');
              onClose();
              onSuccess();
            } else {
              console.error('❌ URL no soportada por el dispositivo');
              Alert.alert('Error', 'No se pudo abrir WhatsApp. ¿Tienes WhatsApp instalado?');
            }
          } catch (linkError: any) {
            console.error('❌ Error al abrir WhatsApp:', linkError);
            Alert.alert('Error', `No se pudo abrir WhatsApp: ${linkError.message}`);
          }
        } else {
          Alert.alert(
            'Aviso',
            `La tienda ${shop.shopName} no tiene WhatsApp configurado. La orden se creó correctamente.`
          );
          onClose();
          onSuccess();
        }
      }
    } catch (error: any) {
      console.error('❌ Error en checkout WhatsApp:', error);
      Alert.alert('Error', error.response?.data?.message || 'No se pudo crear el pedido');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Checkout</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Mis Datos */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="person-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Mis Datos</Text>
              </View>
              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nombre:</Text>
                  <Text style={styles.infoValue}>{user?.name || 'No especificado'}</Text>
                </View>
                <View style={styles.infoDivider} />
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email:</Text>
                  <Text style={styles.infoValue}>{user?.email || 'No especificado'}</Text>
                </View>
                <View style={styles.infoDivider} />
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Teléfono:</Text>
                  <Text style={styles.infoValue}>{user?.phone || 'No especificado'}</Text>
                </View>
                <View style={styles.infoDivider} />
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Dirección:</Text>
                  <Text style={styles.infoValue}>
                    {user?.address
                      ? `${user.address}, ${user.city}, ${user.province}`
                      : 'No especificada'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Tipo de Entrega */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="location-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Tipo de Entrega</Text>
              </View>
              <View style={styles.deliveryTypeContainer}>
                <TouchableOpacity
                  style={[
                    styles.deliveryTypeButton,
                    deliveryType === 'delivery' && styles.deliveryTypeButtonActive,
                  ]}
                  onPress={() => setDeliveryType('delivery')}
                >
                  <Ionicons
                    name="bicycle"
                    size={22}
                    color={deliveryType === 'delivery' ? COLORS.white : COLORS.gray}
                  />
                  <Text
                    style={[
                      styles.deliveryTypeText,
                      deliveryType === 'delivery' && styles.deliveryTypeTextActive,
                    ]}
                  >
                    Envío a domicilio
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.deliveryTypeButton,
                    deliveryType === 'pickup' && styles.deliveryTypeButtonActive,
                  ]}
                  onPress={() => setDeliveryType('pickup')}
                >
                  <Ionicons
                    name="storefront"
                    size={22}
                    color={deliveryType === 'pickup' ? COLORS.white : COLORS.gray}
                  />
                  <Text
                    style={[
                      styles.deliveryTypeText,
                      deliveryType === 'pickup' && styles.deliveryTypeTextActive,
                    ]}
                  >
                    Retiro en local
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Mostrar dirección de tienda si es retiro */}
              {deliveryType === 'pickup' && shopInfo && (
                <View style={styles.shopAddressCard}>
                  <Text style={styles.shopAddressLabel}>Dirección de la tienda:</Text>
                  <Text style={styles.shopAddressValue}>{shopInfo.name}</Text>
                  {shopInfo.address && (
                    <Text style={styles.shopAddressDetail}>
                      {shopInfo.address}
                      {shopInfo.city && `, ${shopInfo.city}`}
                      {shopInfo.province && `, ${shopInfo.province}`}
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* Método de Pago */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="card-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Método de Pago</Text>
              </View>
              <View style={styles.paymentTypeContainer}>
                <TouchableOpacity
                  style={[
                    styles.paymentTypeButton,
                    paymentMethod === 'transferencia' && styles.paymentTypeButtonActive,
                  ]}
                  onPress={() => setPaymentMethod('transferencia')}
                >
                  <Ionicons
                    name="card-outline"
                    size={22}
                    color={paymentMethod === 'transferencia' ? COLORS.white : COLORS.gray}
                  />
                  <Text
                    style={[
                      styles.paymentTypeText,
                      paymentMethod === 'transferencia' && styles.paymentTypeTextActive,
                    ]}
                  >
                    Transferencia
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.paymentTypeButton,
                    paymentMethod === 'efectivo' && styles.paymentTypeButtonActive,
                  ]}
                  onPress={() => setPaymentMethod('efectivo')}
                >
                  <Ionicons
                    name="cash-outline"
                    size={22}
                    color={paymentMethod === 'efectivo' ? COLORS.white : COLORS.gray}
                  />
                  <Text
                    style={[
                      styles.paymentTypeText,
                      paymentMethod === 'efectivo' && styles.paymentTypeTextActive,
                    ]}
                  >
                    Efectivo
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Datos Bancarios - Solo si es transferencia */}
            {paymentMethod === 'transferencia' && shopInfo && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="business-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Datos Bancarios de la Tienda</Text>
                </View>
                <View style={styles.bankCard}>
                  {shopInfo.bankAlias ? (
                    <>
                      <View style={styles.bankRow}>
                        <Text style={styles.bankLabel}>Alias:</Text>
                        <Text style={styles.bankValue}>{shopInfo.bankAlias}</Text>
                      </View>
                      <View style={styles.bankDivider} />
                    </>
                  ) : null}
                  {shopInfo.bankAccount ? (
                    <>
                      <View style={styles.bankRow}>
                        <Text style={styles.bankLabel}>CBU/CVU:</Text>
                        <Text style={styles.bankValue}>{shopInfo.bankAccount}</Text>
                      </View>
                      <View style={styles.bankDivider} />
                    </>
                  ) : null}
                  {shopInfo.accountHolder ? (
                    <>
                      <View style={styles.bankRow}>
                        <Text style={styles.bankLabel}>Titular:</Text>
                        <Text style={styles.bankValue}>{shopInfo.accountHolder}</Text>
                      </View>
                      <View style={styles.bankDivider} />
                    </>
                  ) : null}
                  {shopInfo.bankName ? (
                    <View style={styles.bankRow}>
                      <Text style={styles.bankLabel}>Banco:</Text>
                      <Text style={styles.bankValue}>{shopInfo.bankName}</Text>
                    </View>
                  ) : null}
                  {!shopInfo.bankAccount && !shopInfo.bankAlias && (
                    <Text style={styles.noBankInfo}>
                      La tienda no ha configurado sus datos bancarios. Podrás coordinar el pago por WhatsApp.
                    </Text>
                  )}
                </View>
              </View>
            )}

            {/* Datos Fiscales - Si la tienda tiene CUIT o dirección fiscal */}
            {shopInfo && (shopInfo.cuit || shopInfo.fiscalAddress) && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="receipt-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Datos Fiscales de la Tienda</Text>
                </View>
                <View style={styles.fiscalCard}>
                  {shopInfo.cuit && (
                    <>
                      <View style={styles.fiscalRow}>
                        <Text style={styles.fiscalLabel}>CUIT:</Text>
                        <Text style={styles.fiscalValue}>{formatCuit(shopInfo.cuit)}</Text>
                      </View>
                      {shopInfo.fiscalAddress && <View style={styles.fiscalDivider} />}
                    </>
                  )}
                  {shopInfo.fiscalAddress && (
                    <View style={styles.fiscalRow}>
                      <Text style={styles.fiscalLabel}>Domicilio Fiscal:</Text>
                      <Text style={styles.fiscalValue}>{shopInfo.fiscalAddress}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Observaciones */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Observaciones</Text>
              </View>
              <TextInput
                style={styles.notesInput}
                placeholder="Ej: Timbre roto, llamar al celular..."
                placeholderTextColor={COLORS.placeholder}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Resumen del Pedido */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="receipt-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Resumen del Pedido</Text>
              </View>
              <View style={styles.summaryCard}>
                {cart.items.map((item, index) => (
                  <View key={item.id}>
                    {index > 0 && <View style={styles.summaryDivider} />}
                    <View style={styles.summaryItem}>
                      <View style={styles.summaryItemInfo}>
                        <Text style={styles.summaryItemName}>{item.productName}</Text>
                        <Text style={styles.summaryItemDetails}>
                          {item.quantity} x ${item.priceAtAddition.toLocaleString('es-AR')}
                        </Text>
                      </View>
                      <Text style={styles.summaryItemTotal}>
                        ${item.subtotal.toLocaleString('es-AR')}
                      </Text>
                    </View>
                  </View>
                ))}
                <View style={styles.summaryTotalDivider} />
                <View style={styles.summaryTotal}>
                  <Text style={styles.summaryTotalLabel}>Total</Text>
                  <Text style={styles.summaryTotalAmount}>
                    ${cart.totalAmount.toLocaleString('es-AR', {
                      minimumFractionDigits: 2,
                    })}
                  </Text>
                </View>
              </View>
            </View>

            <View style={{ height: 120 }} />
          </ScrollView>

          {/* Botón Fijo */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <TouchableOpacity
              style={[styles.checkoutButton, loading && styles.checkoutButtonDisabled]}
              onPress={handleCheckout}
              disabled={loading}
            >
              {loading ? (
                <>
                  <ActivityIndicator size="small" color={COLORS.white} />
                  <Text style={styles.checkoutButtonText}>Procesando...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="logo-whatsapp" size={22} color={COLORS.white} />
                  <Text style={styles.checkoutButtonText}>Enviar por WhatsApp</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '95%',
    height: '95%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  closeButton: {
    position: 'absolute',
    right: 16,
    padding: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  infoCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    color: COLORS.text,
    flex: 2,
    textAlign: 'right',
  },
  infoDivider: {
    height: 1,
    backgroundColor: COLORS.lightGray,
    marginVertical: 8,
  },
  deliveryTypeContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  deliveryTypeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
  },
  deliveryTypeButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  deliveryTypeText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.gray,
  },
  deliveryTypeTextActive: {
    color: COLORS.white,
  },
  shopAddressCard: {
    marginTop: 12,
    backgroundColor: '#FFF9E6',
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#FFB800',
  },
  shopAddressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.gray,
    marginBottom: 4,
  },
  shopAddressValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 2,
  },
  shopAddressDetail: {
    fontSize: 13,
    color: COLORS.text,
  },
  paymentTypeContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  paymentTypeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
  },
  paymentTypeButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  paymentTypeText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.gray,
  },
  paymentTypeTextActive: {
    color: COLORS.white,
  },
  bankCard: {
    backgroundColor: '#E8F5F1',
    borderRadius: 12,
    padding: 16,
  },
  bankRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bankLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
  },
  bankValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  bankDivider: {
    height: 1,
    backgroundColor: '#D0E8DF',
    marginVertical: 10,
  },
  noBankInfo: {
    fontSize: 13,
    color: COLORS.gray,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  fiscalCard: {
    backgroundColor: '#FFF9E6',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#FFB800',
  },
  fiscalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  fiscalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray,
    flex: 1,
  },
  fiscalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    flex: 2,
    textAlign: 'right',
  },
  fiscalDivider: {
    height: 1,
    backgroundColor: '#FFE6A0',
    marginVertical: 10,
  },
  notesInput: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.white,
    minHeight: 80,
  },
  summaryCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 16,
  },
  summaryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  summaryItemInfo: {
    flex: 1,
  },
  summaryItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 2,
  },
  summaryItemDetails: {
    fontSize: 12,
    color: COLORS.gray,
  },
  summaryItemTotal: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.lightGray,
    marginVertical: 10,
  },
  summaryTotalDivider: {
    height: 2,
    backgroundColor: COLORS.lightGray,
    marginVertical: 12,
  },
  summaryTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTotalLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  summaryTotalAmount: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
  },
  checkoutButton: {
    backgroundColor: '#25D366',
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  checkoutButtonDisabled: {
    opacity: 0.6,
  },
  checkoutButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.white,
  },
});

export default CheckoutModal;
