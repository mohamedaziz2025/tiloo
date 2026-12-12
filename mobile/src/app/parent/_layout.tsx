import { Redirect, router, Stack } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { useAuth } from '@/lib/auth';
import { warn } from '@/lib/feedback';
import { ParentProvider, useParent } from '@/lib/parentCtx';
import { useSocketEvents } from '@/lib/socket';
import { C, F } from '@/lib/theme';

function Realtime() {
  const { adultToken, refreshProfile } = useAuth();
  const { bump } = useParent();
  const [banner, setBanner] = useState<any>(null);
  // Droits de la formule relus à l'ouverture de l'espace parent : le profil en cache peut dater.
  useEffect(() => {
    refreshProfile().catch(() => {});
  }, [refreshProfile]);
  useSocketEvents(adultToken, {
    alert: (a) => {
      bump();
      // Urgence hiérarchisée : les alertes urgentes passent avant tout.
      if (a.level === 'urgent') {
        warn();
        setBanner(a);
        setTimeout(() => setBanner(null), 8000);
      }
    },
    inbox: () => bump(),
    message: () => bump(),
    'reward-taken': (p) => {
      bump();
      setBanner({ id: null, level: 'info', title: `${p.child} a choisi « ${p.title} » : pensez à le lui remettre` });
      setTimeout(() => setBanner(null), 6000);
    },
    location: (p) => {
      if (!p.zone && !p.left) return;
      setBanner({ id: null, level: 'info', title: p.zone ? `Arrivée de ${p.firstName} : ${p.zone}` : `Départ de ${p.firstName} : ${p.left}` });
      setTimeout(() => setBanner(null), 6000);
    },
    // Formule activée ou arrêtée par l'équipe Tiloo : les écrans se mettent à jour avec le profil.
    subscription: async (p) => {
      const prof = await refreshProfile().catch(() => null);
      bump();
      const name = prof?.access?.plan?.name;
      const title = p?.status === 'active' ? `${name ? `Formule ${name}` : 'Nouvelle formule'} activée : ses fonctions sont ouvertes` : `Abonnement arrêté : retour à la formule ${name || 'gratuite'}`;
      setBanner({ id: null, level: 'info', to: '/parent/account', title });
      setTimeout(() => setBanner(null), 6000);
    },
    'note-reply': (p) => {
      setBanner({ id: null, level: 'info', title: `${p.child} vous répond avec un sticker`, child: p.child });
      setTimeout(() => setBanner(null), 4000);
    },
  });
  if (!banner) return null;
  const urgent = banner.level === 'urgent';
  return (
    <SafeAreaView pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      <Pressable onPress={() => { setBanner(null); if (banner.id) router.push({ pathname: '/parent/alert/[id]', params: { id: banner.id } }); else if (banner.to) router.push(banner.to); }} style={{ margin: 12, flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: urgent ? C.urgent : C.nuit, borderRadius: 16, padding: 14, elevation: 8, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12 }}>
        <Icon name={urgent ? 'alert' : 'bell'} color="#fff" />
        <View style={{ flex: 1 }}>
          {urgent ? <Text style={{ fontFamily: F.pBold, fontSize: 12, color: '#fff', letterSpacing: 0.4 }}>URGENT · {String(banner.child || '').toUpperCase()}</Text> : null}
          <Text style={{ fontFamily: F.pSemi, fontSize: 15, color: '#fff' }}>{banner.title}</Text>
        </View>
        {banner.id || banner.to ? <Text style={{ fontFamily: F.pSemi, color: '#fff' }}>Voir</Text> : null}
      </Pressable>
    </SafeAreaView>
  );
}

export default function ParentLayout() {
  const { adultToken, ready } = useAuth();
  if (ready && !adultToken) return <Redirect href="/" />;
  return (
    <ParentProvider>
      <View style={{ flex: 1 }}>
        <Stack id={undefined} screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
        <Realtime />
      </View>
    </ParentProvider>
  );
}
