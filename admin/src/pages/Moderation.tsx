import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, mediaUrl, type Page } from '../api';
import { refreshCounts } from '../events';
import { Badge, Empty, ErrorBox, Loading, PageHead, Pager, Tabs, useAction, useData, useFeedback } from '../components/ui';
import { fmtDateTime, fmtRelative, type Tone } from '../format';

type Tab = 'alerts' | 'videos' | 'messages' | 'posts';
const LEVEL: Record<string, { label: string; tone: Tone }> = {
  urgent: { label: 'Urgent', tone: 'critical' },
  watch: { label: 'À surveiller', tone: 'warning' },
  info: { label: 'Info', tone: 'info' },
};
const VIDEO_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'À valider par le parent', tone: 'warning' },
  published: { label: 'Publiée', tone: 'good' },
  refused: { label: 'Refusée', tone: 'neutral' },
  hidden: { label: 'Masquée', tone: 'neutral' },
  removed: { label: 'Retirée', tone: 'neutral' },
  blocked: { label: 'Bloquée', tone: 'critical' },
  draft: { label: 'Brouillon', tone: 'neutral' },
};

export default function Moderation() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'alerts';
  return (
    <div>
      <PageHead title="Modération" sub="Alertes de sécurité, vidéos des enfants, messages signalés et publications de la communauté des parents." />
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setParams(t === 'alerts' ? {} : { tab: t })}
        items={[
          { key: 'alerts', label: 'Alertes' },
          { key: 'videos', label: 'Vidéos des enfants' },
          { key: 'messages', label: 'Messages' },
          { key: 'posts', label: 'Communauté' },
        ]}
      />
      {tab === 'alerts' ? <Alerts /> : tab === 'videos' ? <Videos /> : tab === 'messages' ? <Messages /> : <Posts />}
    </div>
  );
}

function Alerts() {
  const [status, setStatus] = useState('open');
  const [level, setLevel] = useState('');
  const [page, setPage] = useState(1);
  const { run } = useAction();
  const { data, error, loading, reload } = useData<Page>(() => api.get(`/alerts?page=${page}&status=${status}&level=${level}`), [page, status, level]);
  const resolve = async (a: any, reopen = false) => {
    if (await run(() => api.post(`/alerts/${a.id}/resolve`, { reopen }), reopen ? 'Alerte rouverte' : 'Alerte marquée comme traitée')) {
      reload();
      refreshCounts();
    }
  };
  return (
    <>
      <div className="toolbar">
        <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Statut">
          <option value="open">Ouvertes</option>
          <option value="resolved">Traitées</option>
          <option value="">Toutes</option>
        </select>
        <select className="select" value={level} onChange={(e) => { setLevel(e.target.value); setPage(1); }} aria-label="Niveau">
          <option value="">Tous les niveaux</option>
          <option value="urgent">Urgentes</option>
          <option value="watch">À surveiller</option>
          <option value="info">Info</option>
        </select>
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? <Loading /> : !data?.items.length ? <Empty icon="shield">Aucune alerte.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Niveau</th><th>Alerte</th><th>Enfant</th><th>Famille</th><th>Quand</th><th /></tr></thead>
              <tbody>
                {data.items.map((a: any) => (
                  <tr key={a.id}>
                    <td><Badge tone={LEVEL[a.level]?.tone} icon={a.level === 'urgent' ? 'alert' : undefined}>{LEVEL[a.level]?.label || a.level}</Badge></td>
                    <td style={{ maxWidth: 420 }}>
                      <div className="cell-main">{a.title}</div>
                      {a.reason ? <div className="cell-sub">{a.reason}</div> : null}
                      {a.message?.text ? <div className="quote small" style={{ marginTop: 6 }}>{a.message.text}</div> : null}
                    </td>
                    <td>{a.child ? <Link to={`/enfants/${a.child.id}`}>{a.child.firstName}</Link> : '—'}{a.otherChild ? <div className="cell-sub">avec {a.otherChild.firstName}</div> : null}</td>
                    <td>{a.family ? <Link to={`/familles/${a.family.id}`}>{a.family.name}</Link> : '—'}</td>
                    <td className="nowrap">{fmtRelative(a.createdAt)}</td>
                    <td className="r">
                      {a.status === 'open' ? (
                        <button className="btn btn-sm" onClick={() => resolve(a)}>Marquer traitée</button>
                      ) : (
                        <button className="btn btn-sm btn-ghost" onClick={() => resolve(a, true)}>Rouvrir</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data ? <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} /> : null}
      </div>
    </>
  );
}

function Videos() {
  const [status, setStatus] = useState('');
  const [reported, setReported] = useState(false);
  const [page, setPage] = useState(1);
  const { run } = useAction();
  const { data, error, loading, reload } = useData<Page>(() => api.get(`/videos?page=${page}&status=${status}${reported ? '&reported=1' : ''}`), [page, status, reported]);
  const set = async (v: any, s: string, msg: string) => {
    if (await run(() => api.patch(`/videos/${v.id}`, { status: s }), msg)) reload();
  };
  return (
    <>
      <div className="toolbar">
        <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Statut">
          <option value="">Tous les statuts</option>
          {Object.entries(VIDEO_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <label className="check-row small">
          <input type="checkbox" checked={reported} onChange={(e) => { setReported(e.target.checked); setPage(1); }} /> Signalées seulement
        </label>
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? <Loading /> : !data?.items.length ? <Empty icon="video">Aucune vidéo.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Vidéo</th><th>Enfant</th><th>Analyse</th><th>Statut</th><th /></tr></thead>
              <tbody>
                {data.items.map((v: any) => (
                  <tr key={v.id}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                        {v.url ? <video className="video-thumb" src={mediaUrl(v.url)} controls preload="none" playsInline /> : null}
                        <div>
                          <div className="cell-main">{v.title || 'Sans titre'}</div>
                          <div className="cell-sub">{fmtDateTime(v.createdAt)}</div>
                          {v.reports?.length ? <div style={{ marginTop: 6 }}><Badge tone="critical" icon="alert">{v.reports.length} signalement(s)</Badge></div> : null}
                          {v.reports?.map((r: any, i: number) => <div key={i} className="cell-sub">« {r.reason || 'sans motif'} »</div>)}
                        </div>
                      </div>
                    </td>
                    <td>{v.child ? <Link to={`/enfants/${v.child.id}`}>{v.child.firstName}</Link> : '—'}<div className="cell-sub">{v.family?.name}</div></td>
                    <td style={{ maxWidth: 240 }}>
                      {v.analysis ? (
                        <>
                          <Badge tone={v.analysis.ok ? 'good' : 'warning'}>{v.analysis.ok ? 'Rien détecté' : 'À vérifier'}</Badge>
                          {v.analysis.summary && v.analysis.summary !== 'Rien détecté' ? <div className="cell-sub">{v.analysis.summary}</div> : null}
                        </>
                      ) : '—'}
                    </td>
                    <td><Badge tone={VIDEO_STATUS[v.status]?.tone}>{VIDEO_STATUS[v.status]?.label || v.status}</Badge></td>
                    <td className="r nowrap">
                      {['published', 'pending'].includes(v.status) ? (
                        <button className="btn btn-sm btn-danger" onClick={() => set(v, 'hidden', 'Vidéo masquée')}>Masquer</button>
                      ) : v.status === 'hidden' ? (
                        <button className="btn btn-sm" onClick={() => set(v, 'published', 'Vidéo republiée')}>Republier</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data ? <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} /> : null}
      </div>
    </>
  );
}

function Messages() {
  const [filter, setFilter] = useState('reported');
  const [page, setPage] = useState(1);
  const { run } = useAction();
  const { data, error, loading, reload } = useData<Page>(() => api.get(`/messages?page=${page}&filter=${filter}`), [page, filter]);
  const set = async (m: any, status: string, msg: string, clearReport = false) => {
    if (await run(() => api.patch(`/messages/${m.id}`, { status, clearReport }), msg)) reload();
  };
  return (
    <>
      <div className="toolbar">
        <select className="select" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} aria-label="Filtre">
          <option value="reported">Signalés par un enfant ou un parent</option>
          <option value="flagged">Repérés par l’analyse automatique</option>
          <option value="blocked">Bloqués</option>
        </select>
        <span className="muted small">Seuls les messages signalés ou repérés sont visibles ici : les conversations restent privées.</span>
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? <Loading /> : !data?.items.length ? <Empty icon="chat">Aucun message.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Message</th><th>Auteur</th><th>Conversation</th><th>Motif</th><th /></tr></thead>
              <tbody>
                {data.items.map((m: any) => (
                  <tr key={m.id}>
                    <td style={{ maxWidth: 380 }}>
                      <div className="quote">{m.text || (m.kind === 'photo' ? 'Photo' : m.kind === 'voice' ? 'Message vocal' : m.kind)}</div>
                      {m.mediaUrl && m.kind === 'photo' ? <img src={mediaUrl(m.mediaUrl)} alt="Photo envoyée" style={{ maxWidth: 160, borderRadius: 8, marginTop: 6 }} /> : null}
                      <div className="cell-sub" style={{ marginTop: 4 }}>{fmtDateTime(m.createdAt)}</div>
                    </td>
                    <td>{m.senderChild ? <Link to={`/enfants/${m.senderChild.id}`}>{m.senderChild.firstName}</Link> : m.senderUser?.name || (m.fromTiloo ? 'Tiloo' : '—')}</td>
                    <td>{m.conversation ? `${m.conversation.title || { direct: 'Discussion à deux', group: 'Groupe', family: 'Famille', tiloo: 'Tiloo' }[m.conversation.kind as string]}` : '—'}</td>
                    <td style={{ maxWidth: 220 }}>
                      {m.reported?.at ? <div><Badge tone="critical">Signalé</Badge> <span className="cell-sub">{m.reported.reason}</span></div> : null}
                      {m.flags?.map((f: any, i: number) => <div key={i} className="cell-sub">{f.type} · {f.level}{f.match ? ` (« ${f.match} »)` : ''}</div>)}
                      <Badge tone={m.status === 'blocked' ? 'critical' : 'neutral'}>{m.status === 'blocked' ? 'Bloqué' : 'Visible'}</Badge>
                    </td>
                    <td className="r nowrap">
                      {m.status === 'blocked' ? (
                        <button className="btn btn-sm" onClick={() => set(m, 'sent', 'Message rétabli', true)}>Rétablir</button>
                      ) : (
                        <div className="row" style={{ justifyContent: 'flex-end' }}>
                          {m.reported?.at ? <button className="btn btn-sm btn-ghost" onClick={() => set(m, 'sent', 'Signalement classé', true)}>Classer</button> : null}
                          <button className="btn btn-sm btn-danger" onClick={() => set(m, 'blocked', 'Message bloqué')}>Bloquer</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data ? <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} /> : null}
      </div>
    </>
  );
}

function Posts() {
  const [filter, setFilter] = useState('reported');
  const [page, setPage] = useState(1);
  const { confirm } = useFeedback();
  const { run } = useAction();
  const { data, error, loading, reload } = useData<Page>(() => api.get(`/posts?page=${page}&filter=${filter}`), [page, filter]);
  const patch = async (p: any, body: any, msg: string) => {
    if (await run(() => api.patch(`/posts/${p.id}`, body), msg)) reload();
  };
  const remove = async (p: any) => {
    if (!(await confirm({ title: 'Supprimer la publication ?', text: 'La question et toutes ses réponses sont supprimées.', action: 'Supprimer', danger: true }))) return;
    if (await run(() => api.del(`/posts/${p.id}`), 'Publication supprimée')) reload();
  };
  return (
    <>
      <div className="toolbar">
        <select className="select" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} aria-label="Filtre">
          <option value="reported">Signalées</option>
          <option value="hidden">Masquées</option>
          <option value="all">Toutes</option>
        </select>
      </div>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? <Loading /> : !data?.items.length ? <Empty icon="chat">Aucune publication.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Publication</th><th>Cercle</th><th>Auteur</th><th>Signalements</th><th /></tr></thead>
              <tbody>
                {data.items.map((p: any) => (
                  <tr key={p.id}>
                    <td style={{ maxWidth: 420 }}>
                      <div className="cell-main">{p.title || 'Sans titre'} {p.hidden ? <Badge tone="neutral" icon="eyeOff">Masquée</Badge> : null}</div>
                      {p.text ? <div className="cell-sub" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.text}</div> : null}
                      <div className="cell-sub">{p.answers?.length || 0} réponse(s) · {fmtRelative(p.createdAt)}</div>
                    </td>
                    <td>{p.circle?.name || '—'}</td>
                    <td>{p.pseudonym || p.author?.name || '—'}{p.author?.email ? <div className="cell-sub">{p.author.email}</div> : null}</td>
                    <td>{p.reports?.length ? p.reports.map((r: any, i: number) => <div key={i} className="cell-sub">« {r.reason || 'sans motif'} »</div>) : <span className="muted">—</span>}</td>
                    <td className="r nowrap">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        {p.reports?.length && !p.hidden ? <button className="btn btn-sm btn-ghost" onClick={() => patch(p, { clearReports: true }, 'Signalements classés')}>Classer</button> : null}
                        {p.hidden ? <button className="btn btn-sm" onClick={() => patch(p, { hidden: false }, 'Publication visible')}>Afficher</button> : <button className="btn btn-sm" onClick={() => patch(p, { hidden: true }, 'Publication masquée')}>Masquer</button>}
                        <button className="btn btn-sm btn-ghost btn-danger" onClick={() => remove(p)}>Supprimer</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data ? <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} /> : null}
      </div>
    </>
  );
}
