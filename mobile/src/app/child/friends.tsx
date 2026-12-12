import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Avatar, { AdultBadge } from '@/components/Avatar';
import { KidButton, KidHeader, KidScreen, kt, Loading } from '@/components/kid/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 45 · Mes amis : grille d'avatars, demandes en attente (sans mention des parents).
export default function Friends() {
  const { kid } = useAuth();
  const { data } = useApi<any>(kid, '/friends');
  return (
    <KidScreen header={<KidHeader title="Mes amis" />} footer={<View style={{ padding: 20 }}><KidButton label="Ajouter un ami" icon="qr" color={C.lavande} onPress={() => router.push('/child/add-friend')} /></View>}>
      {!data ? <Loading /> : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
            {data.friends.map((f: any) => (
              <Pressable key={f.id} onPress={() => router.push('/child/messages')} style={{ alignItems: 'center', gap: 6, width: 92 }}>
                <Avatar avatar={f.avatar} size={84} />
                <Text style={{ fontFamily: F.title, fontSize: 17, color: C.nuit }}>{f.firstName}</Text>
              </Pressable>
            ))}
            {!data.friends.length ? <Text style={kt.body}>Pas encore d’amis sur Tiloo. Échange ton code avec un copain ou une copine !</Text> : null}
          </View>
          {data.pending.length ? (
            <>
              <Text style={[kt.h2, { marginTop: 22, marginBottom: 10 }]}>En attente</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
                {data.pending.map((f: any) => (
                  <View key={f.id} style={{ alignItems: 'center', gap: 6, width: 92, opacity: 0.7 }}>
                    <Avatar avatar={f.avatar} size={76} />
                    <Text style={{ fontFamily: F.title, fontSize: 16, color: C.nuit }}>{f.firstName}</Text>
                    <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>⏳ En attente</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
          {data.family?.length ? (
            <>
              <Text style={[kt.h2, { marginTop: 22, marginBottom: 10 }]}>Ma famille</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
                {[...data.siblings.map((s: any) => ({ ...s, kind: 'child' })), ...data.family].map((f: any) => (
                  <View key={f.id} style={{ alignItems: 'center', gap: 6, width: 92 }}>
                    {f.kind === 'child' ? <Avatar avatar={f.avatar} size={76} /> : <AdultBadge name={f.name} color={f.color} size={76} />}
                    <Text style={{ fontFamily: F.title, fontSize: 16, color: C.nuit }} numberOfLines={1}>{f.firstName || f.name}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </KidScreen>
  );
}
