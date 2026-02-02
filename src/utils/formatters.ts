/**
 * Utilidades para formateo de datos
 */

/**
 * Formatea un precio a formato de moneda argentina
 */
export const formatPrice = (price: number | string): string => {
  const numericPrice = typeof price === 'string' ? parseFloat(price) : price;
  if (isNaN(numericPrice)) return '$0';
  return `$${numericPrice.toLocaleString('es-AR')}`;
};

/**
 * Determina qué precio mostrar según el tipo de tienda.
 * - Tienda mayorista → precio mayorista (principal) + precio minorista (PVP sugerido)
 * - Tienda minorista → precio minorista
 */
export const getProductDisplayPrice = (product: {
  priceRetail: string | number;
  priceWholesale: string | number;
  shop?: { type?: string };
}, shopType?: string): { mainPrice: string; suggestedPrice?: string } => {
  const type = shopType || product.shop?.type;
  if (type === 'wholesaler' && product.priceWholesale) {
    return {
      mainPrice: formatPrice(product.priceWholesale),
      suggestedPrice: formatPrice(product.priceRetail),
    };
  }
  return { mainPrice: formatPrice(product.priceRetail) };
};

/**
 * Formatea un valor de moneda (sin símbolo $)
 */
export const formatCurrency = (value: number | string): string => {
  const numericValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numericValue)) return '0';
  return numericValue.toLocaleString('es-AR');
};

/**
 * Formatea un CUIT con guiones (XX-XXXXXXXX-X)
 */
export const formatCuit = (cuit: string): string => {
  if (!cuit) return '';
  const cleaned = cuit.replace(/\D/g, '');
  if (cleaned.length !== 11) return cuit;
  return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 10)}-${cleaned.slice(10)}`;
};

/**
 * Obtiene el nombre del día en español
 */
export const getDayName = (day: string): string => {
  const days: Record<string, string> = {
    monday: 'Lunes',
    tuesday: 'Martes',
    wednesday: 'Miércoles',
    thursday: 'Jueves',
    friday: 'Viernes',
    saturday: 'Sábado',
    sunday: 'Domingo',
  };
  return days[day.toLowerCase()] || day;
};

/**
 * Obtiene el nombre corto del día en español
 */
export const getDayShortName = (day: string): string => {
  const days: Record<string, string> = {
    monday: 'Lun',
    tuesday: 'Mar',
    wednesday: 'Mié',
    thursday: 'Jue',
    friday: 'Vie',
    saturday: 'Sáb',
    sunday: 'Dom',
  };
  return days[day.toLowerCase()] || day;
};

/**
 * Formatea una fecha a formato legible
 */
export const formatDate = (date: Date | string, options?: Intl.DateTimeFormatOptions): string => {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(dateObj.getTime())) return '';

  const defaultOptions: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  };

  return dateObj.toLocaleDateString('es-AR', options || defaultOptions);
};

/**
 * Formatea una fecha con hora
 */
export const formatDateTime = (date: Date | string): string => {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(dateObj.getTime())) return '';

  return dateObj.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Formatea un número de teléfono
 */
export const formatPhone = (phone: string): string => {
  if (!phone) return '';
  // Remover todo excepto números y el símbolo +
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned;
};

/**
 * Capitaliza la primera letra de un string
 */
export const capitalize = (str: string): string => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

/**
 * Trunca un texto a cierta longitud
 */
export const truncate = (text: string, maxLength: number): string => {
  if (!text || text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
};

/**
 * Normaliza un día de schedule a array de shifts (retrocompatible)
 */
export const normalizeShifts = (dayData: any): { open: string; close: string }[] => {
  if (!dayData) return [];
  if (dayData.shifts && Array.isArray(dayData.shifts)) {
    return dayData.shifts;
  }
  if (dayData.open && dayData.close) {
    return [{ open: dayData.open, close: dayData.close }];
  }
  return [];
};

/**
 * Formatea los turnos de un día como string: "10:00 - 13:30 / 17:30 - 20:30"
 */
export const formatScheduleShifts = (dayData: any): string => {
  const shifts = normalizeShifts(dayData);
  if (shifts.length === 0) return 'Cerrado';
  return shifts.map(s => `${s.open} - ${s.close}`).join(' / ');
};
