import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, getToken, onLogout, setToken } from './api';
import Icon, { type IconName } from './components/Icon';
import { Loading } from './components/ui';
import { COUNTS_EVENT } from './events';
import Admins from './pages/Admins';
import Advice from './pages/Advice';
import ChildDetail from './pages/ChildDetail';
import Children from './pages/Children';
import Dashboard from './pages/Dashboard';
import Families from './pages/Families';
import FamilyDetail from './pages/FamilyDetail';
import Login from './pages/Login';
import Moderation from './pages/Moderation';
import Plans from './pages/Plans';
import Subscriptions from './pages/Subscriptions';
import UserDetail from './pages/UserDetail';
import Users from './pages/Users';

export type Me = { id: string; name: string; email: string };

const NAV: { to: string; label: string; short?: string; icon: IconName; count?: 'pending' | 'alerts' }[] = [
  { to: '/', label: 'Tableau de bord', short: 'Accueil', icon: 'home' },
  { to: '/abonnements', label: 'Abonnements', icon: 'card', count: 'pending' },
  { to: '/formules', label: 'Formules et accès', short: 'Formules', icon: 'layers' },
  { to: '/familles', label: 'Familles', icon: 'home2' },
  { to: '/comptes', label: 'Comptes adultes', short: 'Comptes', icon: 'users' },
  { to: '/enfants', label: 'Enfants', icon: 'smile' },
  { to: '/moderation', label: 'Modération', icon: 'shield', count: 'alerts' },
  { to: '/conseils', label: 'Conseils', icon: 'book' },
  { to: '/admins', label: 'Administrateurs', short: 'Admins', icon: 'key' },
];

export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState({ pending: 0, alerts: 0 });

  useEffect(() => onLogout(() => setMe(null)), []);
  useEffect(() => {
    if (!getToken()) return setReady(true);
    api.get<Me>('/me').then(setMe, () => setToken(null)).finally(() => setReady(true));
  }, []);

  // Pastilles du menu : demandes d'abonnement et alertes urgentes, rafraîchies chaque minute.
  const refreshCounts = useCallback(() => {
    api.get('/stats').then((s) => setCounts({ pending: s.subscriptions.pending, alerts: s.moderation.urgentAlerts }), () => {});
  }, []);
  useEffect(() => {
    if (!me) return;
    refreshCounts();
    const t = setInterval(refreshCounts, 60000);
    window.addEventListener(COUNTS_EVENT, refreshCounts);
    return () => {
      clearInterval(t);
      window.removeEventListener(COUNTS_EVENT, refreshCounts);
    };
  }, [me, refreshCounts]);

  if (!ready) return <Loading />;
  if (!me) return <Login onLogin={setMe} />;

  return (
    <div className="shell">
      <aside className="side">
        <NavLink to="/" className="logo">
          tiloo <span>admin</span>
        </NavLink>
        <nav className="nav" aria-label="Navigation principale">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}>
              <Icon name={n.icon} size={17} />
              <span className="label-long">{n.label}</span>
              <span className="label-short">{n.short || n.label}</span>
              {n.count && counts[n.count] ? <span className="count" aria-label={`${counts[n.count]} en attente`}>{counts[n.count]}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <div>
            <div className="who">{me.name}</div>
            <div className="email" style={{ color: 'var(--side-muted)' }}>{me.email}</div>
          </div>
          <button onClick={() => setToken(null)}>
            <Icon name="logout" size={15} /> Se déconnecter
          </button>
        </div>
      </aside>
      <main className="main">
        <div className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/abonnements" element={<Subscriptions />} />
            <Route path="/formules" element={<Plans />} />
            <Route path="/familles" element={<Families />} />
            <Route path="/familles/:id" element={<FamilyDetail />} />
            <Route path="/comptes" element={<Users />} />
            <Route path="/comptes/:id" element={<UserDetail me={me} />} />
            <Route path="/enfants" element={<Children />} />
            <Route path="/enfants/:id" element={<ChildDetail />} />
            <Route path="/moderation" element={<Moderation />} />
            <Route path="/conseils" element={<Advice />} />
            <Route path="/admins" element={<Admins me={me} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
