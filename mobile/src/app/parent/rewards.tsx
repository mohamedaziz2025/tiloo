import React from 'react';
import { PHeader, PScreen } from '@/components/parent/ui';
import ShopManager from '@/components/parent/ShopManager';
import { useParent } from '@/lib/parentCtx';

// 61 · Récompenses à remettre et boutique de Tiloo.
export default function Rewards() {
  const { childId, tick } = useParent();
  return (
    <PScreen header={<PHeader title="Boutique" />}>
      <ShopManager childId={childId} tick={tick} />
    </PScreen>
  );
}
