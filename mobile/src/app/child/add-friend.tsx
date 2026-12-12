import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Avatar from '@/components/Avatar';
import { KidButton, KidHeader, KidScreen, kt } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success, warn } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 46 · Ajouter un ami : mon QR et mon code à 6 caractères, bouton Scanner. Pas de recherche par nom, jamais.
export default function AddFriend() {
  const { kid } = useAuth();
  const { data } = useApi<any>(kid, '/friends');
  const [mode, setMode] = useState<'show' | 'type' | 'scan'>('show');
  const [code, setCode] = useState('');
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [perm, requestPerm] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const submit = async (c: string) => {
    setErr(null);
    try {
      const r = await kid.post('/friends/request', { code: c });
      success();
      setResult(r);
    } catch (e: any) {
      warn();
      setErr(e.message);
      setScanned(false);
    }
  };
  if (result) {
    return (
      <KidScreen header={<KidHeader title="Ajouter un ami" />}>
        <View style={{ alignItems: 'center', gap: 16, paddingTop: 30 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Tiloo size={110} mood="happy" />
            <Avatar avatar={result.friend.avatar} size={110} />
          </View>
          <Text style={[kt.h1, { textAlign: 'center' }]}>{result.status === 'accepted' ? `${result.friend.firstName} est déjà ton ami !` : `Demande envoyée à ${result.friend.firstName} !`}</Text>
          <Text style={[kt.body, { textAlign: 'center', color: C.encre }]}>{result.status === 'accepted' ? 'Vous pouvez déjà discuter.' : 'Tiloo vérifie, et je te présente ton nouvel ami très vite.'}</Text>
          <KidButton label="Super !" onPress={() => setResult(null)} />
        </View>
      </KidScreen>
    );
  }
  return (
    <KidScreen header={<KidHeader title="Ajouter un ami" />}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        {[
          { key: 'show', label: 'Mon code' },
          { key: 'type', label: 'Taper' },
          { key: 'scan', label: 'Scanner' },
        ].map((t) => (
          <Pressable key={t.key} onPress={() => { setMode(t.key as any); setErr(null); }} style={{ flex: 1, minHeight: 50, borderRadius: 25, backgroundColor: mode === t.key ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.title, fontSize: 17, color: mode === t.key ? '#fff' : C.nuit }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {mode === 'show' ? (
        <View style={{ alignItems: 'center', gap: 16, backgroundColor: '#fff', borderRadius: 28, padding: 24 }}>
          <Text style={[kt.body, { textAlign: 'center' }]}>Montre ce code à ton ami, en vrai !</Text>
          {data?.myCode ? <QRCode value={`TILOO:${data.myCode}`} size={210} color={C.nuit} /> : null}
          <Text style={{ fontFamily: F.logo, fontSize: 44, letterSpacing: 6, color: C.nuit }}>{data?.myCode || '······'}</Text>
        </View>
      ) : mode === 'type' ? (
        <View style={{ gap: 14 }}>
          <Text style={kt.body}>Tape le code de ton ami :</Text>
          <TextInput value={code} onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} autoCapitalize="characters" autoCorrect={false} placeholder="ABC123" style={{ backgroundColor: '#fff', borderRadius: 24, padding: 18, fontFamily: F.logo, fontSize: 38, letterSpacing: 8, textAlign: 'center', color: C.nuit }} />
          <KidButton label="Ajouter" icon="plus" disabled={code.length !== 6} onPress={() => submit(code)} />
        </View>
      ) : Platform.OS === 'web' ? (
        <Text style={kt.body}>Le scanner marche sur téléphone. Ici, tape le code !</Text>
      ) : !perm?.granted ? (
        <KidButton label="Ouvrir la caméra" icon="camera" onPress={requestPerm} />
      ) : (
        <View style={{ height: 360, borderRadius: 28, overflow: 'hidden' }}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanned ? undefined : ({ data: value }) => {
              setScanned(true);
              submit(String(value).replace(/^TILOO:/, ''));
            }}
          />
        </View>
      )}
      {err ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 20, padding: 12, marginTop: 14 }}>
          <Tiloo size={50} mood="thinking" bounce={false} />
          <Text style={[kt.body, { flex: 1 }]}>{err}</Text>
        </View>
      ) : null}
    </KidScreen>
  );
}
