import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import InboxRow, { useInboxActions } from '@/components/parent/InboxRow';
import { Card, ChildSelector, confirmAction, Empty, Loader, notify, PScreen, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { ago, todayLabel } from '@/lib/format';
import { useParent } from '@/lib/parentCtx';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 48 · Accueil parent : sélection de Tiloo à trier, alertes urgentes en tête, « À traiter », carte du jour par enfant.
export default function ParentHome() {
  const { adult, profile } = useAuth();
  const { childId, setChildId, tick } = useParent();
  const { data, reload } = useApi<any>(adult, '/parent/home');
  useEffect(() => {
    if (tick) reload();
  }, [tick, reload]);
  const { act, open } = useInboxActions(reload);
  if (!data) return <PScreen><Loader /></PScreen>;
  const byChild = (i: any) => !childId || String(i.child?._id) === childId;
  const urgent = data.urgent.filter(byChild);
  const todo = data.todo.filter(byChild);
  const cards = data.cards.filter((c: any) => !childId || c.child._id === childId);
  const selection = (data.selection || []).filter((s: any) => (!childId || s.child._id === childId) && (s.toSort || s.inFeed < 8));
  const pauseAll = () => {
    confirmAction('Pause « à table ! »', `Tiloo annonce le repas à ${cards.map((c: any) => c.child.firstName).join(' et ')} pendant 30 min.`, async () => {
      for (const c of cards) await adult.post(`/children/${c.child._id}/pause`, { minutes: 30, reason: 'meal' }).catch(() => {});
      notify('Pause lancée', 'Tiloo annonce le repas.');
      reload();
    }, 'Lancer la pause');
  };
  return (
    <PScreen refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentStyle={{ paddingHorizontal: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 }}>
        <View>
          <Text style={[pt.muted, { fontFamily: F.pMedium }]}>{todayLabel()}</Text>
          <Text style={pt.h1}>Bonjour {data.user.name}</Text>
        </View>
        <Pressable accessibilityLabel="Alertes" onPress={() => router.push('/parent/alerts')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bell" size={22} stroke={1.8} />
          {data.unreadAlerts ? <View style={{ position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: C.urgent, borderWidth: 2, borderColor: '#fff' }} /> : null}
        </Pressable>
      </View>
      {(profile?.children || data.children).length > 1 ? <ChildSelector items={profile?.children || data.children} value={childId} onChange={setChildId} /> : null}
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        {urgent.map((a: any) => (
          <View key={a.id} style={{ backgroundColor: C.urgentBg, borderWidth: 1, borderColor: C.urgentBorder, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.urgent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="alert" size={22} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.pBold, fontSize: 12, color: C.urgentText, textTransform: 'uppercase', letterSpacing: 0.4 }}>Urgent · {a.child?.firstName}</Text>
              <Text style={[pt.semi, { marginTop: 2 }]}>{a.title}</Text>
              <Text style={[pt.muted, { marginTop: 2 }]} numberOfLines={2}>{ago(a.createdAt)} · {a.subtitle}</Text>
            </View>
            <Pressable onPress={() => router.push({ pathname: '/parent/alert/[id]', params: { id: a.id } })} style={{ alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, backgroundColor: C.urgent }}>
              <Text style={{ fontFamily: F.pSemi, color: '#fff', fontSize: 14 }}>Voir</Text>
            </Pressable>
          </View>
        ))}

        {selection.map((s: any) => (
          <Pressable key={s.child._id} onPress={() => router.push({ pathname: '/parent/reels-sort', params: { child: s.child._id } })} style={({ pressed }) => ({ backgroundColor: C.nuit, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.9 : 1 })}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.pMedium, fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>Sélection de Tiloo</Text>
              <Text style={{ fontFamily: F.pBold, fontSize: 17, color: '#fff' }}>{s.toSort ? `${s.toSort} reels à trier pour ${s.child.firstName}` : `Ajoutez des sources pour ${s.child.firstName}`}</Text>
              <Text style={{ fontFamily: F.p, fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 }}>Plus que {s.inFeed} reel{s.inFeed > 1 ? 's' : ''} dans son fil</Text>
            </View>
            <View style={{ backgroundColor: C.citron, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 }}>
              <Text style={{ fontFamily: F.pBold, fontSize: 14, color: C.nuit }}>{s.toSort ? 'Trier' : 'Ajouter'}</Text>
            </View>
          </Pressable>
        ))}

        <Card padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, paddingBottom: 10 }}>
            <Text style={pt.h3}>À traiter <Text style={{ color: C.muted, fontFamily: F.pMedium }}>· {todo.length}</Text></Text>
            <Pressable onPress={() => router.push('/parent/inbox')} hitSlop={10}><Text style={{ fontFamily: F.pSemi, color: C.info }}>Tout voir</Text></Pressable>
          </View>
          {todo.length === 0 ? <Empty title="Tout est à jour" text="Rien à valider pour le moment." /> : todo.slice(0, 5).map((i: any) => (
            <InboxRow key={`${i.type}-${i.id}-${i.childId || ''}`} item={i} onAct={(ok) => act(i, ok)} onOpen={() => open(i)} />
          ))}
        </Card>

        {cards.map((c: any) => (
          <Card key={c.child._id} onPress={() => router.push({ pathname: '/parent/child/[id]', params: { id: c.child._id } })} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.child.color }} />
              <Text style={[pt.semi, { flex: 1 }]}>{c.child.firstName} aujourd’hui</Text>
              {c.pause?.active && new Date(c.pause.until) > new Date() ? <Text style={[pt.muted, { color: C.watch }]}>En pause</Text> : null}
              <Icon name="chevronRight" size={16} color={C.muted} />
            </View>
            <View style={{ flexDirection: 'row' }}>
              {[
                { label: 'Temps aujourd’hui', value: `${c.today.minutes} min` },
                { label: 'Étoiles gagnées', value: `+${c.starsToday}` },
                { label: 'Bonnes réponses', value: c.goodRate === null ? '—' : `${c.goodRate} %` },
              ].map((s) => (
                <View key={s.label} style={{ flex: 1, gap: 2 }}>
                  <Text style={[pt.muted, { fontSize: 12 }]}>{s.label}</Text>
                  <Text style={{ fontFamily: F.pBold, fontSize: 20, color: C.nuit }}>{s.value}</Text>
                </View>
              ))}
            </View>
          </Card>
        ))}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => router.push('/parent/mission-new')} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="backpack" size={20} stroke={1.8} />
            <Text style={pt.semi}>Nouvelle mission</Text>
          </Pressable>
          <Pressable onPress={pauseAll} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="utensils" size={20} stroke={1.8} />
            <Text style={pt.semi}>Pause « à table »</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => router.push('/parent/note-new')} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="mail" size={20} stroke={1.8} />
            <Text style={pt.semi}>Message via Tiloo</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/parent/challenge-new')} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="trophy" size={20} stroke={1.8} />
            <Text style={pt.semi}>Défier mon enfant</Text>
          </Pressable>
        </View>
      </View>
    </PScreen>
  );
}
