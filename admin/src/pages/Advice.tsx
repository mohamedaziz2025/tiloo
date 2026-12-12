import { useState } from 'react';
import { api } from '../api';
import Icon from '../components/Icon';
import { Badge, Empty, ErrorBox, Loading, Modal, PageHead, useAction, useData, useFeedback } from '../components/ui';
import { fmtDate } from '../format';

const KIND: Record<string, string> = { fiche: 'Fiche', video: 'Vidéo', activity: 'Activité' };

export default function Advice() {
  const { data, error, loading, reload } = useData<any[]>(() => api.get('/advice'));
  const [edit, setEdit] = useState<any | 'new' | null>(null);
  const { confirm } = useFeedback();
  const { run } = useAction();
  const remove = async (a: any) => {
    if (!(await confirm({ title: `Supprimer « ${a.title} » ?`, text: 'Le conseil disparaît de l’app, y compris des favoris des parents.', action: 'Supprimer', danger: true }))) return;
    if (await run(() => api.del(`/advice/${a.id}`), 'Conseil supprimé')) reload();
  };
  return (
    <div>
      <PageHead title="Conseils éducatifs" sub="Fiches courtes par âge, affichées aux parents dans l’app.">
        <button className="btn btn-primary" onClick={() => setEdit('new')}><Icon name="plus" size={16} /> Nouveau conseil</button>
      </PageHead>
      <ErrorBox text={error} />
      <div className="card">
        {loading && !data ? <Loading /> : !data?.length ? <Empty icon="book">Aucun conseil.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Conseil</th><th>Catégorie</th><th>Âges</th><th>Auteur</th><th>Ajouté le</th><th /></tr></thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => setEdit(a)}>
                    <td style={{ maxWidth: 420 }}>
                      <div className="cell-main">{a.title} <Badge tone="neutral">{KIND[a.kind] || a.kind}</Badge></div>
                      {a.summary ? <div className="cell-sub">{a.summary}</div> : null}
                    </td>
                    <td>{a.category || '—'}</td>
                    <td className="nowrap">{a.ageMin}–{a.ageMax} ans</td>
                    <td>{a.author || '—'}{a.profession ? <div className="cell-sub">{a.profession}</div> : null}</td>
                    <td className="nowrap">{fmtDate(a.createdAt)}</td>
                    <td className="r">
                      <button className="btn btn-sm btn-ghost btn-danger" onClick={(e) => { e.stopPropagation(); remove(a); }} aria-label={`Supprimer ${a.title}`}><Icon name="trash" size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {edit ? <AdviceModal advice={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} /> : null}
    </div>
  );
}

function AdviceModal({ advice, onClose, onDone }: { advice: any | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({
    title: advice?.title || '', category: advice?.category || '', kind: advice?.kind || 'fiche', ageMin: String(advice?.ageMin ?? 8), ageMax: String(advice?.ageMax ?? 14),
    summary: advice?.summary || '', body: (advice?.body || []).join('\n\n'), author: advice?.author || '', profession: advice?.profession || '',
    minutes: advice?.minutes ? String(advice.minutes) : '', tags: (advice?.tags || []).join(', '),
  });
  const { run, busy } = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const body = { ...f, ageMin: Number(f.ageMin), ageMax: Number(f.ageMax), minutes: f.minutes ? Number(f.minutes) : undefined };
    if (await run(() => (advice ? api.patch(`/advice/${advice.id}`, body) : api.post('/advice', body)), advice ? 'Conseil mis à jour' : 'Conseil publié')) onDone();
  };
  return (
    <Modal wide title={advice ? 'Modifier le conseil' : 'Nouveau conseil'} onClose={onClose} footer={
      <>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || !f.title.trim()}>{advice ? 'Enregistrer' : 'Publier'}</button>
      </>
    }>
      <label className="field"><span>Titre</span><input className="input" value={f.title} onChange={set('title')} autoFocus /></label>
      <div className="form-grid">
        <label className="field"><span>Catégorie</span><input className="input" value={f.category} onChange={set('category')} placeholder="Écrans, Sommeil…" /></label>
        <label className="field">
          <span>Type</span>
          <select className="select" value={f.kind} onChange={set('kind')}>
            {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="field"><span>Âge minimum</span><input className="input num" type="number" min={3} max={18} value={f.ageMin} onChange={set('ageMin')} /></label>
        <label className="field"><span>Âge maximum</span><input className="input num" type="number" min={3} max={18} value={f.ageMax} onChange={set('ageMax')} /></label>
      </div>
      <label className="field"><span>Résumé</span><input className="input" value={f.summary} onChange={set('summary')} /></label>
      <label className="field">
        <span>Texte <span className="hint">(une ligne vide entre deux paragraphes)</span></span>
        <textarea className="textarea" value={f.body} onChange={set('body')} rows={8} />
      </label>
      <div className="form-grid">
        <label className="field"><span>Auteur</span><input className="input" value={f.author} onChange={set('author')} /></label>
        <label className="field"><span>Profession</span><input className="input" value={f.profession} onChange={set('profession')} placeholder="Pédiatre, orthophoniste…" /></label>
        <label className="field"><span>Durée (min)</span><input className="input num" type="number" min={0} value={f.minutes} onChange={set('minutes')} /></label>
      </div>
      <label className="field"><span>Mots-clés <span className="hint">(séparés par des virgules)</span></span><input className="input" value={f.tags} onChange={set('tags')} /></label>
    </Modal>
  );
}
