// Mise en forme (français) des dates, montants et statuts.
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const fmtDate = (d?: string | Date | null) => (d ? dateFmt.format(new Date(d)) : '—');
export const fmtDateTime = (d?: string | Date | null) => (d ? dateTimeFmt.format(new Date(d)) : '—');

export function fmtRelative(d?: string | Date | null) {
  if (!d) return 'jamais';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `il y a ${Math.floor(s / 86400)} j`;
  return fmtDate(d);
}

export const money = (n?: number | null, currency = 'EUR') =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency || 'EUR', maximumFractionDigits: Number.isInteger(n || 0) ? 0 : 2 }).format(n || 0);

export const INTERVAL: Record<string, string> = { month: 'par mois', year: 'par an', once: 'une seule fois' };
export const INTERVAL_SHORT: Record<string, string> = { month: '/ mois', year: '/ an', once: 'une fois' };

export const priceText = (price?: number, currency?: string, interval?: string) =>
  !price ? 'Gratuit' : `${money(price, currency)} ${INTERVAL_SHORT[interval || 'month'] || ''}`.trim();

export const SUB_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  active: { label: 'Actif', tone: 'good' },
  canceled: { label: 'Annulé', tone: 'neutral' },
  expired: { label: 'Expiré', tone: 'neutral' },
  refused: { label: 'Refusé', tone: 'critical' },
};

export const METHODS = ['virement', 'carte', 'espèces', 'chèque', 'store', 'offert', 'autre'];
export const METHOD_LABEL: Record<string, string> = {
  demande: 'Demande dans l’app', reprise: 'Reprise (avant les paiements)', virement: 'Virement', carte: 'Carte', espèces: 'Espèces',
  chèque: 'Chèque', store: 'App Store / Google Play', offert: 'Offert', autre: 'Autre',
};

export const ROLE_LABEL: Record<string, string> = { parent: 'Parent', relative: 'Proche', admin: 'Admin' };

export type Tone = 'good' | 'warning' | 'serious' | 'critical' | 'info' | 'neutral' | 'brand';

export function ageOf(c: { age?: number | null; birthDate?: string; birthYear?: number }) {
  if (typeof c.age === 'number') return c.age;
  if (c.birthDate) {
    const b = new Date(c.birthDate);
    const n = new Date();
    return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
  }
  return c.birthYear ? new Date().getFullYear() - c.birthYear : null;
}

// Date de fin proposée selon la période de la formule (aaaa-mm-jj pour <input type="date">).
export function defaultEnd(interval?: string, from = new Date()) {
  if (!interval || interval === 'once') return '';
  const d = new Date(from);
  if (interval === 'year') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return toInputDate(d);
}
export const toInputDate = (d?: string | Date | null) => {
  if (!d) return '';
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
// Fin de journée locale pour une date choisie.
export const fromInputDate = (s: string) => (s ? new Date(`${s}T23:59:59`).toISOString() : null);
