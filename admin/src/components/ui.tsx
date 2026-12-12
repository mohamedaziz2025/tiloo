import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api';
import type { Tone } from '../format';
import Icon, { type IconName } from './Icon';

/* ---------- Chargement des données ---------- */

// Charge une ressource ; `reload` la recharge après une action.
export function useData<T = any>(load: (() => Promise<T>) | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    if (!load) return;
    const n = ++seq.current;
    setLoading(true);
    try {
      const d = await load();
      if (n === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (n === seq.current) setError((e as Error).message);
    } finally {
      if (n === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, setData, error, loading, reload };
}

// Valeur retardée (recherche au fil de la frappe).
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/* ---------- Notifications et confirmations ---------- */

type Toast = { id: number; text: string; bad?: boolean };
type Confirm = { title: string; text?: ReactNode; action: string; danger?: boolean; typed?: string; resolve: (ok: boolean) => void };
const FeedbackCtx = createContext<{ toast: (text: string, bad?: boolean) => void; confirm: (o: Omit<Confirm, 'resolve'>) => Promise<boolean> } | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirm] = useState<Confirm | null>(null);
  const [typed, setTyped] = useState('');
  const toast = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, bad }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 6000 : 3500);
  }, []);
  const confirm = useCallback(
    (o: Omit<Confirm, 'resolve'>) =>
      new Promise<boolean>((resolve) => {
        setTyped('');
        setConfirm({ ...o, resolve });
      }),
    []
  );
  const close = (ok: boolean) => {
    confirmState?.resolve(ok);
    setConfirm(null);
  };
  return (
    <FeedbackCtx.Provider value={{ toast, confirm }}>
      {children}
      {confirmState ? (
        <Modal title={confirmState.title} onClose={() => close(false)} footer={
          <>
            <button className="btn" onClick={() => close(false)}>Annuler</button>
            <button className={`btn ${confirmState.danger ? 'btn-danger-solid' : 'btn-primary'}`} disabled={!!confirmState.typed && typed !== confirmState.typed} onClick={() => close(true)} autoFocus={!confirmState.typed}>
              {confirmState.action}
            </button>
          </>
        }>
          {confirmState.text ? <div className="muted">{confirmState.text}</div> : null}
          {confirmState.typed ? (
            <label className="field">
              <span>Écrivez {confirmState.typed} pour confirmer</span>
              <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            </label>
          ) : null}
        </Modal>
      ) : null}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast${t.bad ? ' bad' : ''}`}>
            <Icon name={t.bad ? 'alert' : 'check'} size={16} />
            {t.text}
          </div>
        ))}
      </div>
    </FeedbackCtx.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackCtx);
  if (!ctx) throw new Error('FeedbackProvider manquant');
  return ctx;
}

// Lance une action, affiche son résultat ; renvoie true si elle a réussi.
export function useAction() {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn: () => Promise<unknown>, success?: string) => {
      setBusy(true);
      try {
        await fn();
        if (success) toast(success);
        return true;
      } catch (e) {
        toast(e instanceof ApiError ? e.message : 'Une erreur est survenue', true);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast]
  );
  return { run, busy };
}

/* ---------- Composants ---------- */

export function Modal({ title, sub, children, footer, onClose, wide }: { title: string; sub?: ReactNode; children: ReactNode; footer?: ReactNode; onClose: () => void; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div style={{ flex: 1 }}>
            <h2>{title}</h2>
            {sub ? <div className="muted small" style={{ marginTop: 4 }}>{sub}</div> : null}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Fermer">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export const Badge = ({ tone = 'neutral', children, icon }: { tone?: Tone; children: ReactNode; icon?: IconName }) => (
  <span className={`badge tone-${tone}`}>
    {icon ? <Icon name={icon} size={12} /> : null}
    {children}
  </span>
);

export const Loading = () => (
  <div className="loading" aria-label="Chargement">
    <div className="spinner" />
  </div>
);

export const Empty = ({ icon = 'inbox', children }: { icon?: IconName; children: ReactNode }) => (
  <div className="empty">
    <Icon name={icon} size={32} />
    <div>{children}</div>
  </div>
);

export const ErrorBox = ({ text }: { text?: string | null }) => (text ? <div className="error" role="alert">{text}</div> : null);

export function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  if (pages <= 1) return <div className="pager">{total} résultat{total > 1 ? 's' : ''}</div>;
  return (
    <div className="pager">
      <span>
        {total} résultats · page {page} sur {pages}
      </span>
      <button className="btn btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Page précédente">
        <Icon name="left" size={14} />
      </button>
      <button className="btn btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Page suivante">
        <Icon name="right" size={14} />
      </button>
    </div>
  );
}

export const Switch = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <span className="switch">
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
    <span className="track" />
  </span>
);

export const SearchInput = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <div className="search">
    <Icon name="search" size={16} />
    <input className="input" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
  </div>
);

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { key: T; label: string; count?: number }[] }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} className={value === t.key ? 'on' : ''} onClick={() => onChange(t.key)}>
          {t.label}
          {t.count ? <Badge tone="brand">{t.count}</Badge> : null}
        </button>
      ))}
    </div>
  );
}

export function PageHead({ title, sub, back, children }: { title: ReactNode; sub?: ReactNode; back?: { to: string; label: string }; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div style={{ flex: 1, minWidth: 220 }}>
        {back ? (
          <Link className="crumb" to={back.to}>
            <Icon name="left" size={14} />
            {back.label}
          </Link>
        ) : null}
        <h1>{title}</h1>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {children ? <div className="row">{children}</div> : null}
    </div>
  );
}

// Pastille avec l'initiale (enfants, comptes).
export const Avatar = ({ name, color }: { name?: string; color?: string }) => (
  <span className="avatar" style={{ background: color || '#8c7bf7' }} aria-hidden>
    {(name || '?').trim().charAt(0).toUpperCase()}
  </span>
);
