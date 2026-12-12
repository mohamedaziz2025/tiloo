import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Card, ErrorText, Field, Loader, notify, PButton, PHeader, PScreen, pt, Tag } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Réservé aux formules qui incluent les cercles de parents.
export default function Post() {
  return <PremiumGate feature="community" title="Discussion"><PostContent /></PremiumGate>;
}

function PostContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data, reload } = useApi<any>(adult, `/community/posts/${id}`);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  if (!data) return <PScreen header={<PHeader title="Discussion" />}><Loader /></PScreen>;
  const answer = async () => {
    setErr(null);
    try {
      await adult.post(`/community/posts/${id}/answers`, { text });
      setText('');
      reload();
    } catch (e: any) {
      setErr(e.message);
    }
  };
  const report = async () => {
    const r = await adult.post(`/community/posts/${id}/report`, { reason: 'inapproprié' });
    notify(r.message);
  };
  return (
    <PScreen header={<PHeader title={data.circle?.name || 'Discussion'} right={<PButton small variant="ghost" icon="flag" label="Signaler" onPress={report} />} />}>
      <Card style={{ gap: 8 }}>
        <Text style={pt.h2}>{data.title}</Text>
        {data.text ? <Text style={pt.body}>{data.text}</Text> : null}
        <Text style={pt.muted}>{data.author} · {ago(data.createdAt)}</Text>
      </Card>
      <Text style={[pt.h3, { marginTop: 18, marginBottom: 8 }]}>{data.answers.length} réponse{data.answers.length > 1 ? 's' : ''}</Text>
      <View style={{ gap: 10 }}>
        {data.answers.map((a: any) => (
          <Card key={a.id} style={{ gap: 6, borderWidth: a.expert ? 1 : 0, borderColor: C.ok }}>
            {a.expert ? <Tag label={`Expert · ${a.expert.profession}`} icon="award" color={C.ok} bg={C.okBg} /> : null}
            <Text style={pt.body}>{a.text}</Text>
            <Text style={pt.muted}>{a.author} · {ago(a.createdAt)}</Text>
          </Card>
        ))}
      </View>
      <Card style={{ marginTop: 16, gap: 10 }}>
        <Field label="Votre réponse" value={text} onChangeText={setText} multiline placeholder="Partagez votre expérience avec bienveillance…" />
        <Text style={pt.muted}>Rappel : pas de photo ni de nom d’enfant.</Text>
        <ErrorText text={err} />
        <PButton label="Répondre" disabled={!text.trim()} onPress={answer} />
      </Card>
    </PScreen>
  );
}
