import { router, usePathname } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as ExpoLocation from 'expo-location';
import { AppState, Platform } from 'react-native';
import { useAuth } from './auth';
import { success } from './feedback';
import { useSocketEvents } from './socket';
import { speak } from './voice';
import { localWarm } from '@/components/BlueLight';

// Session enfant : temps réellement passé, fin en douceur, pause à distance, événements temps réel.
type Toast = { id: number; text: string; kind: 'stars' | 'info' | 'tiloo' };
type Ctx = {
  state: any;
  ending: boolean;
  refresh: () => Promise<void>;
  toasts: Toast[];
  pushToast: (text: string, kind?: Toast['kind']) => void;
  nudge: string | null;
  clearNudge: () => void;
  bg: string;
  warm: number;
  activityDone: () => boolean;
  ringing: boolean;
  stopRing: () => void;
};
const SessionCtx = createContext<Ctx | null>(null);

const activityOf = (path: string) => {
  if (path.includes('reels') || path.includes('favorites') || path.includes('feed')) return 'videos';
  if (path.includes('game') || path.includes('challenge') || path.includes('leaderboard')) return 'games';
  if (path.includes('chat') || path.includes('messages') || path.includes('group')) return 'chat';
  if (path.includes('mission')) return 'missions';
  if (path.includes('shop') || path.includes('reward')) return 'shop';
  if (path.includes('camera') || path.includes('edit') || path.includes('create') || path.includes('before-send') || path.includes('my-videos')) return 'create';
  return 'other';
};

// Fin de session douce : bandeau à 10 minutes, « le dernier pour aujourd'hui » à 2 minutes.
const NUDGES: Record<string, string> = {
  ten: 'Encore 10 minutes avant la fin. Finis tranquillement ce que tu fais !',
  two: 'C’est le dernier pour aujourd’hui.',
};

export function ChildSessionProvider({ children }: { children: React.ReactNode }) {
  const { kid, childToken, setChild, child, refreshChild } = useAuth();
  const pathname = usePathname();
  const [state, setState] = useState<any>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [nudge, setNudge] = useState<string | null>(null);
  const [ringing, setRinging] = useState(false);
  const trackRef = useRef(false);
  trackRef.current = !!child?.settings?.track;
  const lastReport = useRef(0);
  const stopRing = useCallback(() => setRinging(false), []);
  const shown = useRef<Set<string>>(new Set());
  const last = useRef(Date.now());
  const path = useRef(pathname);
  path.current = pathname;

  const pushToast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const applyState = useCallback((s: any) => {
    if (!s) return;
    setState(s);
    if (NUDGES[s.phase] && !shown.current.has(s.phase)) {
      shown.current.add(s.phase);
      setNudge(NUDGES[s.phase]);
      if (child?.settings?.sounds !== false) speak(NUDGES[s.phase]);
    }
  }, [child?.settings?.sounds]);

  // Référence stable : le minuteur ne doit pas repartir à zéro quand le profil change.
  const applyRef = useRef(applyState);
  applyRef.current = applyState;

  // Position envoyée seulement si le parent l'a activée et que l'enfant a un appareil à lui (rien n'est affiché côté enfant).
  const reportLocation = useCallback(async () => {
    if (!trackRef.current || Platform.OS === 'web' || Date.now() - lastReport.current < 55000) return;
    lastReport.current = Date.now();
    try {
      const perm = await ExpoLocation.getForegroundPermissionsAsync();
      const granted = perm.granted || (perm.canAskAgain && (await ExpoLocation.requestForegroundPermissionsAsync()).granted);
      if (!granted) return;
      const pos = await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Balanced });
      await kid.post('/location/report', { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
    } catch {
      /* position indisponible */
    }
  }, [kid]);

  const beat = useCallback(async () => {
    reportLocation();
    const now = Date.now();
    const seconds = Math.min(120, Math.round((now - last.current) / 1000));
    last.current = now;
    try {
      applyRef.current(await kid.post('/child/heartbeat', { seconds, activity: activityOf(path.current || '') }));
    } catch {
      /* hors ligne : on réessaiera */
    }
  }, [kid, reportLocation]);

  const refresh = useCallback(async () => {
    try {
      applyRef.current(await kid.get('/child/state'));
    } catch {
      /* ignore */
    }
  }, [kid]);

  useEffect(() => {
    last.current = Date.now();
    refresh();
    const t = setInterval(() => {
      if (AppState.currentState === 'active') beat();
      else last.current = Date.now();
    }, 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        last.current = Date.now();
        refresh();
        reportLocation();
      } else beat();
    });
    const first = setTimeout(reportLocation, 4000);
    return () => {
      clearInterval(t);
      clearTimeout(first);
      sub.remove();
    };
  }, [beat, refresh, reportLocation]);

  useSocketEvents(childToken, {
    stars: (p) => {
      if (p.amount > 0 && !p.quiet) {
        success();
        pushToast(`+${p.amount} étoile${p.amount > 1 ? 's' : ''}`, 'stars');
      }
      if (child) setChild({ ...child, stars: p.total });
    },
    trophies: (p) => {
      success();
      pushToast(`+${p.amount} trophées !`, 'stars');
      if (child) setChild({ ...child, trophies: p.total });
    },
    reels: () => pushToast('Nouveaux reels pour toi !', 'tiloo'),
    pause: () => refresh(),
    settings: () => {
      refresh();
      refreshChild().catch(() => {});
    },
    mission: (p) => pushToast(p.announcement || 'Nouvelle mission de Tiloo !', 'tiloo'),
    'mission-done': (p) => {
      success();
      pushToast(`+${p.stars} étoiles${p.goal ? `, ${p.goal}` : ''} !`, 'stars');
    },
    'video-reviewed': (p) => pushToast(p.status === 'published' ? 'Ta vidéo est en ligne !' : 'Pas cette fois ! Tiloo a une idée pour la refaire.', 'tiloo'),
    friend: (p) => pushToast(`${p.firstName} est maintenant ton ami !`, 'tiloo'),
    note: () => pushToast('Tiloo a un message pour toi !', 'tiloo'),
    challenge: (p) => {
      if (p.result === 'done') pushToast(`Défi réussi : ${p.title} ! +${p.trophies || ''} trophées`, 'stars');
      else if (p.proof) pushToast(`Une preuve t’attend pour « ${p.title} »`, 'tiloo');
      else if (p.result === 'redo') pushToast(`À refaire : ${p.note || p.title}`, 'tiloo');
      else if (!p.update) pushToast(`Nouveau défi : ${p.title}`, 'info');
    },
    'challenge-done': (p) => pushToast(`Réussi ! Tu as gagné : ${p.reward}`, 'stars'),
    'friend-video': () => pushToast('Une nouvelle vidéo de tes amis t’attend !', 'tiloo'),
    reward: (p) => p.status === 'accepted' && pushToast(`Tiloo t’apporte « ${p.title} » !`, 'tiloo'),
    // « Faire sonner l'appareil » demandé par le parent.
    ring: () => setRinging(true),
  });

  // À la fin : l'activité en cours se termine toujours, jamais de coupure au milieu.
  const ending = state?.phase === 'timeup';
  const activityDone = useCallback(() => {
    if (state?.phase === 'timeup') {
      router.replace('/child/goodnight');
      return true;
    }
    return false;
  }, [state?.phase]);

  useEffect(() => {
    if (ending && (pathname === '/child' || pathname === '/child/games' || pathname === '/child/reels')) router.replace('/child/goodnight');
  }, [ending, pathname]);

  const bg = '#FAF8F4';
  // Filtre anti-lumière bleue réglé par le parent (le serveur connaît l'heure locale ; sinon l'appareil).
  const warm = typeof state?.warm === 'number' ? state.warm : localWarm(child?.settings?.blueLight);

  return (
    <SessionCtx.Provider value={{ state, ending, refresh, toasts, pushToast, nudge, clearNudge: () => setNudge(null), bg, warm, activityDone, ringing, stopRing }}>
      {children}
    </SessionCtx.Provider>
  );
}

export function useSession() {
  const v = useContext(SessionCtx);
  if (!v) throw new Error('useSession hors ChildSessionProvider');
  return v;
}
