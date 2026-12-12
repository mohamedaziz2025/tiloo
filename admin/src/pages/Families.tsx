import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Page } from '../api';
import { Badge, Empty, ErrorBox, Loading, PageHead, Pager, SearchInput, useData, useDebounced } from '../components/ui';
import { fmtDate, fmtRelative } from '../format';

export default function Families() {
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [plan, setPlan] = useState('');
  const [suspended, setSuspended] = useState(false);
  const [page, setPage] = useState(1);
  const nav = useNavigate();
  const plans = useData<any[]>(() => api.get('/plans'));
  const { data, error, loading } = useData<Page>(() => api.get(`/families?page=${page}&q=${encodeURIComponent(dq)}&plan=${plan}${suspended ? '&suspended=1' : ''}`), [page, dq, plan, suspended]);
  const planName = (key: string) => plans.data?.find((p) => p.key === key)?.name || key;
  return (
    <div>
      <PageHead title="Familles" sub="Chaque famille regroupe ses parents, ses proches et ses enfants." />
      <div className="toolbar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Nom, e-mail d’un parent, prénom ou code ami d’un enfant…" />
        <select className="select" value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }} aria-label="Formule">
          <option value="">Toutes les formules</option>
          {(plans.data || []).map((p) => <option key={p.id} value={p.key}>{p.name}</option>)}
        </select>
        <label className="check-row small">
          <input type="checkbox" checked={suspended} onChange={(e) => { setSuspended(e.target.checked); setPage(1); }} /> Suspendues seulement
        </label>
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty icon="home2">Aucune famille trouvée.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Famille</th>
                  <th>Parents</th>
                  <th>Enfants</th>
                  <th>Formule</th>
                  <th>Dernière activité</th>
                  <th>Inscrite le</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((f: any) => (
                  <tr key={f.id} className="clickable" onClick={() => nav(`/familles/${f.id}`)}>
                    <td>
                      <div className="cell-main">{f.name}</div>
                      <div className="cell-sub">{f.membersCount} adulte{f.membersCount > 1 ? 's' : ''}</div>
                    </td>
                    <td>
                      {f.parents.map((p: any) => (
                        <div key={p.id}>
                          {p.name} <span className="cell-sub">{p.email}</span>
                        </div>
                      ))}
                    </td>
                    <td>{f.children.map((c: any) => c.firstName).join(', ') || <span className="muted">—</span>}</td>
                    <td>
                      <div className="row" style={{ gap: 4 }}>
                        {f.suspendedAt ? <Badge tone="critical">Suspendue</Badge> : null}
                        <Badge tone={f.subscription ? 'good' : 'neutral'}>{planName(f.plan)}</Badge>
                        {f.pending ? <Badge tone="warning">Demande : {f.pending.planName}</Badge> : null}
                      </div>
                      {f.subscription?.endsAt ? <div className="cell-sub">jusqu’au {fmtDate(f.subscription.endsAt)}</div> : null}
                    </td>
                    <td className="nowrap">{fmtRelative(f.lastActiveAt)}</td>
                    <td className="nowrap">{fmtDate(f.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data ? <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} /> : null}
      </div>
    </div>
  );
}
