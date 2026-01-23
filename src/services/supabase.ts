/**
 * Supabase Storage Service para CRM
 * Sube imágenes a Supabase Storage
 */

const SUPABASE_URL = 'https://gdfiblfkfegyqbtvcewa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkZmlibGZrZmVneXFidHZjZXdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI4ODE1MDYsImV4cCI6MjA3ODQ1NzUwNn0.8aMQCQARtOqXPv9ON7jD3RR8Efo5HWDCI0TmXkE5XTU';
const BUCKET_NAME = 'Wall-MapuApi';

/**
 * Sube una imagen de banner a Supabase Storage
 * @param file - Archivo de imagen
 * @param shopId - ID de la tienda
 * @returns URL pública de la imagen
 */
export const uploadBannerImage = async (file: File, shopId: string): Promise<string> => {
  const timestamp = Date.now();
  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const storagePath = `banners/${shopId}/banner_${timestamp}.${extension}`;

  // Build Supabase Storage API URL
  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${storagePath}`;

  // Upload to Supabase
  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'apikey': SUPABASE_ANON_KEY,
      'Content-Type': file.type,
      'x-upsert': 'true',
    },
    body: file,
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Error uploading to Supabase:', errorText);
    throw new Error(`Error al subir imagen: ${response.status}`);
  }

  // Build public URL
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${storagePath}`;
  return publicUrl;
};

/**
 * Elimina una imagen de Supabase Storage
 * @param publicUrl - URL pública de la imagen
 */
export const deleteBannerImage = async (publicUrl: string): Promise<void> => {
  const pathMatch = publicUrl.match(new RegExp(`${BUCKET_NAME}/(.+)$`));
  if (!pathMatch) {
    console.warn('Invalid image URL');
    return;
  }

  const path = pathMatch[1];
  const deleteUrl = `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${path}`;

  const response = await fetch(deleteUrl, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'apikey': SUPABASE_ANON_KEY,
    },
  });

  if (!response.ok) {
    console.error('Error deleting image:', await response.text());
  }
};

/**
 * Sube una imagen de categoría a Supabase Storage
 * @param file - Archivo de imagen
 * @param categoryName - Nombre de la categoría (para generar el path)
 * @returns URL pública de la imagen
 */
export const uploadCategoryImage = async (file: File, categoryName: string): Promise<string> => {
  const timestamp = Date.now();
  const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeName = categoryName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const storagePath = `categories/${safeName}_${timestamp}.${extension}`;

  // Build Supabase Storage API URL
  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${storagePath}`;

  // Upload to Supabase
  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'apikey': SUPABASE_ANON_KEY,
      'Content-Type': file.type,
      'x-upsert': 'true',
    },
    body: file,
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Error uploading to Supabase:', errorText);
    throw new Error(`Error al subir imagen: ${response.status}`);
  }

  // Build public URL
  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${storagePath}`;
  return publicUrl;
};

export default {
  uploadBannerImage,
  deleteBannerImage,
  uploadCategoryImage,
};
