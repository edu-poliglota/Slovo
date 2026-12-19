// Separar "conheço / não conheço": uma palavra nova por vez, antes de estudar.
// Só decide onde a palavra começa; o estudo continua com as 5 alternativas.
import { colors as c, toSeparate, type Word } from '@slovo/core';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Icon, ICONS } from '@/components/ui';
import { store } from '@/lib/store';
import { speak, stopSpeaking } from '@/lib/speech';

type Mark = { word: Word; known: boolean };

export default function Separar() {
  const insets = useSafeAreaInsets();
  const { lista } = useLocalSearchParams<{ lista?: string }>();
  const [words, setWords] = useState<Word[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [showTr, setShowTr] = useState(false);
  const [done, setDone] = useState<{ k: number; n: number } | null>(null);
  const saved = useRef(false);
  const marksRef = useRef<Mark[]>([]);
  marksRef.current = marks;

  // Nova rodada sempre que a tela abre.
  useFocusEffect(
    useCallback(() => {
      setWords(toSeparate(store.words, store.reviews).filter((w) => w.list_id === lista));
      setMarks([]);
      setShowTr(false);
      setDone(null);
      saved.current = false;
      return () => {
        stopSpeaking();
        save();
      };
    }, [lista]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Grava o que já foi separado (uma vez só). */
  function save() {
    if (saved.current) return;
    saved.current = true;
    store.separate(marksRef.current);
  }

  const list = store.lists.find((l) => l.id === lista);
  const word = words[marks.length];
  const lang = list?.language ?? 'ru';

  useEffect(() => {
    if (word && store.settings.autoSpeak) void speak(word.term, lang);
    setShowTr(false);
  }, [word, lang]);

  function leave() {
    if (!marks.length || done) {
      save();
      router.navigate('/progresso');
      return;
    }
    const rest = words.length - marks.length;
    Alert.alert('Parar de separar?', `As ${marks.length} palavras que você já separou ficam salvas. As outras ${rest} continuam para separar.`, [
      { text: 'Continuar', style: 'cancel' },
      { text: 'Parar', onPress: () => { save(); router.navigate('/progresso'); } },
    ]);
  }

  // Botão "voltar" do Android pergunta antes de sair.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        leave();
        return true;
      });
      return () => sub.remove();
    }, [marks, done, words]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  function mark(known: boolean) {
    if (!word) return;
    const next = [...marks, { word, known }];
    setMarks(next);
    if (next.length >= words.length) {
      marksRef.current = next;
      save();
      setDone({ k: next.filter((m) => m.known).length, n: next.filter((m) => !m.known).length });
    }
  }

  if (done) {
    return (
      <View style={[st.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 14 }]}>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 16 }}>
          <Text style={{ textAlign: 'center', fontSize: 54 }}>🗂️</Text>
          <Text style={st.endH}>Palavras separadas</Text>
          {list && <Text style={st.endSub}>{list.name}</Text>}
          <View style={[st.box, { backgroundColor: c.greenSoft, borderColor: c.greenLine }]}>
            <Text style={[st.boxN, { color: c.okText }]}>{done.k} conheço</Text>
            <Text style={[st.boxP, { color: c.okText }]}>Voltam em 7 dias, só para confirmar. Errou? Volta para o estudo.</Text>
          </View>
          <View style={[st.box, { backgroundColor: c.yellowSoft, borderColor: c.yellowLine }]}>
            <Text style={[st.boxN, { color: '#8A6A00' }]}>{done.n} não conheço</Text>
            <Text style={[st.boxP, { color: '#8A6A00' }]}>Entram no estudo a partir de hoje.</Text>
          </View>
        </View>
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          <Btn label="Estudar agora" onPress={() => router.navigate('/sessao')} />
          <Btn kind="white" label="Voltar ao progresso" onPress={() => router.navigate('/progresso')} />
        </View>
      </View>
    );
  }

  if (!word) {
    return (
      <View style={[st.root, { paddingTop: insets.top + 8, justifyContent: 'center', padding: 24 }]}>
        <Text style={st.endH}>Nada para separar nesta lista</Text>
        <Btn label="Voltar ao progresso" onPress={() => router.navigate('/progresso')} style={{ marginTop: 20 }} />
      </View>
    );
  }

  const k = marks.filter((m) => m.known).length;
  const n = marks.length - k;
  const progress = marks.length / words.length;

  return (
    <View style={[st.root, { paddingTop: insets.top + 8 }]}>
      <View style={st.top}>
        <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Parar de separar" hitSlop={12}>
          <Icon d={ICONS.close} color={c.mute} size={26} />
        </Pressable>
        <View style={st.bar}>
          <View style={[st.barFill, { width: `${Math.max(2, progress * 100)}%` }]} />
        </View>
        <Text style={st.count}>{marks.length + 1}/{words.length}</Text>
      </View>
      {list && <Text style={st.listName}>{list.name}</Text>}

      <View style={{ paddingHorizontal: 18, paddingTop: 10 }}>
        <View style={st.hero}>
          <Text style={st.heroLabel}>VOCÊ CONHECE ESTA PALAVRA?</Text>
          <Text style={st.word} adjustsFontSizeToFit numberOfLines={2}>{word.term}</Text>
          {showTr && <Text style={st.tr}>{word.translation}</Text>}
          <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', marginTop: 4 }}>
            <Pressable onPress={() => void speak(word.term, lang)} style={st.audio} accessibilityRole="button" accessibilityLabel="Ouvir">
              <Icon d={ICONS.speaker} color="#fff" />
              <Text style={st.audioT}>Ouvir</Text>
            </Pressable>
            {!showTr && (
              <Pressable onPress={() => setShowTr(true)} style={st.audio} accessibilityRole="button">
                <Text style={st.audioT}>Ver tradução</Text>
              </Pressable>
            )}
          </View>
        </View>
        <Text style={st.hint}>Responda de cabeça. A tradução é só para conferir.</Text>
      </View>

      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22 }}>
          <Text style={[st.tally, { color: c.ok }]}>✓ Conheço {k}</Text>
          <Text style={[st.tally, { color: c.bad }]}>✗ Não conheço {n}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable onPress={() => mark(false)} style={({ pressed }) => [st.big, st.no, pressed && { opacity: 0.8 }]} accessibilityRole="button">
            <Text style={[st.bigT, { color: c.badText }]}>Não conheço</Text>
            <Text style={[st.bigS, { color: c.badText }]}>vai para o estudo</Text>
          </Pressable>
          <Pressable onPress={() => mark(true)} style={({ pressed }) => [st.big, st.yes, pressed && { opacity: 0.8 }]} accessibilityRole="button">
            <Text style={[st.bigT, { color: c.okText }]}>Conheço</Text>
            <Text style={[st.bigS, { color: c.okText }]}>confere em 7 dias</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => setMarks(marks.slice(0, -1))} disabled={!marks.length} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text style={[st.undo, !marks.length && { color: '#B5BAD0' }]}>↶ Desfazer última</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20 },
  bar: { flex: 1, height: 9, borderRadius: 9, backgroundColor: '#D5DCF7', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 9, backgroundColor: c.pri },
  count: { fontWeight: '800', fontSize: 16, color: c.ink },
  listName: { paddingHorizontal: 22, paddingTop: 10, fontSize: 13, fontWeight: '600', color: c.mute },
  hero: { backgroundColor: c.pri, borderRadius: 22, padding: 22, alignItems: 'center', gap: 8, elevation: 6, shadowColor: c.pri, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  heroLabel: { color: c.yellow, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textAlign: 'center' },
  word: { color: '#fff', fontSize: 44, fontWeight: '900', textAlign: 'center', letterSpacing: -1 },
  tr: { color: c.yellow, fontSize: 22, fontWeight: '600', textAlign: 'center' },
  audio: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: 'rgba(255,255,255,.2)', paddingHorizontal: 16, minHeight: 44, borderRadius: 12 },
  audioT: { color: '#fff', fontWeight: '800', fontSize: 16 },
  hint: { textAlign: 'center', color: c.mute, fontSize: 14, marginTop: 14, lineHeight: 20 },
  tally: { fontWeight: '700', fontSize: 14 },
  big: { flex: 1, minHeight: 74, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  no: { backgroundColor: c.badSoft, borderColor: c.bad },
  yes: { backgroundColor: c.okSoft, borderColor: c.ok },
  bigT: { fontWeight: '800', fontSize: 19 },
  bigS: { fontWeight: '600', fontSize: 12 },
  undo: { color: c.pri, fontWeight: '700', fontSize: 15 },
  endH: { fontSize: 28, fontWeight: '800', color: c.ink, textAlign: 'center' },
  endSub: { fontSize: 15, color: c.mute, textAlign: 'center', marginTop: -8 },
  box: { borderWidth: 2, borderRadius: 20, padding: 16 },
  boxN: { fontSize: 26, fontWeight: '800' },
  boxP: { fontSize: 14, marginTop: 2, lineHeight: 19 },
});
