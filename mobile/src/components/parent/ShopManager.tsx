import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { rewardIcon } from '@/components/kid/ui';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';
import { Card, confirmAction, Empty, Loader, PButton, pt, Row, Section, Tag } from './ui';

const TINT: Record<string, string> = { '#FF7A45': C.tintMandarine, '#2FCB8B': C.tintMenthe, '#1FB5C9': C.tintLagon, '#8C7BF7': C.tintLavande, '#FFC933': C.tintCitron };

// 59 · Boutique (récompenses et prix, ordre d'affichage), 61 · Récompenses à remettre, lien vers 62 · Barème des jeux.
export default function ShopManager({ childId, tick }: { childId?: string | null; tick?: number }) {
  const { adult, profile } = useAuth();
  const { data, reload } = useApi<any>(adult, '/family/rewards');
  React.useEffect(() => {
    if (tick) reload();
  }, [tick, reload]);
  if (!data) return <Loader />;
  const kids = profile?.children || [];
  const kid = kids.find((k: any) => k._id === childId) || kids[0];
  const goals = data.goals || [];
  const pending = data.requests.filter((r: any) => r.status === 'pending' && (!childId || String(r.child?._id) === String(childId)));
  const scale = goals.find((g: any) => String(g.child) === String(kid?._id))?.games || { starsPerAnswer: 3, dailyCap: 60 };
  const decide = async (r: any, accept: boolean) => {
    await adult.post(`/family/reward-requests/${r._id}`, { accept });
    reload();
  };
  const move = async (i: number) => {
    const ids = data.rewards.map((r: any) => r._id);
    [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
    await adult.put('/family/rewards/order', { ids });
    reload();
  };
  return (
    <View>
      {pending.length ? (
        <View style={{ backgroundColor: C.tintCitron, borderRadius: 16, padding: 14, gap: 10 }}>
          {pending.map((r: any) => (
            <View key={r._id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.citron, alignItems: 'center', justifyContent: 'center' }}><Icon name="gift" size={20} /></View>
              <View style={{ flex: 1 }}>
                <Text style={pt.semi}>{pending.length > 1 ? `${r.child?.firstName} · ${r.title}` : '1 récompense à remettre'}</Text>
                <Text style={pt.muted}>{r.source === 'challenge' ? `Surprise de défi${r.challenge?.title ? ` · ${r.challenge.title}` : ''}` : `${pending.length > 1 ? '' : `${r.title} · `}acheté ${ago(r.createdAt)}`}</Text>
              </View>
              {r.source !== 'challenge' ? <Pressable accessibilityLabel="Annuler" onPress={() => confirmAction('Annuler ?', `Les ${r.cost} étoiles seront rendues à ${r.child?.firstName}.`, () => decide(r, false), 'Annuler la récompense', true)} hitSlop={8}><Icon name="x" size={18} color={C.muted} /></Pressable> : null}
              <PButton small label="Remise" onPress={() => decide(r, true)} />
            </View>
          ))}
        </View>
      ) : null}
      <Section title={`Récompenses · ${data.rewards.length}`} action="+ Ajouter" onAction={() => router.push({ pathname: '/parent/reward-new', params: { child: kid?._id } })} style={{ marginTop: pending.length ? 18 : 4 }}>
        <Card padded={false}>
          {data.rewards.length === 0 ? <Empty icon="gift" title="Aucune récompense" text="Exemple : « 50 étoiles = un paquet de bonbons »." /> : data.rewards.map((r: any, i: number) => {
            const goalOf = goals.filter((g: any) => String(g.goal) === String(r._id)).map((g: any) => g.firstName);
            return (
              <Row
                key={r._id}
                border={i > 0}
                icon={rewardIcon(r.icon)}
                iconColor={C.nuit}
                iconBg={TINT[r.color] || C.tintMandarine}
                title={r.title}
                subtitle={[goalOf.length ? `Objectif de ${goalOf.join(' et ')}` : null, r.when, r.availability === 'once' ? 'Une fois' : r.availability === 'weekly' ? 'Chaque semaine' : null].filter(Boolean).join(' · ') || undefined}
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {i > 0 ? <Pressable accessibilityLabel="Monter" onPress={() => move(i)} hitSlop={6}><Icon name="chevronUp" size={16} color={C.muted} stroke={2} /></Pressable> : null}
                    <Tag label={`⭐ ${r.cost}`} color={C.citronDark} bg={C.tintCitron} />
                  </View>
                }
                onPress={() => confirmAction('Supprimer la récompense ?', `« ${r.title} » ne sera plus dans la boutique de Tiloo.`, async () => { await adult.del(`/family/rewards/${r._id}`); reload(); }, 'Supprimer', true)}
                chevron={false}
              />
            );
          })}
        </Card>
        <Text style={[pt.muted, { marginTop: 6 }]}>Votre enfant les découvre comme la boutique de Tiloo. Touchez la flèche pour monter une récompense dans l’ordre d’affichage.</Text>
      </Section>
      {kid ? (
        <Card padded={false} style={{ marginTop: 16 }}>
          <Row border={false} icon="gamepad" iconColor={C.mentheDark} iconBg={C.tintMenthe} title="Barème des jeux" subtitle={`${scale.starsPerAnswer} étoiles par bonne réponse, ${scale.dailyCap} par jour maximum`} onPress={() => router.push({ pathname: '/parent/games-scale', params: { child: kid._id } })} />
        </Card>
      ) : null}
      {data.requests.filter((r: any) => r.status !== 'pending').length ? (
        <Section title="Historique">
          <Card padded={false}>
            {data.requests.filter((r: any) => r.status !== 'pending').slice(0, 8).map((r: any, i: number) => (
              <Row key={r._id} border={i > 0} title={`${r.child?.firstName} · ${r.title}`} subtitle={ago(r.updatedAt)} right={<Tag label={r.status === 'accepted' ? 'Remise' : 'Annulée'} color={r.status === 'accepted' ? C.ok : C.muted} bg={r.status === 'accepted' ? C.okBg : C.brume} />} />
            ))}
          </Card>
        </Section>
      ) : null}
    </View>
  );
}
