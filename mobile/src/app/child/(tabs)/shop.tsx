import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Celebrate from '@/components/Celebrate';
import Icon from '@/components/Icon';
import { Gauge, KidButton, Loading, Pill, rewardIcon, SpeakText, StarPill, TabTitle } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success, tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F, textOn } from '@/lib/theme';
import { takeReward } from '@/lib/kid';
import { useApi } from '@/lib/useApi';

const CATS = [
  { key: 'rewards', label: 'Récompenses' },
  { key: 'avatar', label: 'Mon avatar' },
  { key: 'tiloo', label: 'Tiloo' },
] as const;

// 18 · Boutique de Tiloo : onglet central. Récompenses réelles choisies en coulisse par le parent,
// objets pour l'avatar et pour Tiloo ; affichage en liste ou en cartes, au choix de l'enfant.
export default function Shop() {
  const { kid, child, setChild } = useAuth();
  const { tablet, gutter, col } = useLayout();
  const { data, reload } = useApi<any>(kid, '/shop');
  const [cat, setCat] = useState<'rewards' | 'avatar' | 'tiloo'>('rewards');
  const [view, setView] = useState<'list' | 'cards'>(tablet ? 'cards' : 'list');
  const [msg, setMsg] = useState<string | null>(null);
  const [bought, setBought] = useState<string | null>(null);
  useEffect(() => {
    AsyncStorage.getItem('tiloo.shopView').then((v) => v && setView(v as any)).catch(() => {});
  }, []);
  const switchView = (v: 'list' | 'cards') => {
    tap();
    setView(v);
    AsyncStorage.setItem('tiloo.shopView', v).catch(() => {});
  };
  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}><Loading /></SafeAreaView>;

  const refreshMe = async () => {
    const me = await kid.get('/child/me').catch(() => null);
    if (me) setChild(me);
    reload();
  };
  const take = async (r: any) => {
    setMsg(null);
    try {
      const res = await takeReward(kid, r);
      setBought(res.title);
      refreshMe();
    } catch (e: any) {
      setMsg(e.message);
    }
  };
  const buyItem = async (item: any) => {
    tap();
    setMsg(null);
    try {
      if (item.owned) await kid.post('/shop/equip', { slot: item.slot, id: data.equipped?.[item.slot] === item.id ? null : item.id });
      else {
        await kid.post('/shop/buy', { id: item.id });
        success();
        setMsg(`Tu as eu : ${item.name} !`);
      }
      refreshMe();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const action = (r: any, small = true) =>
    r.pending ? (
      <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.mentheDark, textAlign: 'center' }}>Elle arrive bientôt</Text>
    ) : !r.available ? (
      <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre, textAlign: 'center' }}>{r.note}</Text>
    ) : r.left > 0 ? (
      <View style={{ gap: 4, minWidth: 96 }}>
        <Gauge value={(r.cost - r.left) / r.cost} color={C.citron} track={C.ligne} height={8} />
        <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.encre, textAlign: 'center' }}>Encore {r.left}</Text>
      </View>
    ) : (
      <Pill small={small} label="Je le prends" onPress={() => take(r)} />
    );

  const rewards = data.rewards;
  const items = data.items.filter((i: any) => i.cat === (cat === 'tiloo' ? 'tiloo' : 'avatar'));
  const n = tablet ? 3 : 2;
  const bubble = data.affordable ? `Tu peux déjà t’offrir ${data.affordable} récompense${data.affordable > 1 ? 's' : ''} !` : data.goal ? `Encore ${data.goal.left} étoiles pour ${data.goal.title.toLowerCase()}. Tu y es presque !` : 'Gagne des étoiles avec tes missions et les jeux !';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: gutter, paddingBottom: 130, gap: 14 }}>
        <TabTitle title={'La boutique\nde Tiloo'} right={<StarPill count={data.stars} />} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Tiloo size={48} mood="proud" equipped={data.equipped} bounce={false} />
          <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 18, padding: 12 }}>
            <SpeakText style={{ fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>{bubble}</SpeakText>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {CATS.map((c) => (
            <Pressable key={c.key} onPress={() => { tap(); setCat(c.key); }} style={{ paddingHorizontal: 14, minHeight: 40, borderRadius: 20, backgroundColor: cat === c.key ? C.mandarine : '#fff', borderBottomWidth: cat === c.key ? 3 : 0, borderBottomColor: C.mandarineDark, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>{c.label}</Text>
            </Pressable>
          ))}
        </View>
        {msg ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.nuit, textAlign: 'center' }}>{msg}</Text> : null}

        {cat === 'rewards' ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: F.title, fontSize: 19, color: C.nuit }}>{rewards.length} récompense{rewards.length > 1 ? 's' : ''}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['list', 'cards'] as const).map((v) => (
                  <Pressable key={v} accessibilityLabel={v === 'list' ? 'Afficher en liste' : 'Afficher en cartes'} onPress={() => switchView(v)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: view === v ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={v === 'list' ? 'list' : 'grid'} size={18} color={view === v ? '#fff' : C.nuit} stroke={2.2} />
                  </Pressable>
                ))}
              </View>
            </View>
            {!rewards.length ? <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.encre }}>Tiloo prépare des surprises… Reviens bientôt !</Text> : view === 'list' ? (
              <View style={{ gap: 10 }}>
                {rewards.map((r: any) => (
                  <Pressable key={r.id} onPress={() => router.push({ pathname: '/child/reward/[id]', params: { id: r.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 24, padding: 12, marginTop: r.goal ? 8 : 0 }}>
                    {r.goal ? <View style={{ position: 'absolute', left: 12, top: -9, backgroundColor: C.nuit, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontFamily: F.kidBold, fontSize: 11, color: '#fff' }}>Mon objectif</Text></View> : null}
                    <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: r.color || C.mandarine, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={rewardIcon(r.icon)} size={26} color={textOn(r.color || C.mandarine)} stroke={2.2} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: F.title, fontSize: 17, lineHeight: 20, color: C.nuit }}>{r.title}</Text>
                      <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>⭐ {r.cost}{r.isNew ? '  · Nouveau !' : ''}</Text>
                    </View>
                    {action(r)}
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {rewards.map((r: any) => (
                  <Pressable key={r.id} onPress={() => router.push({ pathname: '/child/reward/[id]', params: { id: r.id } })} style={{ width: col(n), backgroundColor: '#fff', borderRadius: 24, padding: 10, gap: 8, marginTop: r.goal ? 8 : 0 }}>
                    {r.goal ? <View style={{ position: 'absolute', left: 10, top: -9, zIndex: 2, backgroundColor: C.nuit, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontFamily: F.kidBold, fontSize: 11, color: '#fff' }}>Mon objectif</Text></View> : null}
                    <View style={{ height: col(n) * 0.62, borderRadius: 18, backgroundColor: r.color || C.mandarine, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={rewardIcon(r.icon)} size={40} color={textOn(r.color || C.mandarine)} stroke={2} />
                    </View>
                    <Text style={{ fontFamily: F.title, fontSize: 16, lineHeight: 19, color: C.nuit, minHeight: 38 }}>{r.title}</Text>
                    <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>⭐ {r.cost}</Text>
                    {action(r)}
                  </Pressable>
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            <View style={{ alignItems: 'center' }}>
              {cat === 'avatar' ? <Avatar avatar={child?.avatar} equippedOutfit={data.equipped?.outfit} size={120} /> : <Tiloo size={120} equipped={data.equipped} mood="happy" />}
            </View>
            {cat === 'tiloo' ? <KidButton small icon="house" label="La maison de Tiloo" color="#fff" onPress={() => router.push('/child/house')} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {items.map((i: any) => {
                const worn = data.equipped?.[i.slot] === i.id;
                return (
                  <Pressable key={i.id} accessibilityLabel={`${i.name}, ${i.price} étoiles`} onPress={() => buyItem(i)} style={{ width: col(n), backgroundColor: worn ? C.tintMenthe : '#fff', borderRadius: 24, padding: 14, alignItems: 'center', gap: 6, opacity: !i.owned && data.stars < i.price ? 0.55 : 1 }}>
                    <Text style={{ fontSize: 44 }}>{i.emoji}</Text>
                    <Text style={{ fontFamily: F.title, fontSize: 16, color: C.nuit, textAlign: 'center' }}>{i.name}</Text>
                    <Text style={{ fontFamily: F.kidBold, color: i.owned ? C.mentheDark : C.citronDark }}>{i.owned ? (worn ? '✓ Porté' : 'À moi · porter') : `⭐ ${i.price}`}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {/* 20 · Récompense achetée : fête courte, « Elle arrive bientôt ». */}
      <Modal visible={!!bought} transparent animationType="fade" onRequestClose={() => setBought(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(30,34,64,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: C.citron, borderRadius: 32, padding: 26, alignItems: 'center', gap: 14, alignSelf: 'stretch', maxWidth: 480 }}>
            <Celebrate />
            <Tiloo size={130} mood="proud" />
            <Text style={{ fontFamily: F.logo, fontSize: 28, color: C.nuit, textAlign: 'center' }}>{bought}</Text>
            <Text style={{ fontFamily: F.kidBold, fontSize: 18, color: C.nuit, textAlign: 'center' }}>Elle arrive bientôt ! Tiloo s’en occupe.</Text>
            <KidButton style={{ alignSelf: 'stretch' }} label="Trop bien !" color={C.nuit} onPress={() => setBought(null)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
