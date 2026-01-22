import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { bannerService } from '../services/api';
import { Banner, BannerStatus } from '../types/banner.types';

const statusLabels: Record<BannerStatus, string> = {
  [BannerStatus.PENDING_REVIEW]: 'Pendiente de revisión',
  [BannerStatus.ACTIVE]: 'Activo',
  [BannerStatus.REJECTED]: 'Rechazado',
  [BannerStatus.INACTIVE]: 'Inactivo',
};

const statusColors: Record<BannerStatus, string> = {
  [BannerStatus.PENDING_REVIEW]: '#F59E0B',
  [BannerStatus.ACTIVE]: '#10B981',
  [BannerStatus.REJECTED]: '#EF4444',
  [BannerStatus.INACTIVE]: '#6B7280',
};

export default function RequestBannerScreen() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [existingBanner, setExistingBanner] = useState<Banner | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requestMessage, setRequestMessage] = useState('');

  // Form errors
  const [errors, setErrors] = useState<{ title?: string }>({});

  const fetchExistingBanner = useCallback(async () => {
    try {
      setLoading(true);
      const banner = await bannerService.getMyRequest();
      setExistingBanner(banner);
    } catch (error) {
      console.error('Error fetching banner request:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar banner existente cada vez que la pantalla gana foco
  useFocusEffect(
    useCallback(() => {
      fetchExistingBanner();
    }, [fetchExistingBanner])
  );

  const validateForm = (): boolean => {
    const newErrors: { title?: string } = {};

    if (!title.trim()) {
      newErrors.title = 'El título es requerido';
    } else if (title.trim().length < 3) {
      newErrors.title = 'El título debe tener al menos 3 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const result = await bannerService.requestBanner({
        title: title.trim(),
        description: description.trim() || undefined,
        requestMessage: requestMessage.trim() || undefined,
      });

      Alert.alert(
        'Solicitud enviada',
        'Tu solicitud de banner ha sido enviada. Un administrador la revisará pronto.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.response?.data?.message || 'No se pudo enviar la solicitud. Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderExistingBanner = () => {
    if (!existingBanner) return null;

    return (
      <View style={styles.existingBannerContainer}>
        <View style={styles.existingBannerHeader}>
          <Ionicons
            name={
              existingBanner.status === BannerStatus.ACTIVE
                ? 'checkmark-circle'
                : existingBanner.status === BannerStatus.REJECTED
                ? 'close-circle'
                : 'time'
            }
            size={48}
            color={statusColors[existingBanner.status]}
          />
          <Text style={styles.existingBannerTitle}>
            {existingBanner.status === BannerStatus.PENDING_REVIEW
              ? 'Solicitud en revisión'
              : existingBanner.status === BannerStatus.ACTIVE
              ? 'Tu banner está activo'
              : existingBanner.status === BannerStatus.REJECTED
              ? 'Solicitud rechazada'
              : 'Banner inactivo'}
          </Text>
        </View>

        <View style={styles.bannerDetails}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Título:</Text>
            <Text style={styles.detailValue}>{existingBanner.title}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Estado:</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColors[existingBanner.status] + '20' },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: statusColors[existingBanner.status] },
                ]}
              >
                {statusLabels[existingBanner.status]}
              </Text>
            </View>
          </View>

          {existingBanner.description && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Descripción:</Text>
              <Text style={styles.detailValue}>{existingBanner.description}</Text>
            </View>
          )}

          {existingBanner.rejectedReason && (
            <View style={styles.rejectedReasonContainer}>
              <Ionicons name="information-circle" size={20} color={COLORS.error} />
              <Text style={styles.rejectedReasonText}>
                Motivo del rechazo: {existingBanner.rejectedReason}
              </Text>
            </View>
          )}
        </View>

        {existingBanner.status === BannerStatus.REJECTED && (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => setExistingBanner(null)}
          >
            <Ionicons name="refresh" size={20} color={COLORS.white} />
            <Text style={styles.retryButtonText}>Solicitar nuevamente</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderForm = () => {
    return (
      <View style={styles.formContainer}>
        <Text style={styles.formTitle}>Solicitar Banner Publicitario</Text>
        <Text style={styles.formSubtitle}>
          Completa el formulario para solicitar un banner que aparecerá en el Home de la app.
          Un administrador revisará tu solicitud y subirá la imagen.
        </Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Título del banner *</Text>
          <TextInput
            style={[styles.input, errors.title && styles.inputError]}
            value={title}
            onChangeText={setTitle}
            placeholder="Ej: Ofertas de Verano"
            placeholderTextColor={COLORS.placeholder}
            maxLength={100}
          />
          {errors.title && <Text style={styles.errorText}>{errors.title}</Text>}
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Descripción (opcional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe brevemente qué quieres promocionar"
            placeholderTextColor={COLORS.placeholder}
            multiline
            numberOfLines={3}
            maxLength={500}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Mensaje para el administrador (opcional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={requestMessage}
            onChangeText={setRequestMessage}
            placeholder="Ej: Me gustaría colores vibrantes y una foto de mi tienda"
            placeholderTextColor={COLORS.placeholder}
            multiline
            numberOfLines={4}
            maxLength={1000}
          />
        </View>

        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <>
              <Ionicons name="send" size={20} color={COLORS.white} />
              <Text style={styles.submitButtonText}>Enviar solicitud</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Banner Publicitario</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  // Si existe un banner pendiente o activo, mostrar el estado
  const showExisting =
    existingBanner &&
    (existingBanner.status === BannerStatus.PENDING_REVIEW ||
      existingBanner.status === BannerStatus.ACTIVE);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Banner Publicitario</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {showExisting ? renderExistingBanner() : renderForm()}

        {/* Si fue rechazado, mostrar el banner rechazado Y el formulario */}
        {existingBanner?.status === BannerStatus.REJECTED && existingBanner && (
          <>
            {renderExistingBanner()}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  formContainer: {
    backgroundColor: COLORS.white,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 24,
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  inputError: {
    borderColor: COLORS.error,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 4,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  existingBannerContainer: {
    backgroundColor: COLORS.lightGray,
    borderRadius: 16,
    padding: 20,
  },
  existingBannerHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  existingBannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 12,
    textAlign: 'center',
  },
  bannerDetails: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
  },
  detailRow: {
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 12,
    color: COLORS.gray,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 16,
    color: COLORS.text,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  rejectedReasonContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.error + '10',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  rejectedReasonText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.error,
    lineHeight: 20,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
});
