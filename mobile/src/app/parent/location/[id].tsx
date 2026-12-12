import * as ExpoLocation from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import MapTiles from '@/components/parent/MapTiles';
import { Card, Chip, confirmAction, Field, Loader, notify, PButton, PHeader, pt, Section, ToggleRow } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { useSocketEvents } from '@/lib/socket';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';
import { ScrollView } from 'react-native';

const ZONE_ICON: Record<string, string> = { home: 'home', school: 'school', club: 'trophy' };

// Réservé aux formules qui incluent la localisation.
export default function LocationScreen() {
  return <PremiumGate feature="location" title="Localisation"><LocationScreenContent /></PremiumGate>;
}

// 85 · Localisation : carte, dernière position et heure, zones (maison, école), bouton « Faire sonner ».
// Visible seulement si le parent l'a activée et que l'enfant a un appareil à lui. Historique effacé après 24 h.
function LocationScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, adultToken, profile } = useAuth();
  const { data, reload, setData } = useApi<any>(adult, `/location/${id}`);
  const [adding, setAdding] = useState(false);
  const [zoneName, setZoneName] = useState('Club');
  useSocketEvents(adultToken, { location: (p) => String(p.child) === String(id) && reload() });
  useEffect(() => {
    const t = setInterval(reload, 30000);
    return () => clearInterval(t);
  }, [reload]);
  const kids = profile?.children || [];
  const child = kids.find((k: any) => k._id === id);
  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}><PHeader title="Localisation" /><Loader /></SafeAreaView>;

  const settings = async (patch: any) => {
    const next = { enabled: data.enabled, ownDevice: data.ownDevice, ...patch };
    setData({ ...data, ...next });
    await adult.put(`/location/${id}`, next);
    reload();
  };
  const ring = async () => {
    await adult.post(`/location/${id}/ring`);
    notify('L’appareil sonne', `Le téléphone de ${child?.firstName} sonne pendant une minute.`);
  };
  const route = () => {
    if (!data.last) return;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${data.last.lat},${data.last.lng}`);
  };
  const addZone = async (where: 'child' | 'me') => {
    let pos = data.last ? { lat: data.last.lat, lng: data.last.lng } : null;
    if (where === 'me' && Platform.OS !== 'web') {
      const perm = await ExpoLocation.requestForegroundPermissionsAsync();
      if (perm.granted) {
        const p = await ExpoLocation.getCurrentPositionAsync({});
        pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      }
    }
    if (!pos) return notify('Position inconnue', 'Aucune position disponible pour créer la zone.');
    await adult.post(`/location/${id}/zones`, { name: zoneName, icon: zoneName.toLowerCase().includes('école') ? 'school' : zoneName.toLowerCase().includes('maison') ? 'home' : 'club', ...pos, radius: 150 });
    setAdding(false);
    reload();
  };
  const active = data.enabled && data.ownDevice;
  const center = data.last ? { lat: data.last.lat, lng: data.last.lng } : data.zones?.[0] ? { lat: data.zones[0].lat, lng: data.zones[0].lng } : { lat: 48.8566, lng: 2.3522 };
  const where = data.currentZone ? `${child?.firstName} est à : ${data.currentZone}` : data.last ? `Dernière position de ${child?.firstName}` : `Pas encore de position`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View>
          {active ? (
            <MapTiles
              center={center}
              height={300}
              token={adultToken}
              zones={data.zones}
              marker={data.last}
              markerNode={
                <View style={{ alignItems: 'center' }}>
                  <View style={{ padding: 3, borderRadius: 30, backgroundColor: '#fff', elevation: 4 }}><Avatar avatar={child?.avatar} size={46} /></View>
                  <View style={{ width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#fff' }} />
                </View>
              }
            />
          ) : <View style={{ height: 120 }} />}
          <View style={{ position: 'absolute', top: 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/parent'))} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chevronLeft" size={24} />
            </Pressable>
            <View style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: '#fff', justifyContent: 'center', paddingHorizontal: 14 }}>
              <Text style={pt.semi}>Localisation</Text>
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 20, gap: 12, marginTop: -16 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {kids.map((k: any) => <Chip key={k._id} label={k.firstName} dot={k.color} selected={k._id === id} onPress={() => router.replace({ pathname: '/parent/location/[id]', params: { id: k._id } })} />)}
          </View>
          {active ? (
            <Card style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar avatar={child?.avatar} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={pt.h3}>{where}</Text>
                  <Text style={pt.muted}>{data.last ? `Téléphone de ${child?.firstName} · ${ago(data.last.at)}${data.last.accuracy ? ` · précision ${Math.round(data.last.accuracy)} m` : ''}` : `La position s’affichera quand ${child?.firstName} ouvrira Tiloo sur son téléphone.`}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PButton style={{ flex: 1 }} variant="secondary" icon="bell" label="Faire sonner" onPress={ring} />
                <PButton style={{ flex: 1 }} icon="compass" label="Itinéraire" disabled={!data.last} onPress={route} />
              </View>
            </Card>
          ) : null}
          {active ? (
            <Section title="Zones · alerte à l’arrivée et au départ" style={{ marginTop: 8 }}>
              <Card padded={false}>
                {(data.zones || []).map((z: any, i: number) => (
                  <View key={z._id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.ligne }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.brume, alignItems: 'center', justifyContent: 'center' }}><Icon name={ZONE_ICON[z.icon] || 'home'} size={20} stroke={1.8} /></View>
                    <Pressable style={{ flex: 1 }} onLongPress={() => confirmAction('Supprimer la zone ?', z.name, async () => { await adult.del(`/location/${id}/zones/${z._id}`); reload(); }, 'Supprimer', true)}>
                      <Text style={pt.semi}>{z.name}</Text>
                      <Text style={pt.muted}>{Math.round(z.radius)} m autour</Text>
                    </Pressable>
                    <Switch value={z.alerts} onValueChange={async (v) => { await adult.patch(`/location/${id}/zones/${z._id}`, { alerts: v }); reload(); }} trackColor={{ true: C.ok, false: C.ligne }} thumbColor="#fff" />
                  </View>
                ))}
                {!data.zones?.length ? <Text style={[pt.muted, { padding: 14 }]}>Ajoutez la maison, l’école ou le club.</Text> : null}
              </Card>
              {adding ? (
                <Card style={{ marginTop: 10, gap: 10 }}>
                  <Field label="Nom de la zone" value={zoneName} onChangeText={setZoneName} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>{['Maison', 'École', 'Club'].map((n) => <Chip key={n} label={n} selected={zoneName === n} onPress={() => setZoneName(n)} />)}</View>
                  <PButton small label={`Là où est ${child?.firstName}`} disabled={!data.last} onPress={() => addZone('child')} />
                  {Platform.OS !== 'web' ? <PButton small variant="secondary" label="Là où je suis" onPress={() => addZone('me')} /> : null}
                </Card>
              ) : <PButton style={{ marginTop: 10 }} small variant="ghost" icon="plus" label="Ajouter une zone" onPress={() => setAdding(true)} />}
            </Section>
          ) : null}
          <Section title="Réglages" style={{ marginTop: 8 }}>
            <Card padded={false}>
              <ToggleRow border={false} title="Localisation activée" subtitle="Visible par les parents du compte, jamais par les autres utilisateurs." value={data.enabled} onChange={(v) => settings({ enabled: v })} />
              <ToggleRow title={`${child?.firstName} a son propre téléphone`} subtitle="La position n’est envoyée que depuis l’appareil de l’enfant." value={data.ownDevice} onChange={(v) => settings({ ownDevice: v })} />
            </Card>
            <Text style={[pt.muted, { marginTop: 8, textAlign: 'center' }]}>Historique effacé après 24 h · visible par les parents uniquement. Rien ne l’indique dans l’espace enfant, mais le téléphone peut afficher sa propre icône de localisation.</Text>
          </Section>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
