// Demande au menu de rafraîchir ses pastilles (demandes, alertes) après une action.
export const COUNTS_EVENT = 'tiloo:counts';
export const refreshCounts = () => window.dispatchEvent(new Event(COUNTS_EVENT));
