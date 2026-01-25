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
            color={star <= rating ? '#FFB800' : COLORS.gray}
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

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewUser}>
          {review.user.photo ? (
            <Image source={{ uri: review.user.photo }} style={styles.userPhoto} />
          ) : (
            <View style={styles.userPhotoPlaceholder}>
              <Ionicons name="person" size={20} color={COLORS.gray} />
            </View>
          )}
          <View>
            <Text style={styles.userName}>{review.user.name}</Text>
            <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
          </View>
        </View>
        <StarRating rating={review.rating} size={14} />
      </View>
      {review.comment && <Text style={styles.reviewComment}>{review.comment}</Text>}
      {isOwn && (
        <View style={styles.reviewActions}>
          <TouchableOpacity style={styles.reviewActionBtn} onPress={onEdit}>
            <Ionicons name="pencil-outline" size={16} color={COLORS.primary} />
            <Text style={styles.reviewActionText}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.reviewActionBtn} onPress={onDelete}>
            <Ionicons name="trash-outline" size={16} color={COLORS.error} />
            <Text style={[styles.reviewActionText, { color: COLORS.error }]}>Eliminar</Text>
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
            <Ionicons name="star" size={12} color="#FFB800" />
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

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={COLORS.primary} />
      </View>
    );
  }

  const reviewsToShow = showAllReviews
    ? reviewsData?.data || []
    : (reviewsData?.data || []).slice(0, 3);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Reseñas</Text>

      {/* Resumen de rating */}
      {reviewsData && reviewsData.total > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryLeft}>
            <Text style={styles.averageRating}>
              {reviewsData.averageRating.toFixed(1)}
            </Text>
            <StarRating rating={Math.round(reviewsData.averageRating)} size={20} />
            <Text style={styles.totalReviews}>{reviewsData.total} reseñas</Text>
          </View>
          <RatingDistribution
            distribution={reviewsData.ratingDistribution}
            total={reviewsData.total}
          />
        </View>
      )}

      {/* Botón para escribir reseña */}
      {canReview && !myReview && (
        <TouchableOpacity style={styles.writeReviewBtn} onPress={() => handleOpenModal()}>
          <Ionicons name="create-outline" size={20} color={COLORS.white} />
          <Text style={styles.writeReviewText}>Escribir una reseña</Text>
        </TouchableOpacity>
      )}

      {/* Lista de reseñas */}
      {reviewsData && reviewsData.total > 0 ? (
        <>
          {reviewsToShow.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              isOwn={review.user.id === user?.id}
              onEdit={() => handleOpenModal(review)}
              onDelete={() => handleDelete(review.id)}
            />
          ))}
          {reviewsData.total > 3 && (
            <TouchableOpacity
              style={styles.showMoreBtn}
              onPress={() => setShowAllReviews(!showAllReviews)}
            >
              <Text style={styles.showMoreText}>
                {showAllReviews ? 'Ver menos' : `Ver todas (${reviewsData.total})`}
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
        <View style={styles.noReviewsContainer}>
          <Ionicons name="chatbubble-outline" size={40} color={COLORS.gray} />
          <Text style={styles.noReviewsText}>Aún no hay reseñas</Text>
          {canReview && (
            <Text style={styles.noReviewsSubtext}>¡Sé el primero en dejar tu opinión!</Text>
          )}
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
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingReview ? 'Editar reseña' : 'Escribir reseña'}
              </Text>
              <TouchableOpacity onPress={handleCloseModal}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.ratingLabel}>¿Cómo calificarías esta tienda?</Text>
            <StarRating rating={rating} size={36} onPress={setRating} interactive />

            <Text style={styles.commentLabel}>Comentario (opcional)</Text>
            <TextInput
              style={styles.commentInput}
              placeholder="Cuéntanos tu experiencia..."
              placeholderTextColor={COLORS.placeholder}
              multiline
              numberOfLines={4}
              maxLength={500}
              value={comment}
              onChangeText={setComment}
            />
            <Text style={styles.charCount}>{comment.length}/500</Text>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.submitBtnText}>
                  {editingReview ? 'Actualizar' : 'Publicar'}
                </Text>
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
    marginTop: 24,
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  // Summary Card
  summaryCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    marginBottom: 16,
  },
  summaryLeft: {
    alignItems: 'center',
    paddingRight: 16,
    borderRightWidth: 1,
    borderRightColor: '#E0E0E0',
    marginRight: 16,
  },
  averageRating: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  totalReviews: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  // Distribution
  distributionContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  distributionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  distributionStars: {
    width: 12,
    fontSize: 12,
    color: COLORS.text,
    textAlign: 'right',
    marginRight: 4,
  },
  distributionBarContainer: {
    flex: 1,
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    marginHorizontal: 8,
  },
  distributionBar: {
    height: '100%',
    backgroundColor: '#FFB800',
    borderRadius: 3,
  },
  distributionCount: {
    width: 20,
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'right',
  },
  // Write Review Button
  writeReviewBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  writeReviewText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  // Review Card
  reviewCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reviewUser: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  userPhotoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  reviewDate: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  reviewComment: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 20,
  },
  reviewActions: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 16,
  },
  reviewActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewActionText: {
    fontSize: 14,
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
    paddingVertical: 12,
    gap: 4,
  },
  showMoreText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  // No Reviews
  noReviewsContainer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  noReviewsText: {
    fontSize: 16,
    color: COLORS.gray,
    marginTop: 12,
  },
  noReviewsSubtext: {
    fontSize: 14,
    color: COLORS.gray,
    marginTop: 4,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  ratingLabel: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  commentLabel: {
    fontSize: 14,
    color: COLORS.text,
    marginTop: 24,
    marginBottom: 8,
  },
  commentInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    height: 120,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'right',
    marginTop: 4,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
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
