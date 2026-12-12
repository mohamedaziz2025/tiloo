// Annonce de la récompense d'un défi : « Si tu réussis, tu gagnes un Kinder ! ».
const ARTICLES = ['un', 'une', 'des', 'le', 'la', 'les', 'du', 'de', "l'", 'l’'];

export function rewardTitle(reward?: any, fallbackStars = 10) {
  if (reward?.kind === 'real' && reward.label) return reward.label;
  return `${reward?.stars ?? fallbackStars} étoiles`;
}

// Forme utilisée dans une phrase : « tu gagnes un Kinder », « tu gagnes le droit de choisir le film du soir ».
export function rewardPhrase(reward?: any, fallbackStars = 10) {
  if (!(reward?.kind === 'real' && reward.label)) return `${reward?.stars ?? fallbackStars} étoiles`;
  const label: string = reward.label.trim();
  const first = label.split(/\s+/)[0].toLowerCase();
  const lower = label.charAt(0).toLowerCase() + label.slice(1);
  if (ARTICLES.some((a) => first === a || first.startsWith(a) && a.endsWith('’'))) return lower;
  if (/(er|ir|re)$/.test(first)) return `le droit de ${lower}`;
  return lower;
}

export function rewardAnnouncement(c: any) {
  const phrase = rewardPhrase(c?.reward, c?.stars);
  if (c?.daily) return `Voici le défi du jour ! Si tu réussis, tu gagnes ${phrase} !`;
  const from = c?.from?.name && c.from.kind !== 'tiloo' ? c.from.name : 'Tiloo';
  return `${from} te lance un défi ! Si tu réussis, tu gagnes ${phrase} !`;
}

export const PROOF_LABEL: Record<string, string> = { photo: 'une photo', audio: 'un audio', video: 'une vidéo' };
