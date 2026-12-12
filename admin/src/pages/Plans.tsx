import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Icon from '../components/Icon';
import { Badge, ErrorBox, Loading, Modal, PageHead, Switch, useAction, useData, useFeedback } from '../components/ui';
import { INTERVAL, money } from '../format';

type Feature = { key: string; kind: 'bool' | 'limit'; group: string; label: string; description?: string; unit?: string };
type Plan = {
  id: string; key: string; name: string; description: string; badge?: string; price: number; currency: string; interval: 'month' | 'year' | 'once';
  isFree: boolean; active: boolean; highlighted: boolean; order: number; features: string[]; limits: Record<string, number | null>; subscribers: number; pending: number;
};
type Draft = Record<string, { features: string[]; limits: Record<string, number | null> }>;

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'TND', 'MAD', 'DZD', 'XOF'];
const unitOf = (f: Feature) => (f.unit || '').replace('(s)', 's');

export default function Plans() {
  const plans = useData<Plan[]>(() => api.get('/plans'));
  const features = useData<Feature[]>(() => api.get('/features'));
  const [draft, setDraft] = useState<Draft>({});
  const [edit, setEdit] = useState<Plan | 'new' | null>(null);
  const { confirm } = useFeedback();
  const { run, busy } = useAction();
  const list = plans.data || [];

  // Brouillon de la grille : repart des formules enregistrées à chaque rechargement.
  useEffect(() => {
    if (!plans.data) return;
    setDraft(Object.fromEntries(plans.data.map((p) => [p.id, { features: [...p.features], limits: { ...p.limits } }])));
  }, [plans.data]);

  const changed = useMemo(
    () => list.filter((p) => draft[p.id] && (JSON.stringify([...draft[p.id].features].sort()) !== JSON.stringify([...p.features].sort()) || (features.data || []).some((f) => f.kind === 'limit' && (draft[p.id].limits[f.key] ?? null) !== (p.limits?.[f.key] ?? null)))),
    [list, draft, features.data]
  );

  const groups = useMemo(() => {
    const out: { group: string; items: Feature[] }[] = [];
    for (const f of features.data || []) {
      const g = out.find((x) => x.group === f.group);
      if (g) g.items.push(f);
      else out.push({ group: f.group, items: [f] });
    }
    return out;
  }, [features.data]);

  const toggle = (planId: string, key: string, on: boolean) =>
    setDraft((d) => ({ ...d, [planId]: { ...d[planId], features: on ? [...new Set([...d[planId].features, key])] : d[planId].features.filter((k) => k !== key) } }));
  const setLimit = (planId: string, key: string, v: number | null) => setDraft((d) => ({ ...d, [planId]: { ...d[planId], limits: { ...d[planId].limits, [key]: v } } }));

  const saveMatrix = async () => {
    const ok = await run(async () => {
      for (const p of changed) await api.patch(`/plans/${p.id}`, draft[p.id]);
    }, changed.length > 1 ? `${changed.length} formules enregistrées` : 'Formule enregistrée');
    if (ok) plans.reload();
  };

  const toggleActive = async (p: Plan) => {
    if (p.active && !(await confirm({ title: `Ne plus proposer « ${p.name} » ?`, text: `Elle disparaît de l’app pour les nouvelles demandes. Les ${p.subscribers} abonné(s) actuels la gardent jusqu’à la fin de leur abonnement.`, action: 'Désactiver' }))) return;
    if (await run(() => api.patch(`/plans/${p.id}`, { active: !p.active }), p.active ? 'Formule désactivée' : 'Formule proposée à nouveau')) plans.reload();
  };
  const remove = async (p: Plan) => {
    if (!(await confirm({ title: `Supprimer « ${p.name} » ?`, text: 'La formule et ses réglages sont supprimés définitivement.', action: 'Supprimer', danger: true }))) return;
    if (await run(() => api.del(`/plans/${p.id}`), 'Formule supprimée')) plans.reload();
  };

  if ((plans.loading && !plans.data) || (features.loading && !features.data)) return <Loading />;

  return (
    <div className="stack">
      <PageHead title="Formules et accès" sub="Vous fixez les tarifs et choisissez ce que chaque formule ouvre. Les changements s’appliquent tout de suite dans l’app.">
        <button className="btn btn-primary" onClick={() => setEdit('new')}>
          <Icon name="plus" size={16} /> Nouvelle formule
        </button>
      </PageHead>
      <ErrorBox text={plans.error || features.error} />

      <div className="plan-cards">
        {list.map((p) => (
          <div key={p.id} className={`card plan-card${p.active ? '' : ' off'}`} style={p.highlighted ? { borderColor: 'var(--brand)' } : undefined}>
            <div className="row">
              <h2>{p.name}</h2>
              <span className="spacer" />
              {p.isFree ? <Badge tone="neutral">Par défaut</Badge> : null}
              {p.highlighted ? <Badge tone="brand">Mise en avant</Badge> : null}
              {!p.active ? <Badge tone="neutral">Non proposée</Badge> : null}
            </div>
            <div className="price">
              {p.isFree ? 'Gratuit' : money(p.price, p.currency)} {p.isFree ? null : <small>{INTERVAL[p.interval]}</small>}
            </div>
            {p.badge ? <div><Badge tone="good">{p.badge}</Badge></div> : null}
            <p className="muted">{p.description || 'Pas de description.'}</p>
            <div className="small">
              {p.isFree ? (
                <span className="muted">Toute famille sans abonnement actif</span>
              ) : (
                <Link to="/abonnements?tab=current">
                  {p.subscribers} abonné{p.subscribers > 1 ? 's' : ''}
                </Link>
              )}
              {p.pending ? <span> · <Link to="/abonnements">{p.pending} demande{p.pending > 1 ? 's' : ''}</Link></span> : null}
            </div>
            <div className="row" style={{ marginTop: 'auto' }}>
              <button className="btn btn-sm" onClick={() => setEdit(p)}>
                <Icon name="edit" size={14} /> Modifier
              </button>
              {!p.isFree ? (
                <button className="btn btn-sm btn-ghost" onClick={() => toggleActive(p)} disabled={busy}>
                  {p.active ? 'Ne plus proposer' : 'Proposer à nouveau'}
                </button>
              ) : null}
              {!p.isFree && !p.subscribers && !p.pending ? (
                <button className="btn btn-sm btn-ghost btn-danger" onClick={() => remove(p)} aria-label={`Supprimer ${p.name}`}>
                  <Icon name="trash" size={14} />
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Fonctions par formule</h2>
            <div className="sub">Cochez ce que chaque formule ouvre et fixez ses limites. Le contrôle parental, les alertes et la sécurité restent gratuits pour tous.</div>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th>Fonction</th>
                {list.map((p) => (
                  <th key={p.id} className="plan-col">
                    {p.name}
                    <div className="cell-sub" style={{ fontWeight: 400 }}>{p.isFree ? 'gratuite' : `${money(p.price, p.currency)} ${INTERVAL[p.interval]}`}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <FeatureGroup key={g.group} group={g} plans={list} draft={draft} toggle={toggle} setLimit={setLimit} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {changed.length ? (
        <div className="unsaved" role="status">
          <Icon name="alert" size={16} />
          <span style={{ flex: 1 }}>
            Modifications non enregistrées : {changed.map((p) => p.name).join(', ')}
          </span>
          <button className="btn btn-ghost" style={{ color: 'inherit' }} onClick={() => plans.data && setDraft(Object.fromEntries(plans.data.map((p) => [p.id, { features: [...p.features], limits: { ...p.limits } }])))}>
            Annuler
          </button>
          <button className="btn btn-brand" onClick={saveMatrix} disabled={busy}>
            Enregistrer
          </button>
        </div>
      ) : null}

      {edit ? <PlanModal plan={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); plans.reload(); }} /> : null}
    </div>
  );
}

function FeatureGroup({ group, plans, draft, toggle, setLimit }: { group: { group: string; items: Feature[] }; plans: Plan[]; draft: Draft; toggle: (p: string, k: string, on: boolean) => void; setLimit: (p: string, k: string, v: number | null) => void }) {
  return (
    <>
      <tr className="group-row">
        <td colSpan={plans.length + 1}>{group.group}</td>
      </tr>
      {group.items.map((f) => (
        <tr key={f.key}>
          <td>
            <div className="cell-main">{f.label}</div>
            {f.description ? <div className="cell-sub">{f.description}</div> : null}
          </td>
          {plans.map((p) => {
            const d = draft[p.id];
            if (!d) return <td key={p.id} />;
            if (f.kind === 'bool') {
              return (
                <td key={p.id} className="cell">
                  <Switch checked={d.features.includes(f.key)} onChange={(on) => toggle(p.id, f.key, on)} label={`${f.label} dans ${p.name}`} />
                </td>
              );
            }
            const v = d.limits[f.key];
            const unlimited = v === null || v === undefined;
            return (
              <td key={p.id} className="cell">
                <div className="limit-input">
                  {unlimited ? (
                    <button className="btn btn-sm" onClick={() => setLimit(p.id, f.key, 1)} title="Fixer une limite">Illimité</button>
                  ) : (
                    <>
                      <input className="input num" type="number" min={0} value={v} onChange={(e) => setLimit(p.id, f.key, e.target.value === '' ? 0 : Math.max(0, Math.floor(Number(e.target.value))))} aria-label={`${f.label} dans ${p.name}`} />
                      <button className="btn btn-sm btn-ghost" onClick={() => setLimit(p.id, f.key, null)} title="Rendre illimité" aria-label="Rendre illimité">∞</button>
                    </>
                  )}
                </div>
                {!unlimited ? <div className="cell-sub">{unitOf(f)}</div> : null}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function PlanModal({ plan, onClose, onDone }: { plan: Plan | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({
    name: plan?.name || '', key: plan?.key || '', description: plan?.description || '', badge: plan?.badge || '', price: String(plan?.price ?? ''), currency: plan?.currency || 'EUR',
    interval: plan?.interval || 'month', order: String(plan?.order ?? ''), active: plan?.active ?? true, highlighted: plan?.highlighted ?? false,
  });
  const { run, busy } = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const free = !!plan?.isFree;
  const save = async () => {
    const body: any = { name: f.name, description: f.description, badge: f.badge, highlighted: f.highlighted, currency: f.currency };
    if (f.key) body.key = f.key;
    if (f.order !== '') body.order = Number(f.order);
    if (!free) Object.assign(body, { price: Number(f.price || 0), interval: f.interval, active: f.active });
    const ok = await run(() => (plan ? api.patch(`/plans/${plan.id}`, body) : api.post('/plans', body)), plan ? 'Formule mise à jour' : 'Formule créée : choisissez ses fonctions dans la grille');
    if (ok) onDone();
  };
  return (
    <Modal title={plan ? `Modifier « ${plan.name} »` : 'Nouvelle formule'} sub={plan && !free && plan.subscribers ? `Les ${plan.subscribers} abonné(s) actuels gardent le prix qu’ils ont payé ; le nouveau tarif vaut pour les prochaines demandes.` : undefined} onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || !f.name.trim()}>{plan ? 'Enregistrer' : 'Créer la formule'}</button>
      </>
    }>
      <div className="form-grid">
        <label className="field">
          <span>Nom affiché</span>
          <input className="input" value={f.name} onChange={set('name')} placeholder="Famille" autoFocus />
        </label>
        <label className="field">
          <span>Clé <span className="hint">(technique)</span></span>
          <input className="input" value={f.key} onChange={set('key')} placeholder="créée à partir du nom" />
        </label>
      </div>
      <label className="field">
        <span>Description <span className="hint">(affichée aux parents)</span></span>
        <textarea className="textarea" value={f.description} onChange={set('description')} rows={2} style={{ minHeight: 64 }} />
      </label>
      {free ? (
        <p className="muted small">La formule gratuite reste à 0 € et toujours proposée : c’est celle des familles sans abonnement.</p>
      ) : (
        <div className="form-grid">
          <label className="field">
            <span>Prix</span>
            <input className="input num" type="number" min={0} step="0.01" value={f.price} onChange={set('price')} placeholder="6.99" />
          </label>
          <label className="field">
            <span>Devise</span>
            <select className="select" value={f.currency} onChange={set('currency')}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Période</span>
            <select className="select" value={f.interval} onChange={set('interval')}>
              <option value="month">Par mois</option>
              <option value="year">Par an</option>
              <option value="once">Une seule fois (à vie)</option>
            </select>
          </label>
        </div>
      )}
      <div className="form-grid">
        <label className="field">
          <span>Étiquette <span className="hint">(facultative)</span></span>
          <input className="input" value={f.badge} onChange={set('badge')} placeholder="2 mois offerts" />
        </label>
        <label className="field">
          <span>Ordre d’affichage</span>
          <input className="input num" type="number" value={f.order} onChange={set('order')} />
        </label>
      </div>
      <label className="check-row">
        <Switch checked={f.highlighted} onChange={(v) => setF({ ...f, highlighted: v })} label="Mettre en avant" /> Mettre en avant dans l’app
      </label>
      {!free ? (
        <label className="check-row">
          <Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Proposée aux parents" /> Proposée aux parents
        </label>
      ) : null}
    </Modal>
  );
}
