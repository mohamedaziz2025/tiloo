import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Avatar, { AdultBadge } from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Card, ChildSelector, Empty, Field, Loader, PHeader, PScreen, pt, Row, Tag } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { useParent } from '@/lib/parentCtx';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 61 · Messages : conversations de l'enfant, recherche, filtre par contact ; messages signalés mis en avant.
export default function Messages() {
  const { adult, profile } = useAuth();
  const { childId, setChildId, tick } = useParent();
  const kids = profile?.children || [];
  const current = childId || kids[0]?._id;
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [contact, setContact] = useState<string | null>(null);
  const { data, reload } = useApi<any>(adult, current ? `/chat/children/${current}?search=${encodeURIComponent(q)}${contact ? `&contact=${contact}` : ''}` : null);
  const mine = useApi<any>(adult, '/chat/conversations');
  useEffect(() => {
    if (tick) { reload(); mine.reload(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  const child = kids.find((k: any) => k._id === current);
  const contacts = (data?.conversations || []).flatMap((c: any) => c.children.filter((k: any) => String(k.id) !== String(current)));
  return (
    <PScreen header={<><PHeader title="Messages" back={false} /><ChildSelector all={false} items={kids} value={current} onChange={(id) => { setChildId(id); setContact(null); }} /></>}>
      <Field placeholder={`Rechercher dans les messages de ${child?.firstName || ''}`} value={search} onChangeText={setSearch} onSubmitEditing={() => setQ(search)} returnKeyType="search" />
      {contacts.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <Text onPress={() => setContact(null)} style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden', backgroundColor: !contact ? C.nuit : '#fff', color: !contact ? '#fff' : C.nuit }}>Tous les contacts</Text>
          {contacts.map((k: any) => (
            <Text key={k.id} onPress={() => setContact(contact === String(k.id) ? null : String(k.id))} style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden', backgroundColor: contact === String(k.id) ? C.nuit : '#fff', color: contact === String(k.id) ? '#fff' : C.nuit }}>{k.firstName}</Text>
          ))}
        </View>
      ) : null}
      {q && data?.results ? (
        <Card padded={false} style={{ marginTop: 14 }}>
          <Text style={[pt.h3, { padding: 14, paddingBottom: 6 }]}>Résultats pour « {q} »</Text>
          {data.results.length === 0 ? <Text style={[pt.muted, { padding: 14 }]}>Aucun message trouvé.</Text> : data.results.map((m: any) => (
            <Row key={m.id} title={m.text} subtitle={`${m.sender?.firstName || m.sender?.name} · ${ago(m.createdAt)}`} onPress={() => router.push({ pathname: '/parent/conversation/[id]', params: { id: m.conversation, highlight: m.id } })} right={m.flags?.length ? <Tag label="Signalé" color={C.urgent} bg={C.urgentBg} icon="alert" /> : null} />
          ))}
        </Card>
      ) : null}
      <Text style={[pt.label, { marginTop: 20, marginBottom: 8 }]}>Conversations de {child?.firstName}</Text>
      {!data ? <Loader /> : (
        <Card padded={false}>
          {data.conversations.length === 0 ? <Empty title="Aucune conversation" /> : data.conversations.map((c: any, i: number) => {
            const other = c.children.find((k: any) => String(k.id) !== String(current));
            return (
              <Row
                key={c.id}
                border={i > 0}
                left={c.kind === 'family' ? <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.tintMandarine, alignItems: 'center', justifyContent: 'center' }}><Icon name="heart" size={20} color={C.mandarineDark} /></View> : other ? <Avatar avatar={other.avatar} size={44} /> : <AdultBadge name={c.title} />}
                title={c.kind === 'family' ? 'Famille' : c.title}
                subtitle={`${c.lastPreview || '—'} · ${c.total} messages`}
                right={c.flagged ? <Tag label={`${c.flagged} signalé${c.flagged > 1 ? 's' : ''}`} color={C.urgent} bg={C.urgentBg} icon="alert" /> : null}
                onPress={() => router.push({ pathname: '/parent/conversation/[id]', params: { id: c.id } })}
              />
            );
          })}
        </Card>
      )}
      <Text style={[pt.label, { marginTop: 20, marginBottom: 8 }]}>Mes conversations</Text>
      <Card padded={false}>
        {(mine.data?.conversations || []).length === 0 ? <Text style={[pt.muted, { padding: 14 }]}>Vos échanges avec vos enfants et les autres parents apparaissent ici.</Text> : mine.data.conversations.map((c: any, i: number) => (
          <Row key={c.id} border={i > 0} icon={c.kind === 'family' ? 'heart' : 'users'} title={c.kind === 'family' ? `Famille · ${c.children.map((k: any) => k.firstName).join(', ')}` : c.title} subtitle={c.lastPreview || 'Écrire un message'} right={c.unread ? <Tag label={String(c.unread)} color="#fff" bg={C.urgent} /> : null} onPress={() => router.push({ pathname: '/parent/conversation/[id]', params: { id: c.id } })} />
        ))}
      </Card>
    </PScreen>
  );
}
