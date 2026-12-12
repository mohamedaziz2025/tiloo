import { ApiError } from './api';
import { useAuth } from './auth';

// Formules et droits de la famille : choisis par l'équipe Tiloo, vérifiés par l'API. L'app ne fait que les refléter.
export type FeatureKey = 'lessonMissions' | 'customMissions' | 'allSubjects' | 'challenges' | 'friendGroups' | 'videoCreation' | 'community' | 'location';
export type LimitKey = 'maxChildren' | 'activeMissions' | 'reelSources' | 'dailyReels';
export type Features = Record<FeatureKey, boolean>;
// null = illimité.
export type Limits = Record<LimitKey, number | null>;

export type Plan = {
  id: string;
  key: string;
  name: string;
  description?: string;
  badge?: string;
  price: number;
  currency: 'EUR';
  interval: 'month' | 'year' | 'once';
  priceLabel: string;
  isFree: boolean;
  highlighted: boolean;
  features: Features;
  limits: Limits;
};

export type AccessSummary = {
  plan: Plan;
  status: 'active' | 'free';
  startedAt: string | null;
  // null = sans date de fin.
  endsAt: string | null;
  features: Features;
  limits: Limits;
  pending: { id: string; planKey: string; planName: string; requestedAt: string } | null;
  // Usage actuel face aux limites (absent d'un ancien serveur) : maxima sur les enfants, et détail par enfant.
  usage?: {
    maxChildren: number;
    activeMissions: number;
    reelSources: number;
    byChild: Record<string, { activeMissions: number; reelSources: number }>;
  };
};

export type FeatureInfo = { key: FeatureKey | LimitKey; kind: 'bool' | 'limit'; group: string; label: string; description?: string; unit?: string };
export type SubscriptionData = { plans: Plan[]; features: FeatureInfo[]; access: AccessSummary };

// Droits vus depuis l'espace enfant (/child/me) : jamais de prix ni de formule.
export type ChildAccess = Features & { freeSubjects: string[] };

// Sans « access » (profil en cache, ancien serveur) : tout reste ouvert, l'API tranche.
export function accessHelpers(a?: AccessSummary | null) {
  return {
    summary: a || null,
    can: (k: FeatureKey) => a?.features?.[k] !== false,
    limit: (k: LimitKey): number | null => a?.limits?.[k] ?? null,
  };
}

export const useAccess = () => accessHelpers(useAuth().profile?.access);

// Côté enfant : la fonction est-elle ouverte ? (absente = ouverte)
export const kidCan = (child: any, k: FeatureKey) => child?.access?.[k] !== false;

// Réponse 402 de l'API : fonction ou limite réservée à une autre formule.
export const isPremiumError = (e: unknown): e is ApiError => e instanceof ApiError && (e.status === 402 || e.data?.code === 'premium');

// « 4 enfants », « 1 mission », « illimité » (le serveur écrit l'unité « enfant(s) »).
export function limitLabel(n: number | null | undefined, unit = '') {
  if (n === null || n === undefined) return 'illimité';
  return `${n} ${unit.replace('(s)', n > 1 ? 's' : '')}`.trim();
}
