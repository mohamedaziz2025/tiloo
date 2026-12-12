import { useEffect, useState } from 'react';
import { api } from '../api';
import { refreshCounts } from '../events';
import { defaultEnd, fmtDate, fromInputDate, METHOD_LABEL, METHODS, money, priceText, toInputDate } from '../format';
import { ErrorBox, Modal, useAction, useDebounced } from './ui';

// Date de fin : une date, ou « sans date de fin ».
function EndField({ value, onChange, none, onNone }: { value: string; onChange: (v: string) => void; none: boolean; onNone: (v: boolean) => void }) {
  return (
    <div className="field">
      <span>Fin de l’abonnement</span>
      <div className="row">
        <input className="input" type="date" value={value} onChange={(e) => onChange(e.target.value)} disabled={none} style={{ maxWidth: 190 }} aria-label="Date de fin" />
        <label className="check-row small">
          <input type="checkbox" checked={none} onChange={(e) => onNone(e.target.checked)} /> Sans date de fin
        </label>
      </div>
      <span className="hint">À cette date, la famille repasse automatiquement en formule gratuite.</span>
    </div>
  );
}

function MethodField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>Paiement</span>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {METHODS.map((m) => (
          <option key={m} value={m}>{METHOD_LABEL[m]}</option>
        ))}
      </select>
    </label>
  );
}

// Activer une demande du parent (paiement reçu).
export function ActivateModal({ sub, onClose, onDone }: { sub: any; onClose: () => void; onDone: () => void }) {
  const [method, setMethod] = useState('virement');
  const [price, setPrice] = useState(String(sub.price ?? ''));
  const [end, setEnd] = useState(defaultEnd(sub.interval));
  const [none, setNone] = useState(sub.interval === 'once');
  const [note, setNote] = useState(sub.note || '');
  const { run, busy } = useAction();
  const save = async () => {
    const ok = await run(() => api.post(`/subscriptions/${sub.id}/activate`, { method, price, note, endsAt: none ? null : fromInputDate(end) }), 'Abonnement activé');
    if (ok) {
      refreshCounts();
      onDone();
    }
  };
  return (
    <Modal title={`Activer « ${sub.planName} »`} sub={`${sub.family?.name || 'Famille'} · demandé le ${fmtDate(sub.createdAt)}`} onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || (!none && !end)}>Activer l’abonnement</button>
      </>
    }>
      <div className="form-grid">
        <MethodField value={method} onChange={setMethod} />
        <label className="field">
          <span>Montant payé ({sub.currency || 'EUR'})</span>
          <input className="input num" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
      </div>
      <EndField value={end} onChange={setEnd} none={none} onNone={setNone} />
      <label className="field">
        <span>Note interne <span className="hint">(référence du virement…)</span></span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}

// Attribuer directement une formule à une famille.
export function GrantModal({ family, onClose, onDone }: { family?: { id: string; name: string }; onClose: () => void; onDone: () => void }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [fam, setFam] = useState(family || null);
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [results, setResults] = useState<any[]>([]);
  const [planId, setPlanId] = useState('');
  const [price, setPrice] = useState('');
  const [end, setEnd] = useState('');
  const [none, setNone] = useState(false);
  const [method, setMethod] = useState('offert');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const { run, busy } = useAction();
  const plan = plans.find((p) => p.id === planId);

  useEffect(() => {
    api.get('/plans').then((list) => {
      setPlans(list);
      const first = list.find((p: any) => !p.isFree && p.active) || list[0];
      if (first) pickPlan(first);
    }, (e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (family || dq.trim().length < 2) return setResults([]);
    api.get(`/families?q=${encodeURIComponent(dq)}`).then((r) => setResults(r.items), () => setResults([]));
  }, [dq, family]);

  function pickPlan(p: any) {
    setPlanId(p.id);
    setPrice(String(p.price ?? 0));
    setEnd(defaultEnd(p.interval));
    setNone(p.interval === 'once');
  }

  const save = async () => {
    if (!fam || !plan) return;
    const ok = await run(() => api.post('/subscriptions', { family: fam.id, plan: plan.id, price, method, note, endsAt: none ? null : fromInputDate(end) }), plan.isFree ? 'Famille repassée en formule gratuite' : `Formule ${plan.name} attribuée`);
    if (ok) {
      refreshCounts();
      onDone();
    }
  };

  return (
    <Modal title="Attribuer une formule" sub="Paiement reçu hors de l’app, geste commercial, partenaire…" onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || !fam || !plan || (!plan.isFree && !none && !end)}>
          {plan?.isFree ? 'Repasser en gratuit' : 'Attribuer'}
        </button>
      </>
    }>
      <ErrorBox text={err} />
      {family ? (
        <div className="kv"><dt>Famille</dt><dd className="cell-main">{family.name}</dd></div>
      ) : fam ? (
        <div className="row">
          <span className="cell-main">{fam.name}</span>
          <button className="btn btn-sm btn-ghost" onClick={() => setFam(null)}>Changer</button>
        </div>
      ) : (
        <div className="field">
          <span>Famille</span>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom de famille, e-mail d’un parent, prénom d’un enfant…" autoFocus />
          {results.length ? (
            <div className="card" style={{ maxHeight: 220, overflowY: 'auto' }}>
              {results.map((f) => (
                <button key={f.id} className="btn btn-ghost" style={{ width: '100%', justifyContent: 'flex-start', borderRadius: 0 }} onClick={() => setFam({ id: f.id, name: f.name })}>
                  <span className="cell-main">{f.name}</span>
                  <span className="cell-sub">{f.parents.map((p: any) => p.email).join(', ')}</span>
                </button>
              ))}
            </div>
          ) : dq.trim().length >= 2 ? <span className="hint">Aucune famille trouvée.</span> : null}
        </div>
      )}
      <label className="field">
        <span>Formule</span>
        <select className="select" value={planId} onChange={(e) => pickPlan(plans.find((p) => p.id === e.target.value))}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {priceText(p.price, p.currency, p.interval)}{p.active ? '' : ' (désactivée)'}
            </option>
          ))}
        </select>
      </label>
      {plan && !plan.isFree ? (
        <>
          <div className="form-grid">
            <MethodField value={method} onChange={setMethod} />
            <label className="field">
              <span>Montant payé ({plan.currency})</span>
              <input className="input num" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>
          </div>
          <EndField value={end} onChange={setEnd} none={none} onNone={setNone} />
          <label className="field">
            <span>Note interne</span>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </>
      ) : plan ? (
        <p className="muted">L’abonnement en cours de la famille sera clos ; elle garde les fonctions de la formule gratuite.</p>
      ) : null}
    </Modal>
  );
}

// Modifier un abonnement : date de fin, prolongation, montant, note.
export function EditSubModal({ sub, onClose, onDone }: { sub: any; onClose: () => void; onDone: () => void }) {
  const [end, setEnd] = useState(toInputDate(sub.endsAt));
  const [none, setNone] = useState(!sub.endsAt);
  const [price, setPrice] = useState(String(sub.price ?? ''));
  const [method, setMethod] = useState(METHODS.includes(sub.method) ? sub.method : 'autre');
  const [note, setNote] = useState(sub.note || '');
  const { run, busy } = useAction();
  const extend = async (months: number) => {
    if (await run(() => api.patch(`/subscriptions/${sub.id}`, { extendMonths: months }), `Prolongé de ${months} mois`)) onDone();
  };
  const save = async () => {
    const body: any = { endsAt: none ? null : fromInputDate(end), price, note };
    if (method !== 'autre' || sub.method === 'autre') body.method = method;
    if (await run(() => api.patch(`/subscriptions/${sub.id}`, body), 'Abonnement mis à jour')) onDone();
  };
  return (
    <Modal title={`Abonnement « ${sub.planName} »`} sub={`${sub.family?.name || ''} · ${money(sub.price, sub.currency)} · depuis le ${fmtDate(sub.startedAt)}`} onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Fermer</button>
        <button className="btn btn-primary" onClick={save} disabled={busy}>Enregistrer</button>
      </>
    }>
      <div className="field">
        <span>Prolonger</span>
        <div className="row">
          {[1, 3, 6, 12].map((m) => (
            <button key={m} className="btn btn-sm" disabled={busy} onClick={() => extend(m)}>+ {m} mois</button>
          ))}
        </div>
        <span className="hint">À partir de la date de fin actuelle{sub.endsAt ? ` (${fmtDate(sub.endsAt)})` : ''}.</span>
      </div>
      <EndField value={end} onChange={setEnd} none={none} onNone={setNone} />
      <div className="form-grid">
        <MethodField value={method} onChange={setMethod} />
        <label className="field">
          <span>Montant ({sub.currency || 'EUR'})</span>
          <input className="input num" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Note interne</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}
