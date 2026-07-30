import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

interface CategoryBannerProps {
  title: string;
  colors: [string, string];
  image?: ImageSourcePropType;
  imageUrl?: string;
  onPress?: () => void;
}

const CategoryBanner: React.FC<CategoryBannerProps> = ({ title, colors, image, imageUrl, onPress }) => {
  const Component = onPress ? TouchableOpacity : View;

  return (
    <Component onPress={onPress} activeOpacity={0.8} style={styles.container}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradient}
      >
        <Text style={styles.title}>{title}</Text>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="contain" />
        ) : image ? (
          <Image source={image} style={styles.image} resizeMode="contain" />
        ) : (
          <View style={styles.iconPlaceholder}>
            <Ionicons name="paw" size={40} color="rgba(255,255,255,0.5)" />
          </View>
        )}
      </LinearGradient>
    </Component>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  gradient: {
    borderRadius: 12,
    paddingLeft: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    minHeight: 70,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
  },
  image: {
    width: 80,
    height: '100%',
  },
  iconPlaceholder: {
    width: 80,
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default CategoryBanner;
