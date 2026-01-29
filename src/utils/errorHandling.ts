/**
 * Utilidades para manejo de errores de API
 */

/**
 * Extrae el mensaje de error de una respuesta de API
 * Maneja arrays, strings y errores genéricos
 */
export const getErrorMessage = (error: any, defaultMessage: string = 'Ha ocurrido un error. Por favor intenta nuevamente.'): string => {
  const message = error?.response?.data?.message;

  if (Array.isArray(message)) {
    return message.join('\n');
  }

  if (typeof message === 'string') {
    return message;
  }

  if (error?.message && typeof error.message === 'string') {
    return error.message;
  }

  return defaultMessage;
};

/**
 * Verifica si el error es un error de red/conexión
 */
export const isNetworkError = (error: any): boolean => {
  return !error?.response && error?.message === 'Network Error';
};

/**
 * Verifica si el error es un error de autenticación (401)
 */
export const isAuthError = (error: any): boolean => {
  return error?.response?.status === 401;
};

/**
 * Verifica si el error es un error de permisos (403)
 */
export const isForbiddenError = (error: any): boolean => {
  return error?.response?.status === 403;
};

/**
 * Verifica si el error es un error de recurso no encontrado (404)
 */
export const isNotFoundError = (error: any): boolean => {
  return error?.response?.status === 404;
};

/**
 * Obtiene el código de estado HTTP del error
 */
export const getErrorStatus = (error: any): number | undefined => {
  return error?.response?.status;
};
