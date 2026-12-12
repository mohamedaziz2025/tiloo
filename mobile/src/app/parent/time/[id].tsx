import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { Card, Chip, Loader, notify, PButton, PHeader, PScreen, pt, Section, Stepper } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';
import { useChildSettings } from '@/lib/useChildSettings';

const DAYS = [{ v: 1, l: 'Lun' }, { v: 2, l: 'Mar' }, { v: 3, l: 'Mer' }, { v: 4, l: 'Jeu' }, { v: 5, l: 'Ven' }, { v: 6, l: 'Sam' }, { v: 0, l: 'Dim' }];
const hh = (t: string) => Number(t.split(':')[0]);
const fmt = (h: number) => `${String(h).padStart(2, '0')}:00`;

// 80 · Temps et horaires : durée par jour, plages, semaine et week-end, pause à distance ; aperçu en frise de la journée.
export default function TimeSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { child, s, save } = useChildSettings(id);
  if (!s) return <PScreen header={<PHeader title="Temps et horaires" />}><Loader /></PScreen>;
  const start = hh(s.schedule.start);
  const end = hh(s.schedule.end);
  const ms = hh(s.messaging.start);
  const me = hh(s.messaging.end);
  const pause = async () => {
    await adult.post(`/children/${id}/pause`, { minutes: 30, reason: 'meal' });
    notify('Pause « à table ! »', `Tiloo annonce le repas à ${child.firstName} pendant 30 min.`);
  };
  return (
    <PScreen header={<PHeader title="Temps et horaires" subtitle={child.firstName} />}>
      <Card style={{ gap: 10 }}>
        <Text style={pt.label}>Aperçu de la journée</Text>
        <View style={{ height: 34, borderRadius: 8, backgroundColor: C.brume, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: `${(start / 24) * 100}%`, width: `${((end - start) / 24) * 100}%`, top: 0, bottom: 0, backgroundColor: C.tintMandarine }} />
          <View style={{ position: 'absolute', left: `${(ms / 24) * 100}%`, width: `${((me - ms) / 24) * 100}%`, bottom: 0, height: 8, backgroundColor: C.lavande }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[0, 6, 12, 18, 24].map((h) => <Text key={h} style={pt.muted}>{h} h</Text>)}
        </View>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: C.tintMandarine }} /><Text style={pt.muted}>Tiloo ouvert</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 12, height: 4, backgroundColor: C.lavande }} /><Text style={pt.muted}>Messagerie</Text></View>
        </View>
      </Card>
      <Section title="Durée par jour">
        <Card padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 }}>
            <View><Text style={pt.semi}>En semaine</Text><Text style={pt.muted}>Du lundi au vendredi</Text></View>
            <Stepper value={s.dailyMinutes.week} step={5} min={10} max={180} suffix=" min" onChange={(v) => save({ dailyMinutes: { week: v } })} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <View><Text style={pt.semi}>Le week-end</Text><Text style={pt.muted}>Samedi et dimanche</Text></View>
            <Stepper value={s.dailyMinutes.weekend} step={5} min={10} max={240} suffix=" min" onChange={(v) => save({ dailyMinutes: { weekend: v } })} />
          </View>
        </Card>
        <Text style={[pt.muted, { marginTop: 6 }]}>Tiloo prévient à 10, 5 et 2 minutes, et l’activité en cours n’est jamais coupée.</Text>
      </Section>
      <Section title="Plage d’ouverture">
        <Card padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 }}>
            <Text style={pt.semi}>Tiloo se réveille</Text>
            <Stepper value={start} min={6} max={end - 1} suffix=" h" onChange={(v) => save({ schedule: { start: fmt(v) } })} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <Text style={pt.semi}>Tiloo s’endort</Text>
            <Stepper value={end} min={start + 1} max={22} suffix=" h" onChange={(v) => save({ schedule: { end: fmt(v) } })} />
          </View>
        </Card>
      </Section>
      <Section title="Messagerie ouverte">
        <Card padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 }}>
            <Text style={pt.semi}>De</Text>
            <Stepper value={ms} min={6} max={me - 1} suffix=" h" onChange={(v) => save({ messaging: { start: fmt(v) } })} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <Text style={pt.semi}>À</Text>
            <Stepper value={me} min={ms + 1} max={22} suffix=" h" onChange={(v) => save({ messaging: { end: fmt(v) } })} />
          </View>
        </Card>
      </Section>
      <Section title="Jours autorisés">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DAYS.map((d) => {
            const on = s.allowedDays.includes(d.v);
            return <Chip key={d.v} label={d.l} selected={on} onPress={() => save({ allowedDays: on ? s.allowedDays.filter((x: number) => x !== d.v) : [...s.allowedDays, d.v] })} />;
          })}
        </View>
      </Section>
      <Section title="Pause immédiate">
        <PButton variant="secondary" icon="utensils" label="Pause « à table ! » (30 min)" onPress={pause} />
        <Text style={[pt.muted, { marginTop: 6 }]}>Annoncée par Tiloo, sans vous nommer.</Text>
      </Section>
    </PScreen>
  );
}
