import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Page } from '../api';
import { Avatar, Badge, Empty, ErrorBox, Loading, PageHead, Pager, SearchInput, useData, useDebounced } from '../components/ui';
import { fmtDate, fmtRelative } from '../format';

export default function Users() {
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [role, setRole] = useState('');
  const [disabled, setDisabled] = useState(false);
  const [page, setPage] = useState(1);
  const nav = useNavigate();
  const { data, error, loading } = useData<Page>(() => api.get(`/users?page=${page}&q=${encodeURIComponent(dq)}&role=${role}${disabled ? '&disabled=1' : ''}`), [page, dq, role, disabled]);
  return (
    <div>
      <PageHead title="Comptes adultes" sub="Parents et proches inscrits sur Tiloo." />
      <div className="toolbar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Nom ou e-mail…" />
        <select className="select" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Rôle">
          <option value="">Parents et proches</option>
          <option value="parent">Parents</option>
          <option value="relative">Proches</option>
        </select>
        <label className="check-row small">
          <input type="checkbox" checked={disabled} onChange={(e) => { setDisabled(e.target.checked); setPage(1); }} /> Suspendus seulement
        </label>
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty icon="users">Aucun compte trouvé.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Compte</th><th>Rôle</th><th>Famille</th><th>Dernière connexion</th><th>Inscrit le</th></tr>
              </thead>
              <tbody>
                {data.items.map((u: any) => (
                  <tr key={u.id} className="clickable" onClick={() => nav(`/comptes/${u.id}`)}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Avatar name={u.name} color={u.color} />
                        <div>
                          <div className="cell-main">{u.name} {u.disabledAt ? <Badge tone="critical">Suspendu</Badge> : null}</div>
                          <div className="cell-sub">{u.email || 'sans e-mail'}</div>
                        </div>
                      </div>
                    </td>
                    <td>{u.role === 'parent' ? 'Parent' : `Proche${u.relation && u.relation !== 'Proche' ? ` (${u.relation})` : ''}`}</td>
                    <td>{u.family ? <>{u.family.name} {u.family.suspendedAt ? <Badge tone="critical">Suspendue</Badge> : null}</> : <span className="muted">—</span>}</td>
                    <td className="nowrap">{fmtRelative(u.lastLoginAt)}</td>
                    <td className="nowrap">{fmtDate(u.createdAt)}</td>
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
