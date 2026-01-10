import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface CategoryBannerProps {
  title: string;
  colors: [string, string];
  image: ImageSourcePropType;
  onPress?: () => void;
}

const CategoryBanner: React.FC<CategoryBannerProps> = ({ title, colors, image, onPress }) => {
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
        <Image source={image} style={styles.image} resizeMode="contain" />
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
});

export default CategoryBanner;
