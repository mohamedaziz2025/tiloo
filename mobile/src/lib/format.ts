const TZ = 'Europe/Paris';

export function todayLabel(d = new Date()) {
  const s = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function ago(date?: string | Date | null) {
  if (!date) return '';
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 60) return 'à l’instant';
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} jours`;
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: TZ }).format(new Date(date));
}

// « 12 janvier 2027 ».
export function dateLabel(date?: string | Date | null) {
  if (!date) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(new Date(date));
}

export function hour(date?: string | Date | null) {
  if (!date) return '';
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(date)).replace(':', ' h ');
}

export function dueLabel(date?: string | Date | null) {
  if (!date) return 'Quand tu veux';
  const d = new Date(date);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const h = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', timeZone: TZ }).format(d).replace(' h', '');
  if (sameDay) return `Avant ${h} h`;
  const tomorrow = new Date(Date.now() + 86400000).toDateString() === d.toDateString();
  if (tomorrow) return `Demain avant ${h} h`;
  return `${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: TZ }).format(d)} avant ${h} h`;
}

export function sinceLabel(date?: string | Date | null) {
  if (!date) return '';
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
  if (days < 1) return 'depuis aujourd’hui';
  if (days < 7) return `depuis ${days} jour${days > 1 ? 's' : ''}`;
  if (days < 60) return `depuis ${Math.floor(days / 7)} semaine${days >= 14 ? 's' : ''}`;
  return `depuis ${Math.floor(days / 30)} mois`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
