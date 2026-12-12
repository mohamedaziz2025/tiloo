import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { ColumnChart } from '../components/charts';
import Icon from '../components/Icon';
import { Avatar, ErrorBox, Loading, PageHead, useAction, useData, useFeedback } from '../components/ui';
import { ageOf, fmtDate, fmtDateTime, fmtRelative } from '../format';

const GRADES = ['CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'];
const MISSION = { todo: 'à faire', submitted: 'à vérifier', done: 'réussies', rejected: 'à refaire' } as Record<string, string>;
const VIDEO = { pending: 'à valider', published: 'publiées', refused: 'refusées', hidden: 'masquées', removed: 'retirées', blocked: 'bloquées', draft: 'brouillons' } as Record<string, string>;
const dayLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00`));
const summary = (map: Record<string, number>, labels: Record<string, string>) =>
  Object.entries(map).map(([k, n]) => `${n} ${labels[k] || k}`).join(' · ') || 'aucune';

export default function ChildDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useData(() => api.get(`/children/${id}`), [id]);
  const { confirm } = useFeedback();
  const { run, busy } = useAction();
  const [form, setForm] = useState({ firstName: '', pseudo: '', grade: '', stars: '', trophies: '' });
  const c = data?.child;
  useEffect(() => {
    if (c) setForm({ firstName: c.firstName, pseudo: c.pseudo || '', grade: c.grade || '', stars: String(c.stars ?? 0), trophies: String(c.trophies ?? 0) });
  }, [c]);
  if (loading && !data) return <Loading />;
  if (!c) return <ErrorBox text={error} />;
  const dirty = form.firstName !== c.firstName || form.pseudo !== (c.pseudo || '') || form.grade !== (c.grade || '') || form.stars !== String(c.stars ?? 0) || form.trophies !== String(c.trophies ?? 0);
  const save = async () => {
    if (await run(() => api.patch(`/children/${id}`, { ...form, stars: Number(form.stars), trophies: Number(form.trophies) }), 'Profil mis à jour')) reload();
  };
  const remove = async () => {
    if (!(await confirm({ title: `Supprimer le profil de ${c.firstName} ?`, text: 'Ses vidéos, missions, messages privés, reels et toute son activité sont effacés définitivement.', action: 'Supprimer', danger: true, typed: 'SUPPRIMER' }))) return;
    if (await run(() => api.del(`/children/${id}`), 'Profil supprimé')) nav(c.family ? `/familles/${c.family.id}` : '/enfants');
  };
  const week = data.usage.reduce((a: number, d: any) => a + d.minutes, 0);
  return (
    <div className="stack">
      <PageHead
        title={<span className="row"><Avatar name={c.firstName} color={c.color} /> {c.firstName}</span>}
        sub={`${ageOf(c) ?? '?'} ans · ${c.grade} · code ami ${c.friendCode} · vu ${fmtRelative(c.lastSeenAt)}`}
        back={{ to: '/enfants', label: 'Enfants' }}
      >
        {c.family ? <Link className="btn" to={`/familles/${c.family.id}`}><Icon name="home2" size={15} /> {c.family.name}</Link> : null}
        <button className="btn btn-danger" onClick={remove} disabled={busy}><Icon name="trash" size={15} /> Supprimer</button>
      </PageHead>

      <div className="grid grid-tiles">
        <div className="card tile"><span className="label"><Icon name="star" size={15} /> Étoiles</span><span className="value">{c.stars}</span><span className="hint">{c.starsTotal} gagnées au total · niveau {c.level}</span></div>
        <div className="card tile"><span className="label"><Icon name="trophy" size={15} /> Trophées</span><span className="value">{c.trophies || 0}</span><span className="hint">cette semaine</span></div>
        <div className="card tile"><span className="label"><Icon name="users" size={15} /> Amis</span><span className="value">{data.friends}</span><span className="hint">amitiés validées</span></div>
        <div className="card tile"><span className="label"><Icon name="clock" size={15} /> Temps d’écran</span><span className="value">{week} min</span><span className="hint">sur 7 jours</span></div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head"><div><h2>Temps sur Tiloo</h2><div className="sub">Minutes par jour, 7 derniers jours</div></div></div>
          <div className="card-pad">
            <ColumnChart label="Minutes" height={160} data={data.usage.map((d: any) => ({ key: d.date, label: dayLabel(d.date), value: d.minutes }))} format={(n) => `${n} min`} />
          </div>
          <div className="card-pad" style={{ borderTop: '1px solid var(--line)' }}>
            <dl className="kv">
              <dt>Missions</dt><dd>{summary(data.missions, MISSION)}</dd>
              <dt>Vidéos créées</dt><dd>{summary(data.videos, VIDEO)}</dd>
              <dt>Reels</dt><dd>{data.reels.kept || 0} dans son fil · {data.reels.pending || 0} à trier</dd>
              <dt>Inscrit le</dt><dd>{fmtDate(c.createdAt)}</dd>
            </dl>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Profil</h2></div>
          <div className="card-pad stack" style={{ gap: 14 }}>
            <div className="form-grid">
              <label className="field"><span>Prénom</span><input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></label>
              <label className="field"><span>Pseudo</span><input className="input" value={form.pseudo} onChange={(e) => setForm({ ...form, pseudo: e.target.value })} /></label>
              <label className="field">
                <span>Classe</span>
                <select className="select" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
                  {[...new Set([...GRADES, form.grade])].filter(Boolean).map((g) => <option key={g}>{g}</option>)}
                </select>
              </label>
            </div>
            <div className="form-grid">
              <label className="field"><span>Étoiles <span className="hint">(ajustement noté dans l’historique)</span></span><input className="input num" type="number" min={0} value={form.stars} onChange={(e) => setForm({ ...form, stars: e.target.value })} /></label>
              <label className="field"><span>Trophées</span><input className="input num" type="number" min={0} value={form.trophies} onChange={(e) => setForm({ ...form, trophies: e.target.value })} /></label>
            </div>
            <div className="row"><button className="btn btn-primary" onClick={save} disabled={!dirty || busy}>Enregistrer</button></div>
          </div>
          <div className="card-head" style={{ borderTop: '1px solid var(--line)' }}><h2>Dernières étoiles</h2></div>
          {data.starHistory.length ? (
            <table className="table">
              <tbody>
                {data.starHistory.map((t: any) => (
                  <tr key={t.id}>
                    <td>{t.reason}</td>
                    <td className="r num nowrap" style={{ color: t.amount < 0 ? 'var(--critical)' : 'var(--good)' }}>{t.amount > 0 ? '+' : ''}{t.amount}</td>
                    <td className="r cell-sub nowrap">{fmtDateTime(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="card-pad muted">Aucun mouvement.</p>
          )}
        </section>
      </div>

      <section className="card card-pad">
        <h3>Parents et proches</h3>
        <div className="row" style={{ marginTop: 8 }}>
          {data.parents.map((p: any) => (
            <Link key={p.id} className="btn btn-sm" to={`/comptes/${p.id}`}>{p.name} · {p.role === 'parent' ? 'Parent' : p.relation}</Link>
          ))}
        </div>
      </section>
    </div>
  );
}
