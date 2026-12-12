import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AccessSummary } from './access';
import { createClient, setPremiumHandler, setUnauthorizedHandler } from './api';

// Deux espaces sur le même appareil : le parent (compte) et l'enfant (session remise par le parent).
// « access » : formule de la famille et fonctions ouvertes (absent d'un ancien profil en cache).
type Profile = { user: any; family: any; children: any[]; members: any[]; access?: AccessSummary | null };
type Mode = 'parent' | 'child' | null;

type AuthState = {
  ready: boolean;
  adultToken: string | null;
  childToken: string | null;
  profile: Profile | null;
  child: any | null;
  mode: Mode;
};

type AuthApi = AuthState & {
  adult: ReturnType<typeof createClient>;
  kid: ReturnType<typeof createClient>;
  login: (email: string, password: string) => Promise<Profile>;
  register: (name: string, email: string, password: string) => Promise<Profile>;
  join: (code: string, name: string, email: string, password: string) => Promise<Profile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
  enterChild: (childId: string) => Promise<any>;
  refreshChild: () => Promise<any>;
  setChild: (c: any) => void;
  leaveChild: () => Promise<void>;
  setMode: (m: Mode) => Promise<void>;
};

const Ctx = createContext<AuthApi | null>(null);
const K = { adult: 'tiloo.adultToken', child: 'tiloo.childToken', mode: 'tiloo.mode', profile: 'tiloo.profile', kid: 'tiloo.child' };

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ ready: false, adultToken: null, childToken: null, profile: null, child: null, mode: null });
  const ref = useRef(state);
  ref.current = state;

  const adult = useMemo(() => createClient(() => ref.current.adultToken, 'adult'), []);
  const kid = useMemo(() => createClient(() => ref.current.childToken, 'child'), []);

  const patch = useCallback((p: Partial<AuthState>) => {
    setState((s) => {
      const next = { ...s, ...p };
      ref.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    (async () => {
      const [adultToken, childToken, mode, profile, kidProfile] = await Promise.all([
        AsyncStorage.getItem(K.adult), AsyncStorage.getItem(K.child), AsyncStorage.getItem(K.mode), AsyncStorage.getItem(K.profile), AsyncStorage.getItem(K.kid),
      ]);
      patch({
        ready: true, adultToken, childToken, mode: (mode as Mode) || null,
        profile: profile ? JSON.parse(profile) : null, child: kidProfile ? JSON.parse(kidProfile) : null,
      });
    })();
  }, [patch]);

  const saveProfile = useCallback(
    async (p: Profile | null) => {
      patch({ profile: p });
      if (p) await AsyncStorage.setItem(K.profile, JSON.stringify(p));
      else await AsyncStorage.removeItem(K.profile);
    },
    [patch]
  );

  const signedIn = useCallback(
    async (res: any) => {
      const profile = { user: res.user, family: res.family, children: res.children, members: res.members, access: res.access ?? null };
      patch({ adultToken: res.token, mode: 'parent' });
      await AsyncStorage.multiSet([[K.adult, res.token], [K.mode, 'parent']]);
      await saveProfile(profile);
      return profile;
    },
    [patch, saveProfile]
  );

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove(Object.values(K));
    patch({ adultToken: null, childToken: null, profile: null, child: null, mode: null });
  }, [patch]);

  const refreshProfile = useCallback(async () => {
    if (!ref.current.adultToken) return null;
    const res = await adult.get('/auth/me');
    await saveProfile(res);
    return res;
  }, [adult, saveProfile]);

  const refreshChild = useCallback(async () => {
    const me = await kid.get('/child/me');
    patch({ child: me });
    await AsyncStorage.setItem(K.kid, JSON.stringify(me));
    return me;
  }, [kid, patch]);

  // Une réponse 402 signale des droits en cache périmés : on relit le profil, les écrans se mettent à jour.
  useEffect(() => {
    setPremiumHandler((kind) => {
      (kind === 'adult' ? refreshProfile() : refreshChild()).catch(() => {});
    });
  }, [refreshProfile, refreshChild]);

  useEffect(() => {
    setUnauthorizedHandler((kind) => {
      if (kind === 'adult') logout();
      else {
        AsyncStorage.multiRemove([K.child, K.kid]);
        patch({ childToken: null, child: null, mode: ref.current.adultToken ? 'parent' : null });
      }
    });
  }, [logout, patch]);

  const api: AuthApi = {
    ...state,
    adult,
    kid,
    login: async (email, password) => signedIn(await adult.post('/auth/login', { email, password })),
    register: async (name, email, password) => signedIn(await adult.post('/auth/register', { name, email, password })),
    join: async (code, name, email, password) => signedIn(await adult.post('/auth/join', { code, name, email, password })),
    logout,
    refreshProfile,
    enterChild: async (childId) => {
      const res = await adult.post(`/children/${childId}/session`);
      patch({ childToken: res.token, mode: 'child' });
      await AsyncStorage.multiSet([[K.child, res.token], [K.mode, 'child']]);
      const me = await kid.get('/child/me');
      patch({ child: me });
      await AsyncStorage.setItem(K.kid, JSON.stringify(me));
      return me;
    },
    refreshChild,
    setChild: (c) => {
      patch({ child: c });
      AsyncStorage.setItem(K.kid, JSON.stringify(c));
    },
    leaveChild: async () => {
      patch({ mode: 'parent' });
      await AsyncStorage.setItem(K.mode, 'parent');
    },
    setMode: async (m) => {
      patch({ mode: m });
      if (m) await AsyncStorage.setItem(K.mode, m);
      else await AsyncStorage.removeItem(K.mode);
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth hors AuthProvider');
  return v;
}
