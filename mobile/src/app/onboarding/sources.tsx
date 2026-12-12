import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import Shell from '@/components/parent/Shell';
import SourcesEditor from '@/components/parent/SourcesEditor';
import { PButton } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';

// 6 · Ce qu'il regarde : chaînes TikTok, Instagram ou YouTube, liens de reels, suggestions par thème.
export default function Sources() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const child = profile?.children?.find((c: any) => c._id === id);
  return (
    <Shell step={5} back={false} title="Ce qu’il regarde" subtitle={`Collez les chaînes TikTok, Instagram ou YouTube que vous aimez, ou des liens de reels. Tiloo y choisira des reels pour ${child?.firstName || 'votre enfant'}.`}
      footer={<><PButton label="Voir la sélection de Tiloo" onPress={() => router.push({ pathname: '/onboarding/selection', params: { id } })} /><PButton variant="ghost" label="Plus tard" onPress={() => router.push({ pathname: '/onboarding/rewards', params: { id } })} /></>}>
      <SourcesEditor childId={id} firstName={child?.firstName} />
    </Shell>
  );
}
