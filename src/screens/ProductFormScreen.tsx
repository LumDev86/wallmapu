import React, { useEffect, useState } from 'react';
import { MainStackNavigationProp } from '../types/navigation.types';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { productService, categoryService } from '../services/api';
import { Category, ImageFile } from '../types/product.types';
import { COLORS } from '../constants/colors';

const { width } = Dimensions.get('window');

interface ProductFormScreenProps {
  navigation: MainStackNavigationProp<any>;
  route: {
    params: {
      shopId?: string;
      productId?: string;
    };
  };
}

interface FormData {
  name: string;
  description: string;
  priceRetail: string;
  priceWholesale: string;
  stock: string;
  sku: string;
  barcode: string;
  brand: string;
  categoryId: string;
  parentCategoryId: string;
  subcategoryId: string;
}

interface FormErrors {
  name?: string;
  priceRetail?: string;
  stock?: string;
  categoryId?: string;
}

const ProductFormScreen: React.FC<ProductFormScreenProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { shopId, productId } = route.params || {};

  // Determinar si estamos en modo edición o creación
  const isEditMode = !!productId;

  // States
  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showSubcategoryPicker, setShowSubcategoryPicker] = useState(false);

  // Para modo edición
  const [currentShopId, setCurrentShopId] = useState<string | undefined>(shopId);

  // Form data
  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    priceRetail: '',
    priceWholesale: '',
    stock: '',
    sku: '',
    barcode: '',
    brand: '',
    categoryId: '',
    parentCategoryId: '',
    subcategoryId: '',
  });

  // Images
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<ImagePicker.ImagePickerAsset[]>([]);

  // Errors
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    requestMediaLibraryPermissions();
    fetchCategories();
    if (isEditMode) {
      fetchProduct();
    }
  }, []);

  const requestMediaLibraryPermissions = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permisos necesarios',
          'Necesitamos permisos para acceder a tus fotos.'
        );
      }
    }
  };

  const fetchCategories = async () => {
    try {
      setCategoriesLoading(true);
      const response = await categoryService.getAll();
      setCategories(response.categories || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
      Alert.alert('Error', 'No se pudieron cargar las categorías');
    } finally {
      setCategoriesLoading(false);
    }
  };

  const fetchProduct = async () => {
    if (!productId) return;

    try {
      setLoading(true);
      const product = await productService.getById(productId);

      setCurrentShopId(product.shopId);

      // Determinar categoría y subcategoría
      let parentCategoryId = '';
      let subcategoryId = '';
      const productCategoryId = product.categoryId;

      const isMainCategory = categories.find((cat) => cat.id === productCategoryId);

      if (isMainCategory) {
        parentCategoryId = productCategoryId;
      } else {
        for (const cat of categories) {
          if (cat.subcategories) {
            const foundSub = cat.subcategories.find((sub) => sub.id === productCategoryId);
            if (foundSub) {
              parentCategoryId = cat.id;
              subcategoryId = productCategoryId;
              break;
            }
          }
        }
      }

      setFormData({
        name: product.name,
        description: product.description || '',
        priceRetail: product.priceRetail?.toString() || '',
        priceWholesale: product.priceWholesale?.toString() || '',
        stock: product.stock?.toString() || '',
        sku: product.sku || '',
        barcode: product.barcode || '',
        brand: product.brand || '',
        categoryId: product.categoryId,
        parentCategoryId,
        subcategoryId,
      });

      setExistingImages(product.images || []);
    } catch (error: any) {
      console.error('Error fetching product:', error);
      Alert.alert('Error', 'No se pudo cargar el producto');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  // Volver a buscar categorías cuando se carguen para mapear correctamente
  useEffect(() => {
    if (isEditMode && categories.length > 0 && formData.categoryId && !formData.parentCategoryId) {
      const productCategoryId = formData.categoryId;

      const isMainCategory = categories.find((cat) => cat.id === productCategoryId);

      if (isMainCategory) {
        setFormData(prev => ({ ...prev, parentCategoryId: productCategoryId }));
      } else {
        for (const cat of categories) {
          if (cat.subcategories) {
            const foundSub = cat.subcategories.find((sub) => sub.id === productCategoryId);
            if (foundSub) {
              setFormData(prev => ({
                ...prev,
                parentCategoryId: cat.id,
                subcategoryId: productCategoryId
              }));
              break;
            }
          }
        }
      }
    }
  }, [categories, formData.categoryId]);

  const pickImages = async () => {
    try {
      const totalImages = existingImages.length + newImages.length;
      if (totalImages >= 5) {
        Alert.alert('Límite alcanzado', 'Solo puedes tener máximo 5 imágenes');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: 5 - totalImages,
        quality: 0.8,
      });

      if (!result.canceled) {
        setNewImages([...newImages, ...result.assets]);
      }
    } catch (error) {
      console.error('Error picking images:', error);
      Alert.alert('Error', 'No se pudieron seleccionar las imágenes');
    }
  };

  const removeExistingImage = (index: number) => {
    Alert.alert(
      'Eliminar imagen',
      '¿Estás seguro de que deseas eliminar esta imagen?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setExistingImages(existingImages.filter((_, i) => i !== index));
          },
        },
      ]
    );
  };

  const removeNewImage = (index: number) => {
    setNewImages(newImages.filter((_, i) => i !== index));
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field as keyof FormErrors]) {
      setErrors({ ...errors, [field]: undefined });
    }
  };

  const formatCurrency = (value: string): string => {
    return value.replace(/[^\d.]/g, '');
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    }

    if (!formData.priceRetail.trim()) {
      newErrors.priceRetail = 'El precio minorista es requerido';
    } else if (isNaN(parseFloat(formData.priceRetail)) || parseFloat(formData.priceRetail) <= 0) {
      newErrors.priceRetail = 'Ingrese un precio válido';
    }

    if (!formData.stock.trim()) {
      newErrors.stock = 'El stock es requerido';
    } else if (isNaN(parseInt(formData.stock)) || parseInt(formData.stock) < 0) {
      newErrors.stock = 'Ingrese un stock válido';
    }

    if (!formData.categoryId) {
      newErrors.categoryId = 'La categoría es requerida';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Error', 'Por favor complete todos los campos requeridos');
      return;
    }

    try {
      setSubmitting(true);

      const imageFiles: ImageFile[] = newImages.map((img, index) => ({
        uri: img.uri,
        type: img.type || 'image/jpeg',
        name: img.fileName || `product_${index}.jpg`,
      }));

      const productData = {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        priceRetail: parseFloat(formData.priceRetail),
        priceWholesale: formData.priceWholesale ? parseFloat(formData.priceWholesale) : undefined,
        stock: parseInt(formData.stock),
        sku: formData.sku.trim() || undefined,
        barcode: formData.barcode.trim() || undefined,
        brand: formData.brand.trim() || undefined,
        categoryId: formData.categoryId,
        images: imageFiles.length > 0 ? imageFiles : undefined,
      };

      if (isEditMode && productId) {
        // Actualizar producto
        await productService.update(productId, productData, currentShopId);
        Alert.alert('Éxito', 'Producto actualizado correctamente', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else if (shopId) {
        // Crear producto
        const newProduct = await productService.create(shopId, productData);
        const createdProductId = newProduct.id;

        if (!createdProductId) {
          Alert.alert('Éxito', 'Producto creado exitosamente', [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]);
          return;
        }

        Alert.alert('Éxito', 'Producto creado exitosamente', [
          {
            text: 'Ver Producto',
            onPress: () => navigation.replace('ProductDetail', { productId: createdProductId }),
          },
          { text: 'Volver', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error: any) {
      console.error('Error saving product:', error);
      const errorMessage = error.response?.data?.message || 'No se pudo guardar el producto';
      Alert.alert('Error', errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!productId) return;

    Alert.alert(
      'Eliminar Producto',
      '¿Estás seguro de que deseas eliminar este producto? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await productService.delete(productId);
              Alert.alert('Éxito', 'Producto eliminado correctamente', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (error: any) {
              console.error('Error deleting product:', error);
              const errorMessage = error.response?.data?.message || 'No se pudo eliminar el producto';
              Alert.alert('Error', errorMessage);
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const getCategoryName = (categoryId: string): string => {
    const category = categories.find((c) => c.id === categoryId);
    return category ? category.name : 'Seleccionar categoría';
  };

  const getSubcategoryName = (subcategoryId: string): string => {
    const parentCategory = categories.find((c) => c.id === formData.parentCategoryId);
    if (parentCategory && parentCategory.subcategories) {
      const subcategory = parentCategory.subcategories.find((s) => s.id === subcategoryId);
      return subcategory ? subcategory.name : 'Seleccionar subcategoría';
    }
    return 'Seleccionar subcategoría';
  };

  const getSelectedSubcategories = (): Category[] => {
    const parentCategory = categories.find((c) => c.id === formData.parentCategoryId);
    return parentCategory?.subcategories || [];
  };

  const handleCategorySelect = (categoryId: string) => {
    const category = categories.find((c) => c.id === categoryId);
    const hasSubcategories = category?.subcategories && category.subcategories.length > 0;

    setFormData((prev) => ({
      ...prev,
      parentCategoryId: categoryId,
      subcategoryId: '',
      categoryId: hasSubcategories ? '' : categoryId,
    }));
    setShowCategoryPicker(false);

    if (errors.categoryId) {
      setErrors((prev) => ({ ...prev, categoryId: undefined }));
    }
  };

  const handleSubcategorySelect = (subcategoryId: string) => {
    setFormData((prev) => ({
      ...prev,
      subcategoryId: subcategoryId,
      categoryId: subcategoryId,
    }));
    setShowSubcategoryPicker(false);

    if (errors.categoryId) {
      setErrors((prev) => ({ ...prev, categoryId: undefined }));
    }
  };

  const renderCategoryPicker = () => {
    if (!showCategoryPicker) return null;

    return (
      <View style={styles.pickerOverlay}>
        <View style={[styles.pickerContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Seleccionar Categoría</Text>
            <TouchableOpacity onPress={() => setShowCategoryPicker(false)}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.pickerItem,
                  formData.parentCategoryId === category.id && styles.pickerItemSelected,
                ]}
                onPress={() => handleCategorySelect(category.id)}
              >
                <View style={styles.pickerItemContent}>
                  <Text
                    style={[
                      styles.pickerItemText,
                      formData.parentCategoryId === category.id && styles.pickerItemTextSelected,
                    ]}
                  >
                    {category.name}
                  </Text>
                  {category.subcategories && category.subcategories.length > 0 && (
                    <Text style={styles.subcategoryCount}>
                      {category.subcategories.length} subcategorías
                    </Text>
                  )}
                </View>
                {formData.parentCategoryId === category.id && (
                  <Ionicons name="checkmark" size={20} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    );
  };

  const renderSubcategoryPicker = () => {
    if (!showSubcategoryPicker) return null;

    const subcategories = getSelectedSubcategories();

    return (
      <View style={styles.pickerOverlay}>
        <View style={[styles.pickerContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>Seleccionar Subcategoría</Text>
            <TouchableOpacity onPress={() => setShowSubcategoryPicker(false)}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
            {subcategories.map((subcategory) => (
              <TouchableOpacity
                key={subcategory.id}
                style={[
                  styles.pickerItem,
                  formData.subcategoryId === subcategory.id && styles.pickerItemSelected,
                ]}
                onPress={() => handleSubcategorySelect(subcategory.id)}
              >
                <Text
                  style={[
                    styles.pickerItemText,
                    formData.subcategoryId === subcategory.id && styles.pickerItemTextSelected,
                  ]}
                >
                  {subcategory.name}
                </Text>
                {formData.subcategoryId === subcategory.id && (
                  <Ionicons name="checkmark" size={20} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Cargando producto...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          disabled={submitting || deleting}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isEditMode ? 'Editar Producto' : 'Agregar Producto'}
        </Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Images Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Imágenes del Producto</Text>
          <Text style={styles.sectionSubtitle}>Máximo 5 imágenes</Text>

          <View style={styles.imageGrid}>
            {/* Existing images (solo en modo edición) */}
            {existingImages.map((imageUrl, index) => (
              <View key={`existing-${index}`} style={styles.imagePreview}>
                <Image source={{ uri: imageUrl }} style={styles.imagePreviewImg} />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => removeExistingImage(index)}
                >
                  <Ionicons name="close-circle" size={24} color={COLORS.error} />
                </TouchableOpacity>
              </View>
            ))}

            {/* New images */}
            {newImages.map((image, index) => (
              <View key={`new-${index}`} style={styles.imagePreview}>
                <Image source={{ uri: image.uri }} style={styles.imagePreviewImg} />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => removeNewImage(index)}
                >
                  <Ionicons name="close-circle" size={24} color={COLORS.error} />
                </TouchableOpacity>
              </View>
            ))}

            {/* Add image button */}
            {existingImages.length + newImages.length < 5 && (
              <TouchableOpacity style={styles.addImageButton} onPress={pickImages}>
                <Ionicons name="camera-outline" size={32} color={COLORS.primary} />
                <Text style={styles.addImageText}>Agregar</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Basic Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información Básica</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>
              Nombre del Producto <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, errors.name && styles.inputError]}
              placeholder="Ej: Alimento para perros"
              placeholderTextColor={COLORS.placeholder}
              value={formData.name}
              onChangeText={(value) => handleInputChange('name', value)}
            />
            {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Descripción</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe tu producto..."
              placeholderTextColor={COLORS.placeholder}
              value={formData.description}
              onChangeText={(value) => handleInputChange('description', value)}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Marca</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: Royal Canin"
              placeholderTextColor={COLORS.placeholder}
              value={formData.brand}
              onChangeText={(value) => handleInputChange('brand', value)}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>
              Categoría <Text style={styles.required}>*</Text>
            </Text>
            <TouchableOpacity
              style={[styles.pickerButton, errors.categoryId && !formData.parentCategoryId && styles.inputError]}
              onPress={() => setShowCategoryPicker(true)}
              disabled={categoriesLoading}
            >
              <Text
                style={[
                  styles.pickerButtonText,
                  !formData.parentCategoryId && styles.pickerButtonPlaceholder,
                ]}
              >
                {categoriesLoading ? 'Cargando...' : getCategoryName(formData.parentCategoryId)}
              </Text>
              <Ionicons name="chevron-down" size={20} color={COLORS.gray} />
            </TouchableOpacity>
          </View>

          {/* Subcategory Picker */}
          {formData.parentCategoryId && getSelectedSubcategories().length > 0 && (
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                Subcategoría <Text style={styles.required}>*</Text>
              </Text>
              <TouchableOpacity
                style={[styles.pickerButton, errors.categoryId && !formData.subcategoryId && styles.inputError]}
                onPress={() => setShowSubcategoryPicker(true)}
              >
                <Text
                  style={[
                    styles.pickerButtonText,
                    !formData.subcategoryId && styles.pickerButtonPlaceholder,
                  ]}
                >
                  {getSubcategoryName(formData.subcategoryId)}
                </Text>
                <Ionicons name="chevron-down" size={20} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
          )}
          {errors.categoryId && <Text style={styles.errorText}>{errors.categoryId}</Text>}
        </View>

        {/* Pricing & Stock */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Precios e Inventario</Text>

          <View style={styles.row}>
            <View style={[styles.inputContainer, styles.halfWidth]}>
              <Text style={styles.label}>
                Precio Minorista <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.priceInputContainer}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                  style={[styles.priceInput, errors.priceRetail && styles.inputError]}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.placeholder}
                  value={formData.priceRetail}
                  onChangeText={(value) => handleInputChange('priceRetail', formatCurrency(value))}
                  keyboardType="numeric"
                />
              </View>
              {errors.priceRetail && <Text style={styles.errorText}>{errors.priceRetail}</Text>}
            </View>

            <View style={[styles.inputContainer, styles.halfWidth]}>
              <Text style={styles.label}>Precio Mayorista</Text>
              <View style={styles.priceInputContainer}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                  style={styles.priceInput}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.placeholder}
                  value={formData.priceWholesale}
                  onChangeText={(value) => handleInputChange('priceWholesale', formatCurrency(value))}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>
              Stock Disponible <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, errors.stock && styles.inputError]}
              placeholder="0"
              placeholderTextColor={COLORS.placeholder}
              value={formData.stock}
              onChangeText={(value) => handleInputChange('stock', value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
            />
            {errors.stock && <Text style={styles.errorText}>{errors.stock}</Text>}
          </View>
        </View>

        {/* Additional Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información Adicional</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>SKU (Código Interno)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: PRD-001"
              placeholderTextColor={COLORS.placeholder}
              value={formData.sku}
              onChangeText={(value) => handleInputChange('sku', value)}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Código de Barras</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: 7891234567890"
              placeholderTextColor={COLORS.placeholder}
              value={formData.barcode}
              onChangeText={(value) => handleInputChange('barcode', value)}
              keyboardType="number-pad"
            />
          </View>
        </View>

        {/* Delete Button (solo en modo edición) */}
        {isEditMode && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDelete}
              disabled={submitting || deleting}
            >
              {deleting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Ionicons name="trash-outline" size={20} color={COLORS.white} />
                  <Text style={styles.deleteButtonText}>Eliminar Producto</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.bottomPadding, { paddingBottom: Math.max(insets.bottom, 20) + 24 }]} />
      </ScrollView>

      {/* Submit Button */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) + 24 }]}>
        <TouchableOpacity
          style={[styles.submitButton, (submitting || deleting) && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={submitting || deleting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.white} />
              <Text style={styles.submitButtonText}>
                {isEditMode ? 'Guardar Cambios' : 'Crear Producto'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Category Picker Modal */}
      {renderCategoryPicker()}

      {/* Subcategory Picker Modal */}
      {renderSubcategoryPicker()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.gray,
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
  scrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 16,
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  imagePreview: {
    width: (width - 64) / 2,
    height: (width - 64) / 2,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  imagePreviewImg: {
    width: '100%',
    height: '100%',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.white,
    borderRadius: 12,
  },
  addImageButton: {
    width: (width - 64) / 2,
    height: (width - 64) / 2,
    borderRadius: 12,
    backgroundColor: COLORS.lightGray,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  addImageText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  required: {
    color: COLORS.error,
  },
  input: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputError: {
    borderColor: COLORS.error,
  },
  textArea: {
    height: 100,
    paddingTop: 14,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.error,
    marginTop: 4,
  },
  pickerButton: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pickerButtonText: {
    fontSize: 16,
    color: COLORS.text,
  },
  pickerButtonPlaceholder: {
    color: COLORS.placeholder,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginRight: 8,
  },
  priceInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: COLORS.text,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.error,
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.gray,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  bottomPadding: {
    height: 60,
  },
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerContainer: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  pickerScroll: {
    maxHeight: 400,
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  pickerItemSelected: {
    backgroundColor: '#F0F9F5',
  },
  pickerItemText: {
    fontSize: 16,
    color: COLORS.text,
  },
  pickerItemTextSelected: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  pickerItemContent: {
    flex: 1,
  },
  subcategoryCount: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
});

export default ProductFormScreen;
