import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { handlePremium, premiumDialog, PremiumTag, showPlans } from '@/components/parent/Premium';
import { Card, Chip, ErrorText, Field, PButton, PHeader, PScreen, pt, Segmented, Stepper } from '@/components/parent/ui';
import { limitLabel, useAccess } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { MISSION_ICON } from '@/lib/kid';
import { useParent } from '@/lib/parentCtx';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const HOURS = [13, 16, 18, 19, 20];
// Types de mission réservés à certaines formules (texte de la fenêtre « Fonction Premium »).
const LOCKED_TEXT = {
  lecon: 'Les missions Leçon font partie des formules Premium : photographiez la leçon, Tiloo prépare le quiz de révision.',
  custom: 'Les missions sur mesure font partie des formules Premium : titre libre, étapes et photo d’exemple.',
};
const SUBJECTS = [
  { key: 'maths', label: 'Maths' }, { key: 'francais', label: 'Français' }, { key: 'anglais', label: 'Anglais' },
  { key: 'hg', label: 'Histoire' }, { key: 'sciences', label: 'Sciences' },
];

// Prochaines échéances : aujourd'hui, demain, puis les jours de la semaine.
function dayOptions() {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.now() + i * 86400000);
    out.push({ offset: i, label: i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : DAY_NAMES[d.getDay()], weekday: d.getDay() });
  }
  return out;
}

// 57 · Créer une mission en trois types : Maison (modèle prêt), Leçon (quiz créé par Tiloo), Sur mesure (titre libre, étapes, photo d'exemple).
export default function MissionNew() {
  const { adult, profile, refreshProfile } = useAuth();
  const { childId, bump } = useParent();
  const kids = profile?.children || [];
  const { data: catalog } = useApi<any>(adult, '/missions/templates');
  const [kind, setKind] = useState<'maison' | 'lecon' | 'custom'>('maison');
  const [to, setTo] = useState<string[]>(childId ? [childId] : kids[0] ? [kids[0]._id] : []);
  const [tpl, setTpl] = useState('chambre');
  const [title, setTitle] = useState('');
  const [steps, setSteps] = useState<string[]>([]);
  const [newStep, setNewStep] = useState('');
  const [subject, setSubject] = useState('maths');
  const [lessonTitle, setLessonTitle] = useState('');
  const [photos, setPhotos] = useState<any[]>([]);
  const [pdf, setPdf] = useState<any>(null);
  const [link, setLink] = useState('');
  const [example, setExample] = useState<any>(null);
  const [quiz, setQuiz] = useState<any[]>([]);
  const [showQuiz, setShowQuiz] = useState(false);
  const [proof, setProof] = useState('photo');
  const [day, setDay] = useState(0);
  const [hour, setHour] = useState(18);
  const [repeat, setRepeat] = useState<'none' | 'daily' | 'days'>('none');
  const [days, setDays] = useState<number[]>([]);
  const [stars, setStars] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const kid = kids.find((k: any) => k._id === to[0]);
  const days7 = useMemo(dayOptions, []);
  const template = catalog?.templates?.find((t: any) => t.key === tpl);
  const { can, limit, summary } = useAccess();
  const locked = { maison: false, lecon: !can('lessonMissions'), custom: !can('customMissions') };
  const lockedNames = [locked.lecon && 'Leçon', locked.custom && 'Sur mesure'].filter(Boolean);
  const maxActive = limit('activeMissions');
  // Missions en cours de chaque enfant choisi, face à la limite de la formule.
  const active = maxActive === null ? [] : to.flatMap((id) => {
    const n = summary?.usage?.byChild?.[id]?.activeMissions;
    return n === undefined ? [] : [{ id, name: kids.find((k: any) => k._id === id)?.firstName, n, full: n >= maxActive }];
  });
  // Compteurs à jour à l'ouverture (missions validées entre-temps).
  useEffect(() => {
    refreshProfile().catch(() => {});
  }, [refreshProfile]);
  const chooseKind = (k: 'maison' | 'lecon' | 'custom') => {
    if (k !== 'maison' && locked[k]) return premiumDialog(LOCKED_TEXT[k]);
    setKind(k);
  };

  useEffect(() => {
    if (kind === 'maison' && template) {
      setTitle(template.title);
      setSteps(template.steps || []);
      setStars(template.stars);
      setProof(template.proof || 'photo');
    }
    if (kind === 'lecon') {
      setTitle('');
      setSteps(['Lire la leçon', 'Refaire l’exercice du cahier', 'Réussir le quiz de Tiloo']);
      setProof('quiz');
      setStars(40);
    }
    if (kind === 'custom') {
      setTitle('');
      setSteps([]);
      setProof('photo');
      setStars(25);
    }
  }, [kind, tpl, template]);

  const loadQuiz = async () => {
    const r = await adult.post('/missions/quiz-preview', { subject, title: lessonTitle, child: to[0], n: 5 }).catch((e) => {
      // Leçon fermée par la formule (droits en cache périmés) : retour aux missions Maison.
      if (handlePremium(e)) setKind('maison');
      return null;
    });
    if (r) setQuiz(r.questions);
  };
  useEffect(() => {
    if (kind === 'lecon') loadQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, subject]);

  const pickPhoto = async (target: 'lesson' | 'example') => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: target === 'lesson', selectionLimit: 6 });
    if (r.canceled) return;
    const files = r.assets.map((a, i) => ({ uri: a.uri, name: `page-${i + 1}.jpg`, type: 'image/jpeg' }));
    if (target === 'lesson') setPhotos([...photos, ...files].slice(0, 6));
    else setExample(files[0]);
  };
  const pickPdf = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (!r.canceled && r.assets?.[0]) setPdf({ uri: r.assets[0].uri, name: r.assets[0].name || 'lecon.pdf', type: 'application/pdf' });
  };
  const dueAt = () => {
    const d = new Date(Date.now() + days7[day].offset * 86400000);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const meta = {
        children: to, kind, template: kind === 'maison' ? tpl : undefined, title: title.trim() || (kind === 'lecon' ? `Réviser : ${lessonTitle}` : undefined),
        steps: steps.filter(Boolean), subject: kind === 'lecon' ? subject : undefined, lesson: kind === 'lecon' ? { title: lessonTitle, link: link.trim() || undefined } : undefined,
        quiz: kind === 'lecon' && proof === 'quiz' ? quiz : undefined, proof, dueAt: dueAt(), recurrence: repeat, days: repeat === 'days' ? days : [], stars,
      };
      await adult.upload('/missions', 'example', example, { meta }, 'POST', { photos, pdf: pdf || undefined });
      bump();
      router.back();
    } catch (e: any) {
      // Limite de missions en cours ou type fermé : fenêtre « Fonction Premium ».
      if (!handlePremium(e)) setErr(e.message);
      setBusy(false);
    }
  };
  const valid = to.length && (kind === 'lecon' ? lessonTitle.trim() : title.trim()) && (repeat !== 'days' || days.length);

  return (
    <PScreen header={<PHeader title="Nouvelle mission" />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton icon="send" label="Envoyer la mission" disabled={!valid} loading={busy} onPress={send} /></View>}>
      <Segmented value={kind} onChange={chooseKind} options={[{ value: 'maison', label: 'Maison' }, { value: 'lecon', label: 'Leçon', icon: locked.lecon ? 'lock' : undefined }, { value: 'custom', label: 'Sur mesure', icon: locked.custom ? 'lock' : undefined }]} />
      {lockedNames.length ? (
        <Pressable onPress={showPlans} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <PremiumTag />
          <Text style={[pt.muted, { flex: 1 }]}>Les missions {lockedNames.join(' et ')} sont comprises dans les formules Premium.</Text>
        </Pressable>
      ) : null}
      {kids.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {kids.map((k: any) => <Chip key={k._id} label={k.firstName} dot={k.color} selected={to.includes(k._id)} onPress={() => setTo(to.includes(k._id) ? to.filter((x) => x !== k._id) : [...to, k._id])} />)}
        </View>
      ) : null}

      <View style={{ gap: 12, marginTop: 14 }}>
        {kind === 'maison' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(catalog?.templates || []).map((t: any) => (
              <Pressable key={t.key} onPress={() => setTpl(t.key)} style={{ width: '31%', minHeight: 74, borderRadius: 12, borderWidth: 1, borderColor: tpl === t.key ? C.nuit : C.ligne, backgroundColor: tpl === t.key ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6 }}>
                <Icon name={MISSION_ICON[t.key] || 'star'} size={20} color={tpl === t.key ? '#fff' : C.nuit} stroke={1.8} />
                <Text style={{ fontFamily: F.pSemi, fontSize: 12, color: tpl === t.key ? '#fff' : C.nuit, textAlign: 'center' }}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {kind === 'lecon' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {SUBJECTS.map((s) => <Chip key={s.key} label={s.label} selected={subject === s.key} onPress={() => setSubject(s.key)} />)}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: C.ligne, backgroundColor: '#fff', paddingHorizontal: 14 }}>
              <TextInput value={lessonTitle} onChangeText={setLessonTitle} onBlur={loadQuiz} placeholder="Les fractions, chapitre 4" placeholderTextColor="#9AA0B4" style={{ flex: 1, fontFamily: F.p, fontSize: 16, color: C.nuit, minHeight: 48 }} />
              {kid?.grade ? <View style={{ backgroundColor: C.brume, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontFamily: F.pBold, fontSize: 12, color: C.nuit }}>{kid.grade}</Text></View> : null}
            </View>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 44, height: 52, borderRadius: 6, backgroundColor: C.brume, borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {photos[0] ? <Image source={{ uri: photos[0].uri }} style={{ width: 44, height: 52 }} /> : <Icon name="book" size={20} color={C.muted} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={pt.semi}>La leçon à réviser</Text>
                  <Text style={pt.muted}>{[photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''} du cahier` : null, pdf ? 'PDF' : null, link ? 'lien' : null].filter(Boolean).join(' · ') || 'Photos du cahier, PDF ou lien'}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PButton small variant="secondary" icon="camera" label="Photo" onPress={() => pickPhoto('lesson')} style={{ flex: 1 }} />
                <PButton small variant="secondary" icon="file" label="PDF" onPress={pickPdf} style={{ flex: 1 }} />
              </View>
              <Field value={link} onChangeText={setLink} placeholder="Lien vers la leçon (facultatif)" autoCapitalize="none" />
            </Card>
          </>
        ) : null}

        {kind !== 'lecon' ? <Field label={kind === 'custom' ? 'La mission' : 'Titre'} value={title} onChangeText={setTitle} placeholder="Préparer ton sac de piscine" maxLength={80} /> : null}

        <Card padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, paddingBottom: 6 }}>
            <Text style={pt.semi}>{kind === 'lecon' ? `Ce que ${kid?.firstName || 'votre enfant'} doit faire` : 'Les détails'}</Text>
            {kind === 'custom' ? (
              <Pressable accessibilityLabel="Photo d’exemple" onPress={() => pickPhoto('example')} style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center' }}>
                {example ? <Image source={{ uri: example.uri }} style={{ width: 34, height: 34, borderRadius: 9 }} /> : <Icon name="camera" size={18} color={C.muted} />}
              </Pressable>
            ) : null}
          </View>
          {steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.ligne }}>
              <View style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: C.brume, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: F.pBold, fontSize: 12, color: C.nuit }}>{i + 1}</Text></View>
              <TextInput value={s} onChangeText={(t) => setSteps(steps.map((x, k) => (k === i ? t : x)))} style={{ flex: 1, fontFamily: F.p, fontSize: 15, color: C.nuit, minHeight: 36 }} />
              <Pressable accessibilityLabel="Retirer l’étape" onPress={() => setSteps(steps.filter((_, k) => k !== i))} hitSlop={8}><Icon name="x" size={16} color={C.muted} /></Pressable>
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <Icon name="plus" size={16} color={C.info} />
            <TextInput value={newStep} onChangeText={setNewStep} onSubmitEditing={() => { if (newStep.trim()) { setSteps([...steps, newStep.trim()]); setNewStep(''); } }} placeholder="Ajouter une étape" placeholderTextColor={C.info} style={{ flex: 1, fontFamily: F.pSemi, fontSize: 14, color: C.nuit, minHeight: 36 }} />
            {newStep.trim() ? <Pressable onPress={() => { setSteps([...steps, newStep.trim()]); setNewStep(''); }}><Text style={{ fontFamily: F.pSemi, color: C.info }}>OK</Text></Pressable> : null}
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={pt.semi}>{kind === 'lecon' ? 'Vérification' : 'Preuve'}</Text>
            {kind === 'lecon' && proof === 'quiz' ? <Pressable onPress={() => setShowQuiz(true)}><Text style={{ fontFamily: F.pSemi, fontSize: 14, color: C.info }}>Voir les {quiz.length} questions</Text></Pressable> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {[...(kind === 'lecon' ? [{ v: 'quiz', l: 'Quiz de Tiloo' }] : []), { v: 'photo', l: 'Photo' }, { v: 'audio', l: 'Audio' }, { v: 'video', l: 'Vidéo' }, { v: 'none', l: '« C’est fait »' }].map((o) => <Chip key={o.v} label={o.l} selected={proof === o.v} onPress={() => setProof(o.v)} />)}
          </View>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={pt.semi}>Avant</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {days7.map((d, i) => <Chip key={i} label={d.label} selected={day === i} onPress={() => setDay(i)} />)}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {HOURS.map((h) => <Chip key={h} label={`${h} h`} selected={hour === h} onPress={() => setHour(h)} />)}
          </View>
          <Text style={[pt.semi, { marginTop: 6 }]}>Répéter</Text>
          <Segmented value={repeat} onChange={setRepeat} options={[{ value: 'none', label: 'Une fois' }, { value: 'daily', label: 'Chaque jour' }, { value: 'days', label: 'Certains jours' }]} />
          {repeat === 'days' ? (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => <Chip key={d} label={DAY_NAMES[d].slice(0, 3)} selected={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} />)}
            </View>
          ) : null}
        </Card>

        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="star" size={18} color={C.citronDark} />
            <Text style={pt.semi}>Étoiles</Text>
          </View>
          <Stepper value={stars} onChange={setStars} step={5} min={5} max={200} />
        </Card>
        {maxActive !== null ? (
          <Text style={[pt.muted, active.some((a) => a.full) ? { color: C.watch } : null]}>
            {active.length === 1
              ? `Formule ${summary?.plan.name} : ${active[0].n} sur ${limitLabel(maxActive, 'mission(s)')} en cours pour ${active[0].name}${active[0].full ? ', c’est complet' : ''}.`
              : active.length > 1
                ? `Formule ${summary?.plan.name}, missions en cours : ${active.map((a) => `${a.name} ${a.n} sur ${maxActive}${a.full ? ' (complet)' : ''}`).join(', ')}.`
                : `Formule ${summary?.plan.name} : ${limitLabel(maxActive, 'mission(s)')} en cours par enfant au maximum.`}
          </Text>
        ) : null}
        <Text style={pt.muted}>Tiloo annoncera : « Nouvelle mission : {(title || (kind === 'lecon' ? `réviser ${lessonTitle}` : 'ta mission')).toLowerCase()}, avant {hour} h. {stars} étoiles à gagner ! »</Text>
        <ErrorText text={err} />
      </View>

      <Modal visible={showQuiz} animationType="slide" onRequestClose={() => setShowQuiz(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}>
          <PHeader title="Quiz de Tiloo" subtitle={lessonTitle || undefined} onBack={() => setShowQuiz(false)} right={<PButton small variant="secondary" icon="refresh" label="Autres" onPress={loadQuiz} />} />
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
            <Text style={pt.muted}>Tiloo a préparé ces questions à partir de la leçon. Retirez celles qui ne conviennent pas ou demandez-en d’autres.</Text>
            {quiz.map((q, i) => (
              <Card key={i} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Text style={[pt.semi, { flex: 1 }]}>{i + 1}. {q.q}</Text>
                  <Pressable accessibilityLabel="Retirer la question" onPress={() => setQuiz(quiz.filter((_, k) => k !== i))} hitSlop={8}><Icon name="trash" size={18} color={C.muted} /></Pressable>
                </View>
                {q.options.map((o: string, k: number) => (
                  <Pressable key={k} onPress={() => setQuiz(quiz.map((x, j) => (j === i ? { ...x, answer: k } : x)))} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name={k === q.answer ? 'check' : 'minus'} size={16} color={k === q.answer ? C.ok : C.ligne} />
                    <Text style={[pt.body, { color: k === q.answer ? C.ok : C.nuit }]}>{o}</Text>
                  </Pressable>
                ))}
              </Card>
            ))}
            <PButton label="Valider le quiz" onPress={() => setShowQuiz(false)} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </PScreen>
  );
}
