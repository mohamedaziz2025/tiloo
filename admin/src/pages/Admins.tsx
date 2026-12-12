import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Me } from '../App';
import Icon from '../components/Icon';
import { Avatar, Badge, ErrorBox, Loading, Modal, PageHead, useAction, useData } from '../components/ui';
import { fmtDate, fmtRelative } from '../format';

export default function Admins({ me }: { me: Me }) {
  const { data, error, loading, reload } = useData<any[]>(() => api.get('/admins'));
  const [add, setAdd] = useState(false);
  const nav = useNavigate();
  return (
    <div>
      <PageHead title="Administrateurs" sub="Les membres de l’équipe Tiloo qui ont accès à ce dashboard, avec tous les droits.">
        <button className="btn btn-primary" onClick={() => setAdd(true)}><Icon name="plus" size={16} /> Ajouter un administrateur</button>
      </PageHead>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? <Loading /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Administrateur</th><th>Dernière connexion</th><th>Ajouté le</th></tr></thead>
              <tbody>
                {(data || []).map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => nav(`/comptes/${a.id}`)}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <Avatar name={a.name} color="#1e2240" />
                        <div>
                          <div className="cell-main">{a.name} {a.id === me.id ? <Badge tone="brand">Vous</Badge> : null} {a.disabledAt ? <Badge tone="critical">Désactivé</Badge> : null}</div>
                          <div className="cell-sub">{a.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap">{fmtRelative(a.lastLoginAt)}</td>
                    <td className="nowrap">{fmtDate(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {add ? <AddAdmin onClose={() => setAdd(false)} onDone={() => { setAdd(false); reload(); }} /> : null}
    </div>
  );
}

function AddAdmin({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const { run, busy } = useAction();
  return (
    <Modal title="Ajouter un administrateur" sub="Il aura accès à tout le dashboard. Transmettez-lui le mot de passe par un moyen sûr." onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" disabled={busy || !f.name || !f.email || f.password.length < 10} onClick={async () => (await run(() => api.post('/admins', f), 'Administrateur ajouté')) && onDone()}>Ajouter</button>
      </>
    }>
      <label className="field"><span>Nom</span><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></label>
      <label className="field"><span>E-mail</span><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="field">
        <span>Mot de passe <span className="hint">(10 caractères au moins)</span></span>
        <input className="input" type="text" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      </label>
    </Modal>
  );
}
