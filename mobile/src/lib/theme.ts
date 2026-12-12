// Charte graphique Tiloo : une seule marque, deux registres (enfant vivant, parent calme).
export const C = {
  mandarine: '#FF7A45',
  mandarineDark: '#C2410C',
  lagon: '#1FB5C9',
  lagonDark: '#0B7285',
  menthe: '#2FCB8B',
  mentheDark: '#0F7B53',
  nuit: '#1E2240',
  nuitDark: '#0B0D1F',
  lavande: '#8C7BF7',
  lavandeDark: '#5B47D6',
  citron: '#FFC933',
  citronDark: '#8A6100',
  encre: '#4A4F6A',
  creme: '#FFF7EC',
  coton: '#FAF8F4',
  warm: '#FFB060',
  cremeSoir: '#FBEBD3',
  brume: '#F5F6FA',
  blanc: '#FFFFFF',
  ligne: '#E3E5EE',
  muted: '#5C6178',
  mutedKid: '#7A7F98',
  urgent: '#D92D3A',
  urgentBg: '#FCEBEC',
  urgentBorder: '#F3C4C7',
  urgentText: '#B42330',
  watch: '#B26B00',
  watchBg: '#FFF4E0',
  ok: '#1F8A5A',
  okBg: '#E2F7EE',
  info: '#2F6FD0',
  infoBg: '#E8F0FC',
  tintLagon: '#E3F6F8',
  tintMenthe: '#E2F7EE',
  tintMandarine: '#FFF0E8',
  tintLavande: '#EDEAFE',
  tintCitron: '#FFF6D6',
  darkBg: '#14172B',
  darkSurface: '#1E2240',
};

// Chaque univers a sa couleur : Mandarine missions, Citron boutique, Lagon reels, Menthe jeux, Lavande messages, Nuit défis.
export const UNIVERSES = {
  reels: { color: C.lagon, dark: C.lagonDark, label: 'Reels', icon: 'playCircle' },
  games: { color: C.menthe, dark: C.mentheDark, label: 'Jeux', icon: 'gamepad' },
  shop: { color: C.citron, dark: C.citronDark, label: 'Boutique', icon: 'bag' },
  challenges: { color: C.nuit, dark: C.nuitDark, label: 'Défis', icon: 'trophy' },
  chat: { color: C.lavande, dark: C.lavandeDark, label: 'Messages', icon: 'messages' },
  missions: { color: C.mandarine, dark: C.mandarineDark, label: 'Missions', icon: 'backpack' },
} as const;

export const PLATFORM: Record<string, { label: string; icon: string; color: string }> = {
  youtube: { label: 'YouTube', icon: 'play', color: '#E5383B' },
  tiktok: { label: 'TikTok', icon: 'music', color: '#1E2240' },
  instagram: { label: 'Instagram', icon: 'camera', color: '#7B3FE4' },
  links: { label: 'Liens', icon: 'link', color: '#5C6178' },
  demo: { label: 'Tiloo', icon: 'spark', color: '#FF7A45' },
};

export const F = {
  logo: 'Baloo2_800ExtraBold',
  title: 'Baloo2_700Bold',
  kid: 'Nunito_600SemiBold',
  kidBold: 'Nunito_800ExtraBold',
  kidRegular: 'Nunito_400Regular',
  p: 'Inter_400Regular',
  pMedium: 'Inter_500Medium',
  pSemi: 'Inter_600SemiBold',
  pBold: 'Inter_700Bold',
};

export const shadowParent = {
  shadowColor: C.nuit,
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

export const CHILD_COLORS = ['#FF7A45', '#1FB5C9', '#2FCB8B', '#8C7BF7', '#FFC933'];

export const darkOf = (color: string) =>
  ({
    [C.mandarine]: C.mandarineDark,
    [C.lagon]: C.lagonDark,
    [C.menthe]: C.mentheDark,
    [C.nuit]: C.nuitDark,
    [C.lavande]: C.lavandeDark,
    [C.citron]: C.citronDark,
    '#D92D3A': '#9E1C27',
    '#0B7285': '#0B4F5C',
  })[color] || C.nuitDark;

// Texte blanc seulement sur les variantes foncées et sur Nuit.
export const textOn = (bg: string) => ([C.nuit, C.nuitDark, C.mandarineDark, C.lagonDark, C.mentheDark, C.lavandeDark, C.citronDark, '#D92D3A', '#0B7285', '#5B47D6', '#B26B00', '#C2410C'].includes(bg) ? '#FFFFFF' : C.nuit);
