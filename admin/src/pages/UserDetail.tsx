import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import type { Me } from '../App';
import Icon from '../components/Icon';
import { Avatar, Badge, ErrorBox, Loading, Modal, PageHead, useAction, useData, useFeedback } from '../components/ui';
import { ageOf, fmtDate, fmtDateTime, fmtRelative } from '../format';

export default function UserDetail({ me }: { me: Me }) {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useData(() => api.get(`/users/${id}`), [id]);
  const [pwd, setPwd] = useState(false);
  const { confirm } = useFeedback();
  const { run, busy } = useAction();
  const [form, setForm] = useState({ name: '', email: '', relation: '', role: 'parent' });
  const u = data?.user;
  useEffect(() => {
    if (u) setForm({ name: u.name || '', email: u.email || '', relation: u.relation || '', role: u.role });
  }, [u]);
  if (loading && !data) return <Loading />;
  if (!u) return <ErrorBox text={error} />;
  const dirty = form.name !== (u.name || '') || form.email !== (u.email || '') || form.relation !== (u.relation || '') || form.role !== u.role;
  const self = u.id === me.id;

  const save = async () => {
    const body: any = { name: form.name, email: form.email, relation: form.relation };
    if (u.role !== 'admin' && form.role !== u.role) body.role = form.role;
    if (await run(() => api.patch(`/users/${id}`, body), 'Compte mis à jour')) reload();
  };
  const toggleDisabled = async () => {
    const on = !u.disabledAt;
    if (on && !(await confirm({ title: `Suspendre ${u.name} ?`, text: 'Le compte est déconnecté tout de suite et ne peut plus se connecter. Le reste de la famille n’est pas touché.', action: 'Suspendre', danger: true }))) return;
    if (await run(() => api.patch(`/users/${id}`, { disabled: on }), on ? 'Compte suspendu' : 'Compte réactivé')) reload();
  };
  const clearPin = async () => {
    if (!(await confirm({ title: 'Retirer le code parent ?', text: 'Le parent pourra en choisir un nouveau dans l’app (Réglages).', action: 'Retirer le code' }))) return;
    if (await run(() => api.del(`/users/${id}/pin`), 'Code parent retiré')) reload();
  };
  const remove = async () => {
    const lastParent = u.role === 'parent' && u.family;
    if (!(await confirm({
      title: `Supprimer le compte de ${u.name} ?`,
      text: lastParent ? 'Si c’est le seul parent de la famille, la famille entière est supprimée avec ses enfants et toutes leurs données.' : 'Le compte est supprimé définitivement.',
      action: 'Supprimer', danger: true, typed: lastParent ? 'SUPPRIMER' : undefined,
    }))) return;
    if (await run(() => api.del(`/users/${id}`), 'Compte supprimé')) nav(u.role === 'admin' ? '/admins' : '/comptes');
  };

  return (
    <div className="stack">
      <PageHead
        title={<span className="row"><Avatar name={u.name} color={u.color} /> {u.name}</span>}
        sub={`${u.role === 'admin' ? 'Administrateur' : u.role === 'parent' ? 'Parent' : 'Proche'} · inscrit le ${fmtDate(u.createdAt)} · dernière connexion ${fmtRelative(u.lastLoginAt)}`}
        back={u.role === 'admin' ? { to: '/admins', label: 'Administrateurs' } : { to: '/comptes', label: 'Comptes adultes' }}
      >
        {u.disabledAt ? <Badge tone="critical" icon="pause">Suspendu le {fmtDate(u.disabledAt)}</Badge> : null}
        <button className="btn" onClick={() => setPwd(true)}><Icon name="key" size={15} /> Nouveau mot de passe</button>
        {!self ? <button className="btn" onClick={toggleDisabled} disabled={busy}>{u.disabledAt ? 'Réactiver' : 'Suspendre'}</button> : null}
        {!self ? <button className="btn btn-danger" onClick={remove} disabled={busy}><Icon name="trash" size={15} /> Supprimer</button> : null}
      </PageHead>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head"><h2>Informations</h2></div>
          <div className="card-pad stack" style={{ gap: 14 }}>
            <div className="form-grid">
              <label className="field"><span>Prénom ou nom</span><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="field"><span>E-mail</span><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            </div>
            {u.role !== 'admin' ? (
              <div className="form-grid">
                <label className="field">
                  <span>Rôle</span>
                  <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option value="parent">Parent (tous les réglages)</option>
                    <option value="relative">Proche (discute et joue)</option>
                  </select>
                </label>
                <label className="field"><span>Les enfants l’appellent</span><input className="input" value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} placeholder="Papa, Mamie…" /></label>
              </div>
            ) : null}
            <div className="row">
              <button className="btn btn-primary" onClick={save} disabled={!dirty || busy}>Enregistrer</button>
            </div>
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h2>Sécurité et consentements</h2></div>
          <div className="card-pad">
            <dl className="kv">
              <dt>Connexion</dt><dd>{u.provider === 'email' || !u.provider ? 'E-mail et mot de passe' : u.provider}</dd>
              <dt>Code parent</dt>
              <dd className="row">{u.hasPin ? 'Défini' : 'Aucun'} {u.hasPin ? <button className="btn btn-sm btn-ghost" onClick={clearPin}>Retirer</button> : null}</dd>
              <dt>Adulte vérifié</dt><dd>{u.adultVerifiedAt ? fmtDateTime(u.adultVerifiedAt) : '—'}</dd>
              <dt>Consentement</dt><dd>{u.consentAt ? fmtDateTime(u.consentAt) : '—'}</dd>
              <dt>Charte</dt><dd>{u.charterAcceptedAt ? fmtDateTime(u.charterAcceptedAt) : '—'}</dd>
            </dl>
          </div>
        </section>
      </div>

      {u.family ? (
        <section className="card">
          <div className="card-head">
            <h2>Famille</h2>
            <span className="spacer" />
            <Link className="btn btn-sm" to={`/familles/${u.family.id}`}>Voir la famille</Link>
          </div>
          <div className="card-pad stack" style={{ gap: 10 }}>
            <div className="cell-main">{u.family.name} {u.family.suspendedAt ? <Badge tone="critical">Suspendue</Badge> : null}</div>
            <div className="row">
              {data.children.map((c: any) => (
                <Link key={c.id} to={`/enfants/${c.id}`} className="btn btn-sm">
                  <span className="dot" style={{ background: c.color }} /> {c.firstName}, {ageOf(c) ?? '?'} ans
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {pwd ? <PasswordModal user={u} onClose={() => setPwd(false)} /> : null}
    </div>
  );
}

function PasswordModal({ user, onClose }: { user: any; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const { run, busy } = useAction();
  return (
    <Modal title="Nouveau mot de passe" sub={`Pour ${user.email}. Communiquez-le à la personne par un moyen sûr.`} onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" disabled={busy || password.length < 8} onClick={async () => (await run(() => api.post(`/users/${user.id}/password`, { password }), 'Mot de passe changé')) && onClose()}>Changer</button>
      </>
    }>
      <label className="field">
        <span>Mot de passe <span className="hint">(8 caractères au moins)</span></span>
        <input className="input" type="text" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      </label>
    </Modal>
  );
}
