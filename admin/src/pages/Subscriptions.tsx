import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, type Page } from '../api';
import { refreshCounts } from '../events';
import Icon from '../components/Icon';
import { ActivateModal, EditSubModal, GrantModal } from '../components/SubscriptionModals';
import { Badge, Empty, ErrorBox, Loading, PageHead, Pager, SearchInput, Tabs, useAction, useData, useDebounced, useFeedback } from '../components/ui';
import { fmtDate, fmtRelative, METHOD_LABEL, money, INTERVAL_SHORT, SUB_STATUS } from '../format';

type Tab = 'pending' | 'current' | 'history';
const HISTORY = [
  { key: '', label: 'Expirés, annulés et refusés' },
  { key: 'expired', label: 'Expirés' },
  { key: 'canceled', label: 'Annulés' },
  { key: 'refused', label: 'Refusés' },
];

export default function Subscriptions() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'pending';
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [page, setPage] = useState(1);
  const [hist, setHist] = useState('');
  const [modal, setModal] = useState<{ kind: 'activate' | 'edit' | 'grant'; sub?: any } | null>(null);
  const { confirm } = useFeedback();
  const { run } = useAction();
  const status = tab === 'pending' ? 'pending' : tab === 'current' ? 'current' : hist || 'history';
  const counts = useData(() => api.get('/stats'), []);
  const { data, error, loading, reload } = useData<Page>(
    () => api.get(`/subscriptions?page=${page}&status=${status}&q=${encodeURIComponent(dq)}`),
    [tab, page, dq, hist]
  );
  const done = () => {
    setModal(null);
    reload();
    counts.reload();
  };
  const setTab = (t: Tab) => {
    setPage(1);
    setParams(t === 'pending' ? {} : { tab: t });
  };

  const refuse = async (s: any) => {
    if (!(await confirm({ title: 'Refuser la demande ?', text: `La famille ${s.family?.name || ''} reste en formule gratuite. Elle pourra refaire une demande.`, action: 'Refuser', danger: true }))) return;
    if (await run(() => api.post(`/subscriptions/${s.id}/refuse`), 'Demande refusée')) {
      refreshCounts();
      done();
    }
  };
  const cancel = async (s: any) => {
    if (!(await confirm({ title: 'Annuler l’abonnement ?', text: `${s.family?.name || 'La famille'} repasse tout de suite en formule gratuite. Les fonctions premium seront fermées.`, action: 'Annuler l’abonnement', danger: true }))) return;
    if (await run(() => api.post(`/subscriptions/${s.id}/cancel`), 'Abonnement annulé')) done();
  };

  const items = data?.items || [];

  return (
    <div>
      <PageHead title="Abonnements" sub="Les parents choisissent une formule dans l’app ; vous l’activez à réception du paiement.">
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'grant' })}>
          <Icon name="gift" size={16} /> Attribuer une formule
        </button>
      </PageHead>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { key: 'pending', label: 'Demandes', count: counts.data?.subscriptions.pending },
          { key: 'current', label: 'En cours' },
          { key: 'history', label: 'Historique' },
        ]}
      />
      <div className="toolbar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Famille, parent, e-mail…" />
        {tab === 'history' ? (
          <select className="select" value={hist} onChange={(e) => { setHist(e.target.value); setPage(1); }} aria-label="Statut">
            {HISTORY.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}
          </select>
        ) : null}
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? (
          <Loading />
        ) : !items.length ? (
          <Empty icon={tab === 'pending' ? 'check' : 'card'}>
            {tab === 'pending' ? 'Aucune demande en attente.' : tab === 'current' ? 'Aucun abonnement en cours.' : 'Aucun abonnement dans l’historique.'}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Famille</th>
                  <th>Formule</th>
                  <th className="r">Montant</th>
                  <th>Statut</th>
                  <th>{tab === 'pending' ? 'Demandée' : 'Période'}</th>
                  <th>Paiement</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((s: any) => {
                  const st = SUB_STATUS[s.status] || SUB_STATUS.canceled;
                  return (
                    <tr key={s.id}>
                      <td>
                        {s.family ? <Link to={`/familles/${s.family.id}`} className="cell-main" style={{ textDecoration: 'none' }}>{s.family.name}</Link> : <span className="muted">Famille supprimée</span>}
                        <div className="cell-sub">{s.parents.map((p: any) => p.email).join(', ') || '—'}</div>
                      </td>
                      <td>
                        <div className="cell-main">{s.planName}</div>
                        <div className="cell-sub">{INTERVAL_SHORT[s.interval] ? `facturation ${INTERVAL_SHORT[s.interval].replace('/ ', 'par ')}` : ''}</div>
                      </td>
                      <td className="r num nowrap">{money(s.price, s.currency)}</td>
                      <td>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="nowrap">
                        {s.status === 'pending' ? (
                          <span>{fmtRelative(s.createdAt)}</span>
                        ) : (
                          <>
                            <div>{s.startedAt ? fmtDate(s.startedAt) : '—'} → {s.endsAt ? fmtDate(s.endsAt) : 'sans fin'}</div>
                            {s.handledBy ? <div className="cell-sub">par {s.handledBy.name}</div> : null}
                          </>
                        )}
                      </td>
                      <td>
                        <div>{METHOD_LABEL[s.method] || s.method || '—'}</div>
                        {s.note ? <div className="cell-sub" title={s.note} style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.note}</div> : null}
                      </td>
                      <td className="r nowrap">
                        {s.status === 'pending' ? (
                          <div className="row" style={{ justifyContent: 'flex-end' }}>
                            <button className="btn btn-sm btn-ghost" onClick={() => refuse(s)}>Refuser</button>
                            <button className="btn btn-sm btn-primary" onClick={() => setModal({ kind: 'activate', sub: s })}>Activer</button>
                          </div>
                        ) : s.current ? (
                          <div className="row" style={{ justifyContent: 'flex-end' }}>
                            <button className="btn btn-sm btn-ghost btn-danger" onClick={() => cancel(s)}>Annuler</button>
                            <button className="btn btn-sm" onClick={() => setModal({ kind: 'edit', sub: s })}>Modifier</button>
                          </div>
                        ) : s.family ? (
                          <button className="btn btn-sm" onClick={() => setModal({ kind: 'activate', sub: s })}>Réactiver</button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data ? <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} /> : null}
      </div>
      {modal?.kind === 'activate' ? <ActivateModal sub={modal.sub} onClose={() => setModal(null)} onDone={done} /> : null}
      {modal?.kind === 'edit' ? <EditSubModal sub={modal.sub} onClose={() => setModal(null)} onDone={done} /> : null}
      {modal?.kind === 'grant' ? <GrantModal onClose={() => setModal(null)} onDone={done} /> : null}
    </div>
  );
}
