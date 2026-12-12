import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Gauge, KidButton, SpeakButton, SpeakText } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { useSession } from '@/lib/childSession';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';
import { speak } from '@/lib/voice';

// 45 · À demain : « C'était trop bien aujourd'hui ! », étoiles gagnées, jauge de la récompense, idée sans écran.
export default function Goodnight() {
  const { kid, child } = useAuth();
  const session = useSession();
  const { data } = useApi<any>(kid, '/child/recap');
  const [asleep, setAsleep] = useState(false);
  const goal = data?.goal;
  const stars = data?.stars ?? child?.stars ?? 0;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#3D3B5C' }}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16, paddingBottom: 40, flexGrow: 1 }}>
        <View style={{ alignItems: 'center', gap: 8, marginTop: 20 }}>
          <Icon name="moon" size={44} color={C.citron} fill="#FFE7A3" />
          <Tiloo size={140} mood="sleeping" bounce={false} />
          <SpeakText style={{ fontFamily: F.logo, fontSize: 30, lineHeight: 34, color: '#fff', textAlign: 'center' }}>{asleep ? 'Bonne nuit !' : 'C’était trop bien aujourd’hui !'}</SpeakText>
          <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: '#D6D8F0' }}>On se retrouve demain</Text>
        </View>
        {!asleep ? (
          <>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 22, padding: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>Étoiles gagnées aujourd’hui</Text>
                <Text style={{ fontFamily: F.logo, fontSize: 24, color: '#fff' }}>⭐ +{data?.starsToday ?? 0}</Text>
              </View>
              {goal ? (
                <>
                  <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: '#D6D8F0' }}>{goal.title} : {goal.left ? `plus que ${goal.left} étoiles` : 'elle est à toi !'}</Text>
                  <Gauge value={Math.min(1, stars / goal.cost)} color={C.citron} track="rgba(255,255,255,0.2)" height={10} />
                </>
              ) : null}
            </View>
            {data?.idea ? (
              <View style={{ backgroundColor: C.citron, borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon name="pencil" size={22} stroke={2.2} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.nuit, letterSpacing: 0.6 }}>IDÉE POUR CE SOIR</Text>
                  <Text style={{ fontFamily: F.title, fontSize: 18, lineHeight: 22, color: C.nuit }}>{data.idea}</Text>
                </View>
                <SpeakButton text={data.idea} color="#fff" size={40} />
              </View>
            ) : null}
            <View style={{ flex: 1 }} />
            <KidButton
              label="Bonne nuit Tiloo"
              icon="moon"
              color={C.lavandeDark}
              onPress={async () => {
                speak('Bonne nuit ! On se retrouve demain.');
                setAsleep(true);
                await kid.post('/child/end').catch(() => {});
                session.refresh();
              }}
            />
          </>
        ) : (
          <View style={{ gap: 12, marginTop: 20 }}>
            <KidButton label="Mes missions" icon="backpack" color={C.mandarine} onPress={() => router.push('/child/missions')} />
            <KidButton label="Messages de ma famille" icon="chat" color={C.lavande} onPress={() => router.push('/child/messages')} />
            <KidButton label="Changer de joueur" icon="lock" color="#fff" onPress={() => router.push('/child/exit')} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
