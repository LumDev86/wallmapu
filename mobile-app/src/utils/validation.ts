/**
 * Utilidades para validación de datos
 */

/**
 * Valida un email
 */
export const isValidEmail = (email: string): boolean => {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

/**
 * Valida un número de teléfono argentino
 */
export const isValidPhone = (phone: string): boolean => {
  if (!phone) return false;
  // Remover espacios y guiones
  const cleaned = phone.replace(/[\s-]/g, '');
  // Debe empezar con + o número, y tener entre 10 y 15 dígitos
  const phoneRegex = /^\+?\d{10,15}$/;
  return phoneRegex.test(cleaned);
};

/**
 * Valida un CUIT argentino (11 dígitos)
 */
export const isValidCuit = (cuit: string): boolean => {
  if (!cuit) return false;
  const cleaned = cuit.replace(/\D/g, '');
  return cleaned.length === 11;
};

/**
 * Valida un código postal argentino
 */
export const isValidPostalCode = (postalCode: string): boolean => {
  if (!postalCode) return false;
  const cleaned = postalCode.trim();
  // Código postal numérico (4 dígitos) o alfanumérico (letra + 4 dígitos + 3 letras)
  return /^\d{4}$/.test(cleaned) || /^[A-Za-z]\d{4}[A-Za-z]{3}$/.test(cleaned);
};

/**
 * Valida una contraseña (mínimo 6 caracteres)
 */
export const isValidPassword = (password: string, minLength: number = 6): boolean => {
  if (!password) return false;
  return password.length >= minLength;
};

/**
 * Valida que un string no esté vacío
 */
export const isNotEmpty = (value: string | null | undefined): boolean => {
  return value !== null && value !== undefined && value.trim().length > 0;
};

/**
 * Valida que un número esté en un rango
 */
export const isInRange = (value: number, min: number, max: number): boolean => {
  return value >= min && value <= max;
};

/**
 * Valida una URL
 */
export const isValidUrl = (url: string): boolean => {
  if (!url) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

/**
 * Valida coordenadas geográficas
 */
export const isValidCoordinates = (latitude: number, longitude: number): boolean => {
  return (
    latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180
  );
};
