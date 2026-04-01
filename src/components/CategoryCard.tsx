import React from 'react';
import { TouchableOpacity, Text, Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Category } from '../types/product.types';
import { COLORS } from '../constants/colors';

const isImageUrl = (value?: string | null): boolean =>
  !!value && (value.startsWith('http') || value.startsWith('/'));

interface CategoryCardProps {
  category: Category;
  onPress: () => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category, onPress }) => {
  const imageUri = category.image || (isImageUrl(category.icon) ? category.icon : null);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.icon} />
      ) : (
        <Ionicons name="grid-outline" size={20} color={COLORS.primary} style={styles.ionicon} />
      )}
      <Text style={styles.name}>{category.name}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: '#fff',
    marginRight: 12,
  },
  icon: {
    width: 24,
    height: 24,
    marginRight: 8,
    borderRadius: 4,
  },
  ionicon: {
    marginRight: 8,
  },
  name: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
});
