import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { ORIGIN } from './config';

const sockets = new Map<string, Socket>();

function getSocket(token: string) {
  let s = sockets.get(token);
  if (!s) {
    s = io(ORIGIN, { path: '/socket.io', auth: { token }, transports: ['websocket'], reconnection: true });
    sockets.set(token, s);
  }
  return s;
}

export function closeSockets() {
  sockets.forEach((s) => s.disconnect());
  sockets.clear();
}

// Abonnement temps réel (messages, alertes, missions…) pour un jeton donné.
export function useSocketEvents(token: string | null | undefined, handlers: Record<string, (payload: any) => void>) {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    if (!token) return;
    const s = getSocket(token);
    const events = Object.keys(ref.current);
    const bound = events.map((e) => {
      const fn = (p: any) => ref.current[e]?.(p);
      s.on(e, fn);
      return [e, fn] as const;
    });
    return () => bound.forEach(([e, fn]) => s.off(e, fn));
  }, [token]);
}

export function emitSocket(token: string | null | undefined, event: string, payload: any) {
  if (token) getSocket(token).emit(event, payload);
}
