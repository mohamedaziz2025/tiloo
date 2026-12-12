// Client de l'API admin : jeton gardé dans le navigateur, déconnexion automatique s'il expire.
const API = (import.meta.env.VITE_API_URL as string | undefined) || '/api';
const KEY = 'tiloo.admin.token';

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

let token: string | null = null;
try {
  token = localStorage.getItem(KEY);
} catch {
  token = null;
}

const listeners = new Set<() => void>();
export const onLogout = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const getToken = () => token;
export function setToken(t: string | null) {
  token = t;
  try {
    if (t) localStorage.setItem(KEY, t);
    else localStorage.removeItem(KEY);
  } catch {
    /* navigation privée : le jeton reste en mémoire */
  }
  if (!t) listeners.forEach((fn) => fn());
}

async function request<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Pas de connexion au serveur');
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    if (res.status === 401 && token && !path.endsWith('/login')) setToken(null);
    throw new ApiError(res.status, data?.error || 'Une erreur est survenue', data);
  }
  return data as T;
}

export const api = {
  get: <T = any>(p: string) => request<T>('GET', `/admin${p}`),
  post: <T = any>(p: string, b: unknown = {}) => request<T>('POST', `/admin${p}`, b),
  patch: <T = any>(p: string, b: unknown = {}) => request<T>('PATCH', `/admin${p}`, b),
  del: <T = any>(p: string) => request<T>('DELETE', `/admin${p}`),
};

// Médias privés (vidéos des enfants) : le jeton passe dans l'URL.
export const mediaUrl = (url?: string) => {
  if (!url) return undefined;
  if (/^https?:/.test(url)) return url;
  const origin = API.startsWith('http') ? new URL(API).origin : '';
  return `${origin}${url}${url.startsWith('/api/media') && token ? `?token=${encodeURIComponent(token)}` : ''}`;
};

export type Page<T = any> = { items: T[]; total: number; page: number; pages: number };
