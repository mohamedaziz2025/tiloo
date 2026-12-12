import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, ChildSelector, confirmAction, Loader, PButton, PHeader, PScreen, pt, Row, Section } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { C, F, PLATFORM } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 50 · Sources : chaînes et liens ajoutés, par plateforme, avec le nombre de reels gardés.
export default function ParentReels() {
  const { adult, profile } = useAuth();
  const { childId, setChildId, tick } = useParent();
  const kids = profile?.children || [];
  const id = childId || kids[0]?._id;
  const { data, reload } = useApi<any>(adult, id ? `/reels/${id}/overview` : null);
  useEffect(() => {
    if (tick) reload();
  }, [tick, reload]);
  const remove = (s: any) =>
    confirmAction('Retirer cette source ?', `${s.title} : les reels encore à trier seront retirés. Ceux déjà gardés restent dans le fil.`, async () => {
      await adult.del(`/reels/sources/${s.id}`);
      reload();
    }, 'Retirer', true);
  const name = data?.child?.firstName || kids.find((k: any) => k._id === id)?.firstName || '';
  return (
    <PScreen header={<><PHeader title={`Reels de ${name}`} back={false} />{kids.length > 1 ? <ChildSelector items={kids} value={id} onChange={(v) => setChildId(v)} all={false} /> : null}</>} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      {!data ? <Loader /> : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              { label: 'Dans son fil', value: data.inFeed, warn: data.lowStock },
              { label: 'À trier', value: data.toSort },
              { label: 'Vus cette semaine', value: data.seenWeek },
            ].map((s) => (
              <Card key={s.label} style={{ flex: 1, padding: 12, gap: 4 }}>
                <Text style={[pt.muted, { fontSize: 12 }]}>{s.label}</Text>
                <Text style={{ fontFamily: F.pBold, fontSize: 24, color: s.warn ? C.watch : C.nuit }}>{s.value}</Text>
              </Card>
            ))}
          </View>
          {data.lowStock ? <Text style={[pt.muted, { color: C.watch, marginTop: 8 }]}>Plus que {data.inFeed} reels pour {name} : triez la sélection ou ajoutez une source.</Text> : null}
          <PButton style={{ marginTop: 14 }} icon="check" label={data.toSort ? `Trier la sélection · ${data.toSort}` : 'Trier la sélection'} disabled={!data.toSort} onPress={() => router.push({ pathname: '/parent/reels-sort', params: { child: id } })} />
          <Section title="Sources" action="+ Ajouter" onAction={() => router.push({ pathname: '/parent/source-new', params: { child: id } })}>
            <Card padded={false}>
              {data.sources.length === 0 ? (
                <Row border={false} icon="link" title="Aucune source" subtitle="Ajoutez une chaîne YouTube, un compte TikTok ou Instagram, ou collez des liens de reels." onPress={() => router.push({ pathname: '/parent/source-new', params: { child: id } })} />
              ) : data.sources.map((s: any, i: number) => {
                const p = PLATFORM[s.platform] || PLATFORM.links;
                const links = s.platform === 'links';
                return (
                  <Row
                    key={s.id}
                    border={i > 0}
                    left={<View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}><Icon name={p.icon} size={18} color="#fff" stroke={2} /></View>}
                    title={links ? `${s.total} lien${s.total > 1 ? 's' : ''} de reels` : s.title}
                    subtitle={links ? 'Ajoutés à la main' : s.status === 'waiting' ? s.note : `${p.label} · ${s.handle?.startsWith('@') ? 'compte' : 'chaîne'}${s.demo ? ' · exemple' : ''}`}
                    right={<Text style={{ fontFamily: F.pSemi, fontSize: 13, color: C.ok }}>{s.kept} gardé{s.kept > 1 ? 's' : ''}</Text>}
                    onPress={() => remove(s)}
                    chevron={false}
                  />
                );
              })}
            </Card>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 10 }}>
              <Icon name="lock" size={14} color={C.muted} />
              <Text style={[pt.muted, { flex: 1 }]}>Les reels sont lus dans Tiloo par les lecteurs officiels, sans lien vers les plateformes. {name} ne peut ni les partager ni les capturer.</Text>
            </View>
          </Section>
          <Section title="Dans le fil">
            <Card padded={false}>
              <Row border={false} icon="playCircle" iconColor={C.lagonDark} iconBg={C.tintLagon} title="Reels validés" subtitle={`${data.kept} reels · retrait possible à tout moment`} onPress={() => router.push({ pathname: '/parent/reels-kept', params: { child: id } })} />
              <Row icon="refresh" title="Chercher de nouveaux reels" subtitle="Tiloo regarde les dernières publications des chaînes YouTube" onPress={async () => { const r = await adult.post(`/reels/${id}/refresh`).catch(() => ({ added: 0 })); reload(); confirmAction('Sélection de Tiloo', r.added ? `${r.added} nouveaux reels à trier.` : 'Pas de nouveau reel pour le moment.', () => {}, 'OK'); }} />
              <Row icon="eyeOff" title="Écartés d’office" subtitle={`${data.excluded} reel${data.excluded > 1 ? 's' : ''} non adapté${data.excluded > 1 ? 's' : ''} à son âge`} />
            </Card>
          </Section>
        </>
      )}
    </PScreen>
  );
}
