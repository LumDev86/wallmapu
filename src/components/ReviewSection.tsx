import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { reviewService } from '../services/api';
import { Review, ReviewListResponse } from '../types/review.types';
import { useAuth } from '../context/AuthContext';

interface ReviewSectionProps {
  shopId: string;
  shopOwnerId?: string;
}

const StarRating: React.FC<{
  rating: number;
  size?: number;
  onPress?: (rating: number) => void;
  interactive?: boolean;
}> = ({ rating, size = 16, onPress, interactive = false }) => {
  return (
    <View style={styles.starContainer}>
      {[1, 2, 3, 4, 5].map((star) => (
        <TouchableOpacity
          key={star}
          onPress={() => interactive && onPress?.(star)}
          disabled={!interactive}
          activeOpacity={interactive ? 0.7 : 1}
        >
          <Ionicons
            name={star <= rating ? 'star' : 'star-outline'}
            size={size}
            color={star <= rating ? '#FFB800' : '#D1D5DB'}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
};

const ReviewCard: React.FC<{
  review: Review;
  isOwn: boolean;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ review, isOwn, onEdit, onDelete }) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-AR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getInitials = (name: string) => {
    const names = name.split(' ');
    if (names.length >= 2) {
      return `${names[0][0]}${names[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewUser}>
          {review.user.photo ? (
            <Image source={{ uri: review.user.photo }} style={styles.userPhoto} />
          ) : (
            <View style={styles.userPhotoPlaceholder}>
              <Text style={styles.userInitials}>{getInitials(review.user.name)}</Text>
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{review.user.name}</Text>
            <View style={styles.ratingDateRow}>
              <StarRating rating={review.rating} size={12} />
              <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
            </View>
          </View>
        </View>
        {isOwn && (
          <TouchableOpacity style={styles.moreBtn} onPress={onEdit}>
            <Ionicons name="ellipsis-vertical" size={18} color={COLORS.gray} />
          </TouchableOpacity>
        )}
      </View>
      {review.comment && <Text style={styles.reviewComment}>{review.comment}</Text>}
      {isOwn && (
        <View style={styles.reviewActions}>
          <TouchableOpacity style={styles.reviewActionBtn} onPress={onEdit}>
            <Ionicons name="pencil-outline" size={14} color={COLORS.primary} />
            <Text style={styles.reviewActionText}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.reviewActionBtn} onPress={onDelete}>
            <Ionicons name="trash-outline" size={14} color="#EF4444" />
            <Text style={[styles.reviewActionText, { color: '#EF4444' }]}>Eliminar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const RatingDistribution: React.FC<{
  distribution: { 1: number; 2: number; 3: number; 4: number; 5: number };
  total: number;
}> = ({ distribution, total }) => {
  return (
    <View style={styles.distributionContainer}>
      {[5, 4, 3, 2, 1].map((stars) => {
        const count = distribution[stars as 1 | 2 | 3 | 4 | 5];
        const percentage = total > 0 ? (count / total) * 100 : 0;
        return (
          <View key={stars} style={styles.distributionRow}>
            <Text style={styles.distributionStars}>{stars}</Text>
            <Ionicons name="star" size={10} color="#FFB800" />
            <View style={styles.distributionBarContainer}>
              <View style={[styles.distributionBar, { width: `${percentage}%` }]} />
            </View>
            <Text style={styles.distributionCount}>{count}</Text>
          </View>
        );
      })}
    </View>
  );
};

const ReviewSection: React.FC<ReviewSectionProps> = ({ shopId, shopOwnerId }) => {
  const { user } = useAuth();
  const [reviewsData, setReviewsData] = useState<ReviewListResponse | null>(null);
  const [myReview, setMyReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);

  const isShopOwner = user?.id === shopOwnerId;
  const canReview = user && !isShopOwner;

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const [reviews, myRev] = await Promise.all([
        reviewService.getByShop(shopId),
        user ? reviewService.getMyReview(shopId) : Promise.resolve(null),
      ]);
      setReviewsData(reviews);
      setMyReview(myRev);
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [shopId, user]);

  const handleOpenModal = (review?: Review) => {
    if (review) {
      setEditingReview(review);
      setRating(review.rating);
      setComment(review.comment || '');
    } else {
      setEditingReview(null);
      setRating(5);
      setComment('');
    }
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setEditingReview(null);
    setRating(5);
    setComment('');
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      if (editingReview) {
        await reviewService.update(editingReview.id, { rating, comment: comment.trim() || undefined });
        Alert.alert('Éxito', 'Tu reseña ha sido actualizada');
      } else {
        await reviewService.create({ shopId, rating, comment: comment.trim() || undefined });
        Alert.alert('Éxito', '¡Gracias por tu reseña!');
      }
      handleCloseModal();
      fetchReviews();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'No se pudo guardar la reseña');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (reviewId: string) => {
    Alert.alert(
      'Eliminar reseña',
      '¿Estás seguro de que quieres eliminar tu reseña?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await reviewService.delete(reviewId);
              Alert.alert('Éxito', 'Reseña eliminada');
              fetchReviews();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.message || 'No se pudo eliminar');
            }
          },
        },
      ]
    );
  };

  const getRatingLabel = (rating: number) => {
    if (rating >= 4.5) return 'Excelente';
    if (rating >= 4) return 'Muy bueno';
    if (rating >= 3) return 'Bueno';
    if (rating >= 2) return 'Regular';
    return 'Malo';
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="star" size={20} color="#FFB800" />
            <Text style={styles.sectionTitle}>Reseñas</Text>
          </View>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.loadingText}>Cargando reseñas...</Text>
        </View>
      </View>
    );
  }

  const reviewsToShow = showAllReviews
    ? reviewsData?.data || []
    : (reviewsData?.data || []).slice(0, 3);

  return (
    <View style={styles.container}>
      {/* Header de la sección */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Ionicons name="star" size={20} color="#FFB800" />
          <Text style={styles.sectionTitle}>Reseñas</Text>
          {reviewsData && reviewsData.total > 0 && (
            <View style={styles.reviewCountBadge}>
              <Text style={styles.reviewCountText}>{reviewsData.total}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Contenido principal */}
      {reviewsData && reviewsData.total > 0 ? (
        <>
          {/* Resumen de rating mejorado */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryMain}>
              <View style={styles.ratingCircle}>
                <Text style={styles.averageRating}>
                  {reviewsData.averageRating.toFixed(1)}
                </Text>
              </View>
              <View style={styles.summaryInfo}>
                <StarRating rating={Math.round(reviewsData.averageRating)} size={18} />
                <Text style={styles.ratingLabel}>
                  {getRatingLabel(reviewsData.averageRating)}
                </Text>
                <Text style={styles.totalReviews}>
                  Basado en {reviewsData.total} {reviewsData.total === 1 ? 'opinión' : 'opiniones'}
                </Text>
              </View>
            </View>
            <View style={styles.summaryDivider} />
            <RatingDistribution
              distribution={reviewsData.ratingDistribution}
              total={reviewsData.total}
            />
          </View>

          {/* Botón para escribir reseña */}
          {canReview && !myReview && (
            <TouchableOpacity style={styles.writeReviewBtn} onPress={() => handleOpenModal()}>
              <View style={styles.writeReviewIcon}>
                <Ionicons name="create" size={18} color={COLORS.primary} />
              </View>
              <View style={styles.writeReviewContent}>
                <Text style={styles.writeReviewTitle}>Comparte tu experiencia</Text>
                <Text style={styles.writeReviewSubtitle}>Tu opinión ayuda a otros usuarios</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
            </TouchableOpacity>
          )}

          {/* Lista de reseñas */}
          <View style={styles.reviewsList}>
            {reviewsToShow.map((review, index) => (
              <ReviewCard
                key={review.id}
                review={review}
                isOwn={review.user.id === user?.id}
                onEdit={() => handleOpenModal(review)}
                onDelete={() => handleDelete(review.id)}
              />
            ))}
          </View>

          {reviewsData.total > 3 && (
            <TouchableOpacity
              style={styles.showMoreBtn}
              onPress={() => setShowAllReviews(!showAllReviews)}
            >
              <Text style={styles.showMoreText}>
                {showAllReviews ? 'Mostrar menos' : `Ver todas las reseñas (${reviewsData.total})`}
              </Text>
              <Ionicons
                name={showAllReviews ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={COLORS.primary}
              />
            </TouchableOpacity>
          )}
        </>
      ) : (
        /* Estado vacío mejorado */
        <View style={styles.emptyStateCard}>
          <View style={styles.emptyStateIconContainer}>
            <View style={styles.emptyStateIconBg}>
              <Ionicons name="chatbubbles" size={32} color={COLORS.primary} />
            </View>
            <View style={styles.emptyStateStars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons key={star} name="star" size={14} color="#FFB800" style={{ opacity: 0.3 + star * 0.14 }} />
              ))}
            </View>
          </View>
          <Text style={styles.emptyStateTitle}>Sin reseñas todavía</Text>
          <Text style={styles.emptyStateSubtitle}>
            Esta tienda aún no tiene opiniones de clientes
          </Text>

          {canReview ? (
            <View style={styles.emptyStateCTA}>
              <Text style={styles.emptyStateCTAText}>
                ¿Ya compraste aquí? Comparte tu experiencia
              </Text>
              <TouchableOpacity style={styles.emptyStateButton} onPress={() => handleOpenModal()}>
                <Ionicons name="star" size={18} color="#fff" />
                <Text style={styles.emptyStateButtonText}>Escribir la primera reseña</Text>
              </TouchableOpacity>
            </View>
          ) : !user ? (
            <View style={styles.emptyStateHint}>
              <Ionicons name="information-circle-outline" size={16} color={COLORS.gray} />
              <Text style={styles.emptyStateHintText}>
                Inicia sesión para dejar una reseña
              </Text>
            </View>
          ) : null}
        </View>
      )}

      {/* Modal para escribir/editar reseña */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingReview ? 'Editar reseña' : 'Tu opinión importa'}
              </Text>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={handleCloseModal}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.ratingSection}>
              <Text style={styles.ratingQuestion}>¿Cómo calificarías esta tienda?</Text>
              <View style={styles.ratingSelector}>
                <StarRating rating={rating} size={40} onPress={setRating} interactive />
              </View>
              <Text style={styles.ratingSelectedLabel}>{getRatingLabel(rating)}</Text>
            </View>

            <View style={styles.commentSection}>
              <Text style={styles.commentLabel}>Cuéntanos más (opcional)</Text>
              <TextInput
                style={styles.commentInput}
                placeholder="¿Qué te gustó? ¿Qué podría mejorar?"
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={4}
                maxLength={500}
                value={comment}
                onChangeText={setComment}
              />
              <Text style={styles.charCount}>{comment.length}/500</Text>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Ionicons name={editingReview ? 'checkmark' : 'send'} size={20} color="#fff" />
                  <Text style={styles.submitBtnText}>
                    {editingReview ? 'Guardar cambios' : 'Publicar reseña'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
  },
  // Section Header
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  reviewCountBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 4,
  },
  reviewCountText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  // Loading
  loadingContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray,
  },
  // Summary Card
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ratingCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  averageRating: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#B45309',
  },
  summaryInfo: {
    flex: 1,
  },
  ratingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 4,
  },
  totalReviews: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 16,
  },
  // Distribution
  distributionContainer: {
    gap: 6,
  },
  distributionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distributionStars: {
    width: 14,
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.text,
    textAlign: 'right',
    marginRight: 4,
  },
  distributionBarContainer: {
    flex: 1,
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  distributionBar: {
    height: '100%',
    backgroundColor: '#FFB800',
    borderRadius: 4,
  },
  distributionCount: {
    width: 24,
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'right',
  },
  // Write Review Button (when reviews exist)
  writeReviewBtn: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },
  writeReviewIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  writeReviewContent: {
    flex: 1,
  },
  writeReviewTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  writeReviewSubtitle: {
    fontSize: 13,
    color: COLORS.gray,
    marginTop: 2,
  },
  // Reviews List
  reviewsList: {
    gap: 12,
  },
  // Review Card
  reviewCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reviewUser: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userPhoto: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  userPhotoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  userInitials: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  ratingDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  reviewDate: {
    fontSize: 12,
    color: COLORS.gray,
  },
  moreBtn: {
    padding: 4,
  },
  reviewComment: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 21,
    marginTop: 12,
  },
  reviewActions: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 20,
  },
  reviewActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reviewActionText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '500',
  },
  // Star Container
  starContainer: {
    flexDirection: 'row',
    gap: 2,
  },
  // Show More
  showMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 8,
    gap: 6,
  },
  showMoreText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  // Empty State
  emptyStateCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyStateIconContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyStateIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyStateStars: {
    flexDirection: 'row',
    gap: 4,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyStateCTA: {
    marginTop: 24,
    alignItems: 'center',
    width: '100%',
  },
  emptyStateCTAText: {
    fontSize: 13,
    color: COLORS.gray,
    marginBottom: 12,
  },
  emptyStateButton: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
    width: '100%',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  emptyStateButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyStateHint: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    gap: 6,
  },
  emptyStateHintText: {
    fontSize: 13,
    color: COLORS.gray,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingTop: 12,
    maxHeight: '85%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ratingSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  ratingQuestion: {
    fontSize: 15,
    color: COLORS.gray,
    marginBottom: 16,
  },
  ratingSelector: {
    paddingVertical: 8,
  },
  ratingSelectedLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#B45309',
    marginTop: 12,
  },
  commentSection: {
    marginBottom: 24,
  },
  commentLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 10,
  },
  commentInput: {
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 16,
    fontSize: 15,
    color: COLORS.text,
    height: 120,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  charCount: {
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'right',
    marginTop: 6,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ReviewSection;
