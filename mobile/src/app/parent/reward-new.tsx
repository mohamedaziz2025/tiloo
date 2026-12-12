import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { rewardIcon } from '@/components/kid/ui';
import { Card, Chip, ErrorText, Field, PButton, PHeader, PScreen, pt, Stepper } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { C, F, textOn } from '@/lib/theme';

const ICONS = ['bike', 'gift', 'video', 'utensils', 'music', 'spark', 'moon', 'ticket'];
const COLORS = [C.mandarine, C.lagon, C.menthe, C.lavande, C.citron];
const TYPES = [{ v: 'objet', l: 'Objet' }, { v: 'sortie', l: 'Sortie' }, { v: 'temps', l: 'Temps bonus' }, { v: 'privilege', l: 'Privilège' }];
const AVAIL = [{ v: 'once', l: 'Une fois' }, { v: 'weekly', l: 'Chaque semaine' }, { v: 'unlimited', l: 'Illimitée' }];
const WHEN = ['Quand il veut', 'Le week-end', 'Le mercredi', 'Pendant les vacances'];

// 60 · Ajouter une récompense : photo ou icône et couleur, nom, type, prix avec le temps estimé, disponibilité, moment, aperçu.
export default function RewardNew() {
  const { child } = useLocalSearchParams<{ child?: string }>();
  const { adult, profile } = useAuth();
  const { bump } = useParent();
  const kid = profile?.children?.find((c: any) => c._id === child) || profile?.children?.[0];
  const [icon, setIcon] = useState('bike');
  const [color, setColor] = useState(C.lagon);
  const [photo, setPhoto] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('sortie');
  const [cost, setCost] = useState(250);
  const [availability, setAvailability] = useState('once');
  const [when, setWhen] = useState('Le week-end');
  const [estimate, setEstimate] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      adult.get(`/family/rewards/estimate?cost=${cost}${kid ? `&child=${kid._id}` : ''}`).then((r) => setEstimate(r.text)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [cost, kid, adult]);
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [1, 1] });
    if (!r.canceled && r.assets?.[0]) setPhoto({ uri: r.assets[0].uri, name: 'recompense.jpg', type: 'image/jpeg' });
  };
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await adult.upload('/family/rewards', 'photo', photo, { meta: { title: title.trim(), cost, icon, color, type, availability, when: when === 'Quand il veut' ? undefined : when } });
      bump();
      router.back();
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <PScreen header={<PHeader title="Nouvelle récompense" />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton icon="plus" label="Ajouter à la boutique" disabled={!title.trim()} loading={busy} onPress={save} /></View>}>
      <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Pressable accessibilityLabel="Ajouter une photo" onPress={pick} style={{ width: 84, height: 84, borderRadius: 18, backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {photo ? <Image source={{ uri: photo.uri }} style={{ width: 84, height: 84 }} /> : <Icon name={rewardIcon(icon)} size={38} color={textOn(color)} stroke={1.8} />}
          <View style={{ position: 'absolute', right: 4, bottom: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}><Icon name="camera" size={12} color="#fff" /></View>
        </Pressable>
        <View style={{ flex: 1, gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ICONS.map((i) => (
              <Pressable key={i} accessibilityLabel={i} onPress={() => { setIcon(i); setPhoto(null); }} style={{ width: 34, height: 34, borderRadius: 9, borderWidth: 2, borderColor: icon === i && !photo ? C.nuit : C.ligne, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={rewardIcon(i)} size={16} />
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {COLORS.map((c) => <Pressable key={c} accessibilityLabel={`Couleur ${c}`} onPress={() => setColor(c)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: 3, borderColor: color === c ? C.nuit : '#fff' }} />)}
          </View>
        </View>
      </Card>
      <View style={{ gap: 14, marginTop: 14 }}>
        <Field label="Nom de la récompense" value={title} onChangeText={setTitle} placeholder="Une sortie bowling" maxLength={60} />
        <Text style={[pt.semi, { fontSize: 14 }]}>Type</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TYPES.map((t) => <Chip key={t.v} label={t.l} selected={type === t.v} onPress={() => setType(t.v)} />)}
        </View>
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="star" size={18} color={C.citronDark} /><Text style={pt.semi}>Prix</Text></View>
            <Stepper value={cost} onChange={setCost} step={10} min={10} max={2000} suffix=" ⭐" />
          </View>
          {estimate ? <Text style={pt.muted}>{estimate} de missions et de jeux pour {kid?.firstName || 'votre enfant'}.</Text> : null}
        </Card>
        <Text style={[pt.semi, { fontSize: 14 }]}>Disponible</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {AVAIL.map((a) => <Chip key={a.v} label={a.l} selected={availability === a.v} onPress={() => setAvailability(a.v)} />)}
        </View>
        <Text style={[pt.semi, { fontSize: 14 }]}>Quand</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {WHEN.map((w) => <Chip key={w} label={w} selected={when === w} onPress={() => setWhen(w)} />)}
        </View>
        <Text style={[pt.semi, { fontSize: 14 }]}>Ce que {kid?.firstName || 'votre enfant'} verra dans la boutique de Tiloo</Text>
        <View style={{ backgroundColor: C.creme, borderRadius: 18, padding: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 20, padding: 12 }}>
            <View style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {photo ? <Image source={{ uri: photo.uri }} style={{ width: 50, height: 50 }} /> : <Icon name={rewardIcon(icon)} size={24} color={textOn(color)} stroke={2.2} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.title, fontSize: 17, color: C.nuit }}>{title || 'Une sortie bowling'}</Text>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>⭐ {cost}</Text>
            </View>
            <View style={{ backgroundColor: C.citron, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: 3, borderBottomColor: C.citronDark }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>Nouveau !</Text>
            </View>
          </View>
        </View>
        <ErrorText text={err} />
      </View>
    </PScreen>
  );
}
