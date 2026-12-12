// Brouillon de la vidéo en cours de création (caméra → montage → envoi).
export type Draft = {
  id?: string;
  uri?: string;
  duration: number;
  idea?: string;
  title?: string;
  decor: { stickers: { emoji: string; x: number; y: number }[]; text?: string; textColor?: string; filter?: string; music?: string; trimStart?: number; trimEnd?: number };
  voiceUri?: string;
  audience?: { kind: 'friends' | 'family' | 'some'; children: string[] };
};

let current: Draft | null = null;
export const draft = {
  get: () => current,
  start: (d: Partial<Draft>) => (current = { duration: 0, decor: { stickers: [] }, ...d }),
  update: (p: Partial<Draft>) => (current = { ...(current || { duration: 0, decor: { stickers: [] } }), ...p }),
  clear: () => (current = null),
};
