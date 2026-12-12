import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, Chip, Loader, PHeader, PScreen, pt, Section, Tag } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Réservé aux formules qui incluent les conseils d’experts.
export default function Advice() {
  return <PremiumGate feature="community" title="Conseils"><AdviceContent /></PremiumGate>;
}

// 77 · Conseils : fiches par âge et par sujet, conseil de la semaine lié à l'activité réelle de l'enfant.
function AdviceContent() {
  const { adult } = useAuth();
  const [cat, setCat] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { data } = useApi<any[]>(adult, `/advice${cat ? `?category=${encodeURIComponent(cat)}` : ''}`);
  const weekly = useApi<any[]>(adult, '/advice/weekly').data;
  const cats = ['Écrans', 'Sommeil', 'Devoirs', 'Harcèlement', 'Alimentation', 'Fratrie', 'Entrée au collège', 'Langage', 'Activités'];
  const list = (data || []).filter((a) => !saved || a.saved);
  return (
    <PScreen header={<PHeader title="Conseils" />}>
      {weekly?.length ? (
        <Section title="Conseil de la semaine" style={{ marginTop: 0 }}>
          <View style={{ gap: 10 }}>
            {weekly.map((w) => (
              <Card key={w.child.id} onPress={() => w.advice && router.push({ pathname: '/parent/advice/[id]', params: { id: w.advice._id } })} style={{ gap: 6, borderLeftWidth: 4, borderLeftColor: w.child.color }}>
                <Text style={pt.semi}>{w.headline}</Text>
                {w.advice ? <Text style={pt.muted}>{w.advice.title} · {w.advice.minutes} min</Text> : null}
              </Card>
            ))}
          </View>
        </Section>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 16 }}>
        <Chip label="Tout" selected={!cat && !saved} onPress={() => { setCat(null); setSaved(false); }} />
        <Chip label="Enregistrés" selected={saved} onPress={() => setSaved(!saved)} />
        {cats.map((c) => <Chip key={c} label={c} selected={cat === c} onPress={() => setCat(cat === c ? null : c)} />)}
      </ScrollView>
      {!data ? <Loader /> : (
        <View style={{ gap: 10 }}>
          {list.map((a) => (
            <Card key={a._id} onPress={() => router.push({ pathname: '/parent/advice/[id]', params: { id: a._id } })} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: a.color || C.lagon, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={a.icon || 'book'} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Tag label={a.category} />
                  <Tag label={`${a.ageMin}-${a.ageMax} ans`} color={C.muted} bg={C.brume} />
                  {a.saved ? <Tag label="Enregistré" icon="bookmark" color={C.ok} bg={C.okBg} /> : null}
                </View>
                <Text style={pt.h3}>{a.title}</Text>
                <Text style={pt.muted} numberOfLines={2}>{a.summary}</Text>
              </View>
            </Card>
          ))}
          {!list.length ? <Text style={pt.muted}>Aucune fiche ici pour le moment.</Text> : null}
        </View>
      )}
    </PScreen>
  );
}
