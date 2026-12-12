import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth';

// Charge et enregistre les réglages d'un enfant (mise à jour partielle, immédiate).
export function useChildSettings(id: string) {
  const { adult, refreshProfile } = useAuth();
  const [child, setChild] = useState<any>(null);
  useEffect(() => {
    adult.get(`/children/${id}`).then(setChild).catch(() => {});
  }, [adult, id]);
  const save = useCallback(
    async (patch: any) => {
      const settings = await adult.put(`/children/${id}/settings`, patch);
      setChild((c: any) => ({ ...c, settings }));
      refreshProfile().catch(() => {});
    },
    [adult, id, refreshProfile]
  );
  const preset = useCallback(
    async (key?: string) => {
      const settings = await adult.post(`/children/${id}/settings/preset`, { preset: key });
      setChild((c: any) => ({ ...c, settings }));
    },
    [adult, id]
  );
  return { child, s: child?.settings, save, preset };
}
