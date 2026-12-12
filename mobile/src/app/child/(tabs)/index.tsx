import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Celebrate from '@/components/Celebrate';
import Icon from '@/components/Icon';
import { GoalCard, KidButton, Loading, SpeakText, StarPill, SunMeter, sunText } from '@/components/kid/ui';
import ReelArt, { ReelThumb } from '@/components/ReelArt';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { useSession } from '@/lib/childSession';
import { success, tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';
import { MISSION_ICON, MISSION_TINT, SUBJECT_SHORT } from '@/lib/kid';
import { useApi } from '@/lib/useApi';
import { speak } from '@/lib/voice';

// 17 · Accueil : ma prochaine récompense avec sa jauge, missions du jour, jeu du jour, nouveaux reels, défis en cours.
export default function KidHome() {
  const { kid, child, setChild } = useAuth();
  const session = useSession();
  const { tablet, gutter, k, col } = useLayout();
  const { data, reload } = useApi<any>(kid, '/child/home');
  const [intro, setIntro] = useState<any>(null);

  useEffect(() => {
    if (!data) return;
    if (data.child) setChild({ ...child, ...data.child });
    if (data.intros?.length) setIntro(data.intros[0]);
    // Tiloo annonce les nouvelles missions à voix haute.
    const m = data.missions?.find((x: any) => !x.announced && x.status === 'todo');
    if (m && child?.settings?.sounds !== false) {
      speak(`Nouvelle mission : ${m.title.toLowerCase()}${m.due ? `, ${m.due}` : ''}. ${m.stars} étoiles à gagner !`);
      kid.post(`/missions/${m.id}/seen`).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: session.bg }}><Loading /></SafeAreaView>;
  const state = session.state || data.state;
  const [l1, l2] = sunText(state);
  const me = data.child;
  const stars = child?.stars ?? me.stars;
  const todayMissions = data.missions.slice(0, tablet ? 4 : 3);

  const missionsCard = (
    <View style={{ backgroundColor: '#fff', borderRadius: 22, borderWidth: 1, borderColor: C.ligne, overflow: 'hidden' }}>
      <Pressable onPress={() => router.push('/child/missions')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, paddingBottom: 10 }}>
        <Tiloo size={26} bounce={false} />
        <SpeakText style={{ flex: 1, fontFamily: F.title, fontSize: 19 * k, color: C.nuit }}>Tes missions</SpeakText>
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>{data.missions.length} aujourd’hui</Text>
      </Pressable>
      {todayMissions.length === 0 ? (
        <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre, paddingHorizontal: 14, paddingBottom: 14 }}>Pas de mission pour l’instant. Profites-en pour jouer !</Text>
      ) : todayMissions.map((m: any) => (
        <Pressable key={m.id} onPress={() => { tap(); router.push({ pathname: '/child/mission/[id]', params: { id: m.id } }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.ligne }}>
          <View style={{ width: 42 * k, height: 42 * k, borderRadius: 12, backgroundColor: MISSION_TINT[m.template] || C.tintCitron, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={MISSION_ICON[m.template] || 'star'} size={22 * k} color={C.nuit} stroke={2} />
          </View>
          <View style={{ flex: 1 }}>
            <SpeakText style={{ fontFamily: F.kidBold, fontSize: 16 * k, color: C.nuit }}>{m.title}</SpeakText>
            <Text style={{ fontFamily: F.kidBold, fontSize: 13 * k, color: C.encre }}>⭐ +{m.stars}{m.due ? ` · ${m.due}` : ''}</Text>
          </View>
          {m.status === 'submitted' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="clock" size={16} color={C.ok} stroke={2.2} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 13 * k, color: C.ok }}>En attente</Text>
            </View>
          ) : (
            <View style={{ backgroundColor: C.mandarine, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 3, borderBottomColor: C.mandarineDark }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 13 * k, color: C.nuit }}>C’est fait</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );

  const gameTile = (
    <Pressable onPress={() => { tap(); router.push({ pathname: '/child/game/[subject]', params: { subject: data.game.subject, topic: data.game.topic, daily: '1' } }); }} style={{ flex: 1, minHeight: 140 * k, backgroundColor: tablet ? C.nuit : '#fff', borderRadius: 22, borderWidth: tablet ? 0 : 1, borderColor: C.ligne, padding: 14, gap: 8, justifyContent: 'space-between' }}>
      <View style={{ width: 40 * k, height: 40 * k, borderRadius: 12, backgroundColor: C.menthe, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.logo, fontSize: 16 * k, color: C.nuit }}>{SUBJECT_SHORT[data.game.subject] || '×÷'}</Text>
      </View>
      <View>
        {tablet ? <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.citron }}>JEU DU JOUR</Text> : null}
        <SpeakText style={{ fontFamily: F.title, fontSize: 17 * k, lineHeight: 21 * k, color: tablet ? '#fff' : C.nuit }}>{tablet ? data.game.title : `Jeu du jour : ${data.game.short}`}</SpeakText>
        {data.game.upTo ? <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: tablet ? C.citron : C.mentheDark, marginTop: 4 }}>⭐ jusqu’à +{data.game.upTo}</Text> : <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: tablet ? '#fff' : C.encre, marginTop: 4 }}>Étoiles du jour gagnées !</Text>}
      </View>
    </Pressable>
  );

  const reelsTile = (
    <Pressable onPress={() => { tap(); router.push('/child/reels'); }} style={{ flex: 1, minHeight: 140 * k, borderRadius: 22, overflow: 'hidden', backgroundColor: C.nuit }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        {data.reels.preview?.[0] ? <ReelThumb reel={data.reels.preview[0]} /> : <ReelArt shape="planet" color="#16193A" accent="#F2B880" width="100%" height="100%" />}
      </View>
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: 14 }}>
        <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: '#fff' }}>{data.reels.fresh ? `${data.reels.fresh} nouveaux reels` : 'Tes reels'}</Text>
        <Text style={{ fontFamily: F.title, fontSize: 18 * k, color: '#fff' }}>Pour toi</Text>
      </View>
    </Pressable>
  );

  const challengesTile = data.challenges.waiting ? (
    <Pressable onPress={() => { tap(); router.push('/child/messages'); }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 22, borderWidth: 1, borderColor: C.ligne, padding: 14 }}>
      <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="trophy" size={22} color={C.citron} stroke={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <SpeakText style={{ fontFamily: F.title, fontSize: 17 * k, color: C.nuit }}>{data.challenges.waiting} défi{data.challenges.waiting > 1 ? 's' : ''} t’attend{data.challenges.waiting > 1 ? 'ent' : ''}</SpeakText>
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }} numberOfLines={1}>{data.challenges.from.join(' et ')}</Text>
      </View>
      <Icon name="chevronRight" size={20} color={C.encre} />
    </Pressable>
  ) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: session.bg }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 130, gap: 14 * k }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 }}>
          <Pressable onPress={() => router.push('/child/profile')} accessibilityLabel="Mon profil" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Avatar avatar={me.avatar} equippedOutfit={me.equipped?.outfit} size={44 * k} />
            <View>
              <Text style={{ fontFamily: F.kidBold, fontSize: 12 * k, color: C.encre }}>Salut</Text>
              <Text style={{ fontFamily: F.logo, fontSize: 21 * k, lineHeight: 24 * k, color: C.nuit }} numberOfLines={1}>{me.pseudo || me.firstName}</Text>
            </View>
          </Pressable>
          <StarPill count={stars} onPress={() => router.push('/child/shop')} />
        </View>

        {data.goal ? <GoalCard goal={data.goal} stars={stars} big={tablet} onPress={() => router.push('/child/shop')} /> : (
          <Pressable onPress={() => router.push('/child/shop')} style={{ backgroundColor: C.citron, borderRadius: 24, padding: 16 }}>
            <Text style={{ fontFamily: F.title, fontSize: 19, color: C.nuit }}>Choisis ta prochaine récompense dans la boutique de Tiloo !</Text>
          </Pressable>
        )}

        {missionsCard}

        {tablet ? (
          <>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              {gameTile}
              {challengesTile || reelsTile}
            </View>
            {data.reels.preview?.length ? (
              <>
                <Text style={{ fontFamily: F.title, fontSize: 22, color: C.nuit }}>Nouveaux reels pour toi</Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {data.reels.preview.map((r: any) => (
                    <Pressable key={r._id} onPress={() => router.push('/child/reels')} style={{ width: col(3), height: col(3) * 1.15, borderRadius: 18, overflow: 'hidden' }}>
                      <ReelThumb reel={r} />
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {gameTile}
              {reelsTile}
            </View>
            {challengesTile}
          </>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.ligne, paddingVertical: 8, paddingHorizontal: 12 }}>
          <SunMeter ratio={state?.ratio ?? 1} evening={state?.evening} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>{l1}</Text>
            <Text style={{ fontFamily: F.kid, fontSize: 13, color: C.encre }}>{l2}</Text>
          </View>
        </View>

        {data.reviewed?.filter((v: any) => v.status === 'published').slice(0, 1).map((v: any) => (
          <Pressable key={v._id} onPress={() => router.push('/child/my-videos')} style={{ backgroundColor: C.tintMenthe, borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="check" color={C.ok} stroke={2.6} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>Ta vidéo « {v.title} » est en ligne !</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Modal visible={!!intro} transparent animationType="fade" onRequestClose={() => setIntro(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(30,34,64,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          {intro ? (
            <View style={{ backgroundColor: C.creme, borderRadius: 32, padding: 24, alignItems: 'center', gap: 16, alignSelf: 'stretch', maxWidth: 520 }}>
              <Celebrate />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: -10 }}>
                <Avatar avatar={me.avatar} size={96} />
                <Tiloo size={90} mood="proud" />
                <Avatar avatar={intro.friend.avatar} size={96} />
              </View>
              <Text style={{ fontFamily: F.logo, fontSize: 26, color: C.nuit, textAlign: 'center' }}>Toi et {intro.friend.firstName}, vous êtes amis !</Text>
              <Text style={{ fontFamily: F.kidBold, fontSize: 17, color: C.encre, textAlign: 'center' }}>Vous pouvez discuter et vous lancer des défis dans Messages.</Text>
              <KidButton
                style={{ alignSelf: 'stretch' }}
                label="Super !"
                onPress={async () => {
                  tap();
                  success();
                  await kid.post(`/friends/intros/${intro.id}/seen`).catch(() => {});
                  setIntro(null);
                  reload();
                }}
              />
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
