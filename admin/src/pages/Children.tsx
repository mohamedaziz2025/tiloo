import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Page } from '../api';
import { Avatar, Empty, ErrorBox, Loading, PageHead, Pager, SearchInput, useData, useDebounced } from '../components/ui';
import { ageOf, fmtRelative } from '../format';

export default function Children() {
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [page, setPage] = useState(1);
  const nav = useNavigate();
  const { data, error, loading } = useData<Page>(() => api.get(`/children?page=${page}&q=${encodeURIComponent(dq)}`), [page, dq]);
  return (
    <div>
      <PageHead title="Enfants" sub="Profils des 8-14 ans. Les conversations privées restent privées : seuls les messages signalés remontent en modération." />
      <div className="toolbar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Prénom, pseudo ou code ami…" />
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty icon="smile">Aucun enfant trouvé.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Enfant</th><th>Âge</th><th>Famille</th><th className="r">Étoiles</th><th className="r">Trophées</th><th>Code ami</th><th>Vu</th></tr>
              </thead>
              <tbody>
                {data.items.map((c: any) => (
                  <tr key={c.id} className="clickable" onClick={() => nav(`/enfants/${c.id}`)}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Avatar name={c.firstName} color={c.color} />
                        <div>
                          <div className="cell-main">{c.firstName}</div>
                          {c.pseudo ? <div className="cell-sub">{c.pseudo}</div> : null}
                        </div>
                      </div>
                    </td>
                    <td className="nowrap">{ageOf(c) ?? '?'} ans · {c.grade}</td>
                    <td>{c.family?.name || '—'}</td>
                    <td className="r num">{c.stars}</td>
                    <td className="r num">{c.trophies || 0}</td>
                    <td><code>{c.friendCode}</code></td>
                    <td className="nowrap">{fmtRelative(c.lastSeenAt)}</td>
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
