import { Platform } from 'react-native';
import { API_URL, ORIGIN } from './config';

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

type TokenGetter = () => string | null | undefined;
let onUnauthorized: ((kind: 'adult' | 'child') => void) | null = null;
export const setUnauthorizedHandler = (fn: typeof onUnauthorized) => (onUnauthorized = fn);
// Fonction fermée par la formule (402) : l'app relit les droits pour se mettre à jour.
let onPremium: ((kind: 'adult' | 'child') => void) | null = null;
export const setPremiumHandler = (fn: typeof onPremium) => (onPremium = fn);

export type UploadFile = { uri: string; name: string; type: string };

async function toFormPart(file: UploadFile): Promise<any> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(file.uri)).blob();
    // Le navigateur enregistre en webm ou en mp4 : le nom du fichier doit refléter le vrai format, sinon il ne se relit pas.
    const real = (blob.type || file.type || '').split(';')[0];
    const ext = real.includes('webm') ? 'webm' : real.includes('ogg') ? 'ogg' : real.includes('mp4') || real.includes('m4a') || real.includes('aac') ? 'm4a' : real.includes('png') ? 'png' : real.includes('quicktime') ? 'mov' : '';
    const name = ext ? file.name.replace(/\.[^.]+$/, '') + '.' + ext : file.name;
    return new File([blob], name, { type: real || file.type });
  }
  return { uri: file.uri, name: file.name, type: file.type } as any;
}

export function createClient(getToken: TokenGetter, kind: 'adult' | 'child') {
  async function request<T = any>(method: string, path: string, body?: any, isForm = false): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) });
    } catch {
      throw new ApiError(0, 'Pas de connexion. Vérifiez internet et réessayez.');
    }
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      if (res.status === 401 && token && onUnauthorized) onUnauthorized(kind);
      if (res.status === 402 && token && onPremium) onPremium(kind);
      throw new ApiError(res.status, data?.error || 'Une erreur est survenue', data);
    }
    return data as T;
  }

  async function upload<T = any>(path: string, field: string, file: UploadFile | null, fields: Record<string, any> = {}, method = 'POST', extra: Record<string, UploadFile | UploadFile[] | undefined> = {}) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) form.append(k, typeof v === 'string' ? v : JSON.stringify(v));
    if (file) form.append(field, await toFormPart(file));
    for (const [k, f] of Object.entries(extra)) for (const one of Array.isArray(f) ? f : f ? [f] : []) form.append(k, await toFormPart(one));
    return request<T>(method, path, form, true);
  }

  return {
    get: <T = any>(p: string) => request<T>('GET', p),
    post: <T = any>(p: string, b: any = {}) => request<T>('POST', p, b),
    put: <T = any>(p: string, b: any = {}) => request<T>('PUT', p, b),
    patch: <T = any>(p: string, b: any = {}) => request<T>('PATCH', p, b),
    del: <T = any>(p: string, b?: any) => request<T>('DELETE', p, b),
    upload,
    token: getToken,
  };
}

export type Client = ReturnType<typeof createClient>;

// URL complète d'un média ; les médias privés reçoivent le jeton.
export function mediaUri(url?: string | null, token?: string | null) {
  if (!url) return undefined;
  if (/^(https?:|file:|data:|blob:)/.test(url)) return url;
  const full = `${ORIGIN}${url}`;
  return url.startsWith('/api/media') && token ? `${full}?token=${encodeURIComponent(token)}` : full;
}
