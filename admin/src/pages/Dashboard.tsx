import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ColumnChart, HBars } from '../components/charts';
import Icon from '../components/Icon';
import { Badge, Empty, ErrorBox, Loading, PageHead, useData } from '../components/ui';
import { fmtDate, fmtRelative, money } from '../format';

const dayLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00`));

export default function Dashboard() {
  const { data: s, error, loading } = useData(() => api.get('/stats'));
  const nav = useNavigate();
  if (loading && !s) return <Loading />;
  if (!s) return <ErrorBox text={error} />;
  const cur = s.revenue.currency;
  const newFamilies = s.signups.reduce((a: number, d: any) => a + d.families, 0);
  const newChildren = s.signups.reduce((a: number, d: any) => a + d.children, 0);
  return (
    <div className="stack">
      <PageHead title="Tableau de bord" sub={`Toute la plateforme Tiloo, au ${fmtDate(new Date())}.`} />

      <div className="grid grid-tiles">
        <Link to="/familles" className="card tile">
          <span className="label"><Icon name="home2" size={15} /> Familles</span>
          <span className="value">{s.counts.families}</span>
          <span className="hint">{s.counts.parents} parents · {s.counts.relatives} proches</span>
        </Link>
        <Link to="/enfants" className="card tile">
          <span className="label"><Icon name="smile" size={15} /> Enfants</span>
          <span className="value">{s.counts.children}</span>
          <span className="hint">{s.activity.activeToday} actifs aujourd’hui · {s.activity.activeWeek} sur 7 jours</span>
        </Link>
        <Link to="/abonnements?tab=current" className="card tile">
          <span className="label"><Icon name="card" size={15} /> Abonnés payants</span>
          <span className="value">{s.subscriptions.active}</span>
          <span className="hint">{s.counts.families ? Math.round((s.subscriptions.active / s.counts.families) * 100) : 0} % des familles</span>
        </Link>
        <div className="card tile">
          <span className="label"><Icon name="euro" size={15} /> Revenu mensuel</span>
          <span className="value">{money(s.revenue.mrr, cur)}</span>
          <span className="hint">soit {money(s.revenue.arr, cur)} par an (abonnements actifs)</span>
        </div>
        <Link to="/abonnements" className="card tile">
          <span className="label"><Icon name="inbox" size={15} /> Demandes</span>
          <span className="value">{s.subscriptions.pending}</span>
          <span className="hint">{s.subscriptions.pending ? 'en attente de paiement' : 'aucune demande en attente'}</span>
        </Link>
        <Link to="/moderation" className="card tile">
          <span className="label"><Icon name="shield" size={15} /> Modération</span>
          <span className="value">{s.moderation.openAlerts}</span>
          <span className="hint">alertes ouvertes{s.moderation.reportedMessages + s.moderation.reportedPosts ? ` · ${s.moderation.reportedMessages + s.moderation.reportedPosts} signalement(s)` : ''}</span>
          {s.moderation.urgentAlerts ? <span><Badge tone="critical" icon="alert">{s.moderation.urgentAlerts} urgente{s.moderation.urgentAlerts > 1 ? 's' : ''}</Badge></span> : null}
        </Link>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Nouvelles familles</h2>
              <div className="sub">30 derniers jours · {newFamilies} famille{newFamilies > 1 ? 's' : ''}, {newChildren} enfant{newChildren > 1 ? 's' : ''}</div>
            </div>
          </div>
          <div className="card-pad">
            <ColumnChart label="Nouvelles familles" data={s.signups.map((d: any) => ({ key: d.date, label: dayLabel(d.date), value: d.families }))} />
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Familles par formule</h2>
              <div className="sub">Sans abonnement actif, une famille est en formule gratuite</div>
            </div>
            <span className="spacer" />
            <Link className="btn btn-sm" to="/formules">Gérer les formules</Link>
          </div>
          <div className="card-pad">
            <HBars rows={s.subscriptions.byPlan.map((p: any) => ({ key: p.key, label: p.name, value: p.count, hint: p.mrr ? `${money(p.mrr, cur)} / mois` : p.isFree ? 'gratuite' : undefined }))} />
          </div>
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Demandes d’abonnement</h2>
            <span className="spacer" />
            <Link className="btn btn-sm" to="/abonnements">Tout voir</Link>
          </div>
          {s.recentRequests.length ? (
            <table className="table">
              <tbody>
                {s.recentRequests.map((r: any) => (
                  <tr key={r.id} className="clickable" onClick={() => nav('/abonnements')}>
                    <td>
                      <div className="cell-main">{r.family?.name || 'Famille supprimée'}</div>
                      <div className="cell-sub">{fmtRelative(r.createdAt)}</div>
                    </td>
                    <td><Badge tone="brand">{r.planName}</Badge></td>
                    <td className="r num">{money(r.price, r.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty icon="check">Aucune demande en attente.</Empty>
          )}
        </section>
        <section className="card">
          <div className="card-head">
            <h2>Dernières familles inscrites</h2>
            <span className="spacer" />
            <span className="muted small">{s.activity.logins7d} connexions adultes sur 7 jours</span>
          </div>
          <table className="table">
            <tbody>
              {s.recentFamilies.map((f: any) => (
                <tr key={f.id} className="clickable" onClick={() => nav(`/familles/${f.id}`)}>
                  <td>
                    <div className="cell-main">{f.name}</div>
                    <div className="cell-sub">inscrite {fmtRelative(f.createdAt)}</div>
                  </td>
                  <td className="r">{f.suspendedAt ? <Badge tone="critical">Suspendue</Badge> : <Badge tone={f.plan === 'free' ? 'neutral' : 'good'}>{s.subscriptions.byPlan.find((p: any) => p.key === f.plan)?.name || f.plan}</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
