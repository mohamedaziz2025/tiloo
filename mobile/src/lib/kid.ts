import * as ScreenCapture from 'expo-screen-capture';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { success } from './feedback';
import { C } from './theme';
import { speak } from './voice';

export const MISSION_ICON: Record<string, string> = { chambre: 'bed', devoirs: 'book', lecture: 'read', douche: 'shower', table: 'utensils', vaisselle: 'utensils', animal: 'paw', sac: 'backpack', lecon: 'book', custom: 'star', autre: 'star' };
export const MISSION_TINT: Record<string, string> = { chambre: C.tintMandarine, lecture: C.tintLavande, lecon: C.tintLavande, table: C.tintMenthe, devoirs: C.tintLagon, sac: C.tintLagon };
export const MISSION_COLOR: Record<string, string> = { chambre: C.mandarine, lecture: C.lagon, lecon: C.lavande, table: C.menthe, devoirs: C.lagon, sac: C.lagon, custom: C.mandarine };
export const SUBJECT_SHORT: Record<string, string> = { maths: '×÷', francais: 'Aa', anglais: 'EN', hg: 'HG', sciences: 'Sc', logique: '?!' };
export const PLATFORM_LABEL: Record<string, string> = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };

// Pas de capture d'écran sur les reels et photos des amis (blocage total sur Android, masquage sur iPhone).
export function useNoCapture(on: boolean, key = 'tiloo') {
  useEffect(() => {
    if (!on || Platform.OS === 'web') return;
    ScreenCapture.preventScreenCaptureAsync(key).catch(() => {});
    return () => {
      ScreenCapture.allowScreenCaptureAsync(key).catch(() => {});
    };
  }, [on, key]);
}

export const mmss = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');

// « Je la prends » : les étoiles sont dépensées, Tiloo annonce qu'elle arrive bientôt.
export async function takeReward(kid: any, r: { id: string }) {
  const res = await kid.post(`/shop/rewards/${r.id}/request`);
  success();
  speak(`${res.title}, elle arrive bientôt !`);
  return res;
}
