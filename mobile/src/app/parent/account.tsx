import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Card, confirmAction, ErrorText, Field, Loader, notify, PButton, PHeader, PScreen, pt, Row, Section, Tag, ToggleRow } from '@/components/parent/ui';
import { AccessSummary, FeatureKey, LimitKey, limitLabel, Plan, SubscriptionData } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { dateLabel } from '@/lib/format';
import { closeSockets } from '@/lib/socket';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Formule en cours : échéance, sans date de fin, ou gratuite.
const statusLine = (a: AccessSummary) => (a.status !== 'active' || a.plan.isFree ? 'Formule gratuite' : a.endsAt ? `Active jusqu’au ${dateLabel(a.endsAt)}` : 'Sans date de fin');

// Abonnement : formules et prix fixés par l'équipe Tiloo. Le parent envoie une demande, activée à réception du paiement.
function Subscription() {
  const { adult, profile, refreshProfile } = useAuth();
  const { data, setData, error } = useApi<SubscriptionData>(adult, '/subscription');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const isParent = profile?.user?.role === 'parent';
  if (!data) return error ? <ErrorText text={error} /> : <Loader />;
  const a = data.access;
  const pending = a.pending;

  const run = async (key: string, call: () => Promise<{ access: AccessSummary }>) => {
    setBusy(key);
    setErr(null);
    try {
      const r = await call();
      setData({ ...data, access: r.access });
      await refreshProfile();
      return true;
    } catch (e: any) {
      setErr(e.message);
      return false;
    } finally {
      setBusy(null);
    }
  };
  const request = async (p: Plan) => {
    if (!(await run(p.id, () => adult.post('/subscription/request', { plan: p.id })))) return;
    if (p.isFree) notify('Formule gratuite', 'C’est fait : vous êtes revenu à la formule gratuite.');
    else notify('Demande envoyée', `L’équipe Tiloo active la formule ${p.name} dès réception du paiement. Elle apparaîtra ici.`);
  };
  // Revenir à la gratuite est immédiat : on demande confirmation.
  const choose = (p: Plan) => {
    if (p.isFree) confirmAction('Revenir à la formule gratuite ?', 'Les fonctions premium seront fermées.', () => request(p), 'Revenir à la gratuite', true);
    else request(p);
  };

  return (
    <View style={{ gap: 10 }}>
      <Card style={{ gap: 4 }}>
        <Text style={pt.label}>Votre formule</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <Text style={[pt.h2, { flex: 1 }]}>{a.plan.name}</Text>
          <Text style={pt.semi}>{a.plan.priceLabel}</Text>
        </View>
        <Text style={pt.muted}>{statusLine(a)}</Text>
      </Card>
      {pending ? (
        <Card style={{ gap: 10, backgroundColor: C.watchBg }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Icon name="clock" size={20} color={C.watch} />
            <Text style={[pt.body, { flex: 1 }]}>Demande envoyée pour la formule {pending.planName} le {dateLabel(pending.requestedAt)}. L’équipe Tiloo l’active dès réception du paiement.</Text>
          </View>
          {isParent ? <PButton small variant="secondary" label="Annuler la demande" loading={busy === 'cancel'} disabled={!!busy} onPress={() => run('cancel', () => adult.del('/subscription/request'))} /> : null}
        </Card>
      ) : null}
      {data.plans.map((p) => {
        const current = p.key === a.plan.key;
        // Fonctions incluses (✓) puis limites : « 4 enfants », « illimité ».
        const lines = data.features.flatMap((f) => {
          if (f.kind === 'bool') return p.features[f.key as FeatureKey] ? [{ key: f.key, text: f.label, on: true }] : [];
          const v = p.limits[f.key as LimitKey];
          return [{ key: f.key, text: `${f.label} : ${limitLabel(v, f.unit)}`, on: v !== 0 }];
        });
        return (
          <Card key={p.key} style={{ gap: 10, borderWidth: current || p.highlighted ? 2 : 0, borderColor: current ? C.nuit : C.mandarine }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={pt.h3}>{p.name}</Text>
                {p.badge ? <Tag label={p.badge} color={C.mandarineDark} bg={C.tintMandarine} /> : null}
              </View>
              {current ? <Tag label="Votre formule" icon="check" color={C.ok} bg={C.okBg} /> : <Text style={pt.semi}>{p.priceLabel}</Text>}
            </View>
            {p.description ? <Text style={pt.muted}>{p.description}</Text> : null}
            <View style={{ gap: 6 }}>
              {lines.map((l) => (
                <View key={l.key} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Icon name={l.on ? 'check' : 'minus'} size={16} color={l.on ? C.ok : C.muted} stroke={2.2} />
                  <Text style={[pt.body, { flex: 1, fontSize: 14, lineHeight: 18 }]}>{l.text}</Text>
                </View>
              ))}
            </View>
            {isParent && !current ? (
              pending?.planKey === p.key ? (
                <Tag label="Demande envoyée" icon="clock" color={C.watch} bg={C.watchBg} />
              ) : (
                <PButton label="Choisir cette formule" variant={p.highlighted ? 'primary' : 'secondary'} loading={busy === p.id} disabled={!!busy} onPress={() => choose(p)} />
              )
            ) : null}
          </Card>
        );
      })}
      <ErrorText text={err} />
      {!isParent ? <Text style={pt.muted}>Seul un parent peut changer de formule.</Text> : null}
      <Text style={pt.muted}>Le contrôle parental et la sécurité restent gratuits : on ne fait pas payer la protection.</Text>
    </View>
  );
}

// 82 · Compte et données : profils, abonnement, export et suppression des données (en 2 étapes), aide.
export default function Account() {
  const { adult, profile, logout, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const u = profile?.user;
  const [relation, setRelation] = useState(u?.relation && u.relation !== 'Parent' ? u.relation : '');
  const exportData = async () => {
    const data = await adult.get('/auth/export');
    const json = JSON.stringify(data, null, 2);
    if (Platform.OS === 'web') {
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'tiloo-export.json';
      a.click();
    } else {
      await Share.share({ message: json.slice(0, 90000), title: 'Export Tiloo' });
    }
  };
  const remove = async () => {
    setErr(null);
    try {
      await adult.del('/auth/me', { confirm });
      closeSockets();
      await logout();
      router.replace('/');
    } catch (e: any) {
      setErr(e.message);
    }
  };
  return (
    <PScreen header={<PHeader title="Compte et données" />}>
      <Card style={{ gap: 10 }}>
        <View style={{ gap: 4 }}>
          <Text style={pt.h3}>{u?.name}</Text>
          <Text style={pt.muted}>{u?.email} · {u?.role === 'parent' ? 'Parent' : u?.relation}</Text>
        </View>
        <Field label="Vos enfants vous appellent" value={relation} onChangeText={setRelation} onEndEditing={async () => { await adult.patch('/auth/me', { relation: relation.trim() || 'Parent' }); refreshProfile(); }} placeholder="Papa, Maman…" hint="Utilisé dans les défis : « Papa te défie »." />
      </Card>
      <Section title="Profils">
        <Card padded={false}>
          {(profile?.children || []).map((c: any, i: number) => (
            <Row key={c._id} border={i > 0} left={<Avatar avatar={c.avatar} size={40} />} title={c.firstName} subtitle={`${c.age} ans · ${c.grade} · code ami ${c.friendCode}`} onPress={() => router.push({ pathname: '/parent/child-settings/[id]', params: { id: c._id } })} />
          ))}
        </Card>
      </Section>
      <Section title="Abonnement">
        <Subscription />
      </Section>
      <Section title="Notifications">
        <Card padded={false}>
          <ToggleRow border={false} title="Son distinct pour les urgences" subtitle="Aucun son côté parent, sauf alerte urgente." value={u?.notifications?.urgentSound !== false} onChange={async (v) => { await adult.patch('/auth/me', { notifications: { ...u?.notifications, urgentSound: v } }); refreshProfile(); }} />
          <ToggleRow title="Résumé hebdomadaire" subtitle="Les infos sont regroupées dans le résumé." value={u?.notifications?.digest !== false} onChange={async (v) => { await adult.patch('/auth/me', { notifications: { ...u?.notifications, digest: v } }); refreshProfile(); }} />
        </Card>
      </Section>
      <Section title="Mes données">
        <Card padded={false}>
          <Row border={false} icon="download" title="Exporter les données" subtitle="Un fichier avec toutes les données de la famille" onPress={exportData} />
          <Row icon="help" title="Aide" subtitle="Questions fréquentes et contact de l’équipe Tiloo" onPress={() => notify('Aide Tiloo', 'Écrivez-nous à aide@tiloo.app. Une question sur un contenu ou un signalement ? L’équipe répond sous 24 h.')} />
          <Row icon="logout" title="Se déconnecter" onPress={() => confirmAction('Se déconnecter ?', 'Vous devrez vous reconnecter pour accéder à Tiloo.', async () => { closeSockets(); await logout(); router.replace('/'); }, 'Se déconnecter')} />
        </Card>
      </Section>
      <Section title="Suppression complète">
        <Card style={{ gap: 10 }}>
          {step === 0 ? (
            <>
              <Text style={pt.body}>Supprime le compte, les profils des enfants, les vidéos, les messages et toutes les données, définitivement.</Text>
              <PButton variant="danger" label="Supprimer mon compte" onPress={() => setStep(1)} />
            </>
          ) : (
            <>
              <Text style={[pt.semi, { color: C.urgent }]}>Étape 2 : écrivez SUPPRIMER pour confirmer.</Text>
              <Field value={confirm} onChangeText={setConfirm} autoCapitalize="characters" placeholder="SUPPRIMER" />
              <ErrorText text={err} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PButton style={{ flex: 1 }} variant="secondary" label="Annuler" onPress={() => { setStep(0); setConfirm(''); }} />
                <PButton style={{ flex: 1 }} variant="warning" label="Tout supprimer" disabled={confirm !== 'SUPPRIMER'} onPress={remove} />
              </View>
            </>
          )}
        </Card>
      </Section>
    </PScreen>
  );
}
