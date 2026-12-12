import React, { createContext, useContext, useState } from 'react';

// Sélection d'enfant partagée entre les écrans parent + compteur de rafraîchissement temps réel.
type Ctx = { childId: string | null; setChildId: (id: string | null) => void; tick: number; bump: () => void };
const ParentCtx = createContext<Ctx>({ childId: null, setChildId: () => {}, tick: 0, bump: () => {} });

export function ParentProvider({ children }: { children: React.ReactNode }) {
  const [childId, setChildId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  return <ParentCtx.Provider value={{ childId, setChildId, tick, bump: () => setTick((t) => t + 1) }}>{children}</ParentCtx.Provider>;
}
export const useParent = () => useContext(ParentCtx);
