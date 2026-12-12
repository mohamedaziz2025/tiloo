import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import Icon from '../components/Icon';
import { EditSubModal, GrantModal } from '../components/SubscriptionModals';
import { Avatar, Badge, ErrorBox, Loading, Modal, PageHead, useAction, useData, useFeedback } from '../components/ui';
import { ageOf, fmtDate, fmtRelative, METHOD_LABEL, money, ROLE_LABEL, SUB_STATUS } from '../format';

const LIMIT_LABEL: Record<string, string> = { maxChildren: 'Profils enfants', activeMissions: 'Missions en cours (par enfant, au plus)', reelSources: 'Sources de reels (par enfant, au plus)' };

export default function FamilyDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useData(() => api.get(`/families/${id}`), [id]);
  const features = useData<any[]>(() => api.get('/features'));
  const [modal, setModal] = useState<'grant' | 'rename' | { edit: any } | null>(null);
  const { confirm } = useFeedback();
  const { run, busy } = useAction();
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorBox text={error} />;
  const { family, members, children, subscriptions, access, usage, counts } = data;
  const current = subscriptions.find((s: any) => s.status === 'active' && (!s.endsAt || new Date(s.endsAt) > new Date()));
  const pending = subscriptions.find((s: any) => s.status === 'pending');

  const suspend = async () => {
    const on = !family.suspendedAt;
    if (on && !(await confirm({ title: `Suspendre ${family.name} ?`, text: 'Parents, proches et enfants sont déconnectés tout de suite et ne peuvent plus se connecter. Les données sont conservées.', action: 'Suspendre', danger: true }))) return;
    if (await run(() => api.patch(`/families/${id}`, { suspended: on }), on ? 'Famille suspendue' : 'Famille réactivée')) reload();
  };
  const remove = async () => {
    if (!(await confirm({ title: `Supprimer ${family.name} ?`, text: 'Les comptes, les enfants, les vidéos, les messages et toutes les données de la famille sont effacés définitivement.', action: 'Tout supprimer', danger: true, typed: 'SUPPRIMER' }))) return;
    if (await run(() => api.del(`/families/${id}`), 'Famille supprimée')) nav('/familles');
  };
  const cancel = async (s: any) => {
    if (!(await confirm({ title: 'Annuler l’abonnement ?', text: 'La famille repasse tout de suite en formule gratuite.', action: 'Annuler l’abonnement', danger: true }))) return;
    if (await run(() => api.post(`/subscriptions/${s.id}/cancel`), 'Abonnement annulé')) reload();
  };

  const bools = (features.data || []).filter((f) => f.kind === 'bool');
  return (
    <div className="stack">
      <PageHead title={family.name} sub={`Inscrite le ${fmtDate(family.createdAt)} · ${counts.missions} missions · ${counts.videos} vidéos · ${counts.reels} reels gardés`} back={{ to: '/familles', label: 'Familles' }}>
        {family.suspendedAt ? <Badge tone="critical" icon="pause">Suspendue le {fmtDate(family.suspendedAt)}</Badge> : null}
        <button className="btn" onClick={() => setModal('rename')}><Icon name="edit" size={15} /> Renommer</button>
        <button className="btn" onClick={suspend} disabled={busy}>{family.suspendedAt ? <><Icon name="play" size={15} /> Réactiver</> : <><Icon name="pause" size={15} /> Suspendre</>}</button>
        <button className="btn btn-danger" onClick={remove} disabled={busy}><Icon name="trash" size={15} /> Supprimer</button>
      </PageHead>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Formule</h2>
            <Badge tone={access.status === 'active' ? 'good' : 'neutral'}>{access.plan.name}</Badge>
            <span className="spacer" />
            <button className="btn btn-sm btn-primary" onClick={() => setModal('grant')}><Icon name="gift" size={14} /> Attribuer</button>
          </div>
          <div className="card-pad stack" style={{ gap: 14 }}>
            {current ? (
              <dl className="kv">
                <dt>Abonnement</dt>
                <dd>{money(current.price, current.currency)} · {METHOD_LABEL[current.method] || current.method || '—'}</dd>
                <dt>Période</dt>
                <dd>{fmtDate(current.startedAt)} → {current.endsAt ? fmtDate(current.endsAt) : 'sans date de fin'}</dd>
                {current.note ? <><dt>Note</dt><dd>{current.note}</dd></> : null}
              </dl>
            ) : (
              <p className="muted">Pas d’abonnement actif : la famille a les fonctions de la formule gratuite.</p>
            )}
            {current ? (
              <div className="row">
                <button className="btn btn-sm" onClick={() => setModal({ edit: { ...current, family } })}>Modifier ou prolonger</button>
                <button className="btn btn-sm btn-ghost btn-danger" onClick={() => cancel(current)}>Annuler l’abonnement</button>
              </div>
            ) : null}
            {pending ? (
              <div className="row">
                <Badge tone="warning" icon="clock">Demande en attente : {pending.planName}</Badge>
                <Link className="small" to="/abonnements">Traiter la demande</Link>
              </div>
            ) : null}
            <div>
              <h3 style={{ marginBottom: 8 }}>Ce que la formule ouvre</h3>
              <div className="row" style={{ gap: 6 }}>
                {bools.map((f) => (
                  <Badge key={f.key} tone={access.features[f.key] ? 'good' : 'neutral'} icon={access.features[f.key] ? 'check' : 'lock'}>{f.label}</Badge>
                ))}
              </div>
            </div>
            <dl className="kv">
              {Object.keys(LIMIT_LABEL).map((k) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{LIMIT_LABEL[k]}</dt>
                  <dd className="num">
                    {usage[k]} / {access.limits[k] === null ? '∞' : access.limits[k]}
                    {access.limits[k] !== null && usage[k] >= access.limits[k] ? <> <Badge tone="warning">limite atteinte</Badge></> : null}
                  </dd>
                </div>
              ))}
              <dt>Reels par jour</dt>
              <dd>{access.limits.dailyReels === null ? 'quota du parent' : `${access.limits.dailyReels} au plus`}</dd>
            </dl>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Membres</h2></div>
          <table className="table">
            <tbody>
              {members.map((u: any) => (
                <tr key={u.id} className="clickable" onClick={() => nav(`/comptes/${u.id}`)}>
                  <td>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <Avatar name={u.name} color={u.color} />
                      <div>
                        <div className="cell-main">{u.name} {u.disabledAt ? <Badge tone="critical">Suspendu</Badge> : null}</div>
                        <div className="cell-sub">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{u.role === 'parent' ? 'Parent' : u.relation || ROLE_LABEL[u.role]}</td>
                  <td className="r cell-sub nowrap">vu {fmtRelative(u.lastLoginAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-head" style={{ borderTop: '1px solid var(--line)' }}><h2>Enfants</h2></div>
          {children.length ? (
            <table className="table">
              <tbody>
                {children.map((c: any) => (
                  <tr key={c.id} className="clickable" onClick={() => nav(`/enfants/${c.id}`)}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Avatar name={c.firstName} color={c.color} />
                        <div>
                          <div className="cell-main">{c.firstName}{c.pseudo ? <span className="cell-sub"> · {c.pseudo}</span> : null}</div>
                          <div className="cell-sub">{ageOf(c) ?? '?'} ans · {c.grade}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num nowrap"><Icon name="star" size={13} /> {c.stars}</td>
                    <td className="r cell-sub nowrap">vu {fmtRelative(c.lastSeenAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="card-pad muted">Aucun enfant.</p>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Historique des abonnements</h2></div>
        {subscriptions.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Formule</th><th className="r">Montant</th><th>Statut</th><th>Période</th><th>Paiement</th><th>Traité par</th></tr>
              </thead>
              <tbody>
                {subscriptions.map((s: any) => (
                  <tr key={s.id}>
                    <td className="cell-main">{s.planName}</td>
                    <td className="r num">{money(s.price, s.currency)}</td>
                    <td><Badge tone={SUB_STATUS[s.status]?.tone}>{SUB_STATUS[s.status]?.label}</Badge></td>
                    <td className="nowrap">{s.status === 'pending' ? `demandée ${fmtRelative(s.createdAt)}` : `${fmtDate(s.startedAt)} → ${s.endsAt ? fmtDate(s.endsAt) : 'sans fin'}`}</td>
                    <td>{METHOD_LABEL[s.method] || s.method || '—'}{s.note ? <div className="cell-sub">{s.note}</div> : null}</td>
                    <td className="cell-sub">{s.handledBy?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="card-pad muted">Aucun abonnement pour le moment.</p>
        )}
      </section>

      {modal === 'grant' ? <GrantModal family={{ id: family.id, name: family.name }} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
      {modal && typeof modal === 'object' ? <EditSubModal sub={modal.edit} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
      {modal === 'rename' ? <RenameModal family={family} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
    </div>
  );
}

function RenameModal({ family, onClose, onDone }: { family: any; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(family.name);
  const { run, busy } = useAction();
  return (
    <Modal title="Renommer la famille" onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" disabled={busy || !name.trim()} onClick={async () => (await run(() => api.patch(`/families/${family.id}`, { name }), 'Famille renommée')) && onDone()}>Enregistrer</button>
      </>
    }>
      <label className="field">
        <span>Nom</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
    </Modal>
  );
}
