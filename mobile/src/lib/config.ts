// Adresse de l'API : figée au build (EXPO_PUBLIC_API_URL), sinon le serveur de production.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://tiloo.72-62-71-97.sslip.io/api').replace(/\/$/, '');
export const ORIGIN = API_URL.replace(/\/api$/, '');
