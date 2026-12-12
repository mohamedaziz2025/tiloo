import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client } from './api';

// Charge une ressource et la recharge à chaque retour sur l'écran.
export function useApi<T = any>(client: Client, path: string | null, opts: { focus?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const reload = useCallback(async () => {
    if (!path) return null;
    try {
      const d = await client.get<T>(path);
      if (alive.current) {
        setData(d);
        setError(null);
      }
      return d;
    } catch (e: any) {
      if (alive.current) setError(e.message);
      return null;
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [client, path]);

  useFocusEffect(
    useCallback(() => {
      if (opts.focus !== false) reload();
    }, [reload, opts.focus])
  );

  return { data, setData, error, loading, reload };
}
