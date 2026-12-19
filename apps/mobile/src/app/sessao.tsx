import {
  buildOptions, buildSession, clozeFor, colors as c, levelOf, promptText, reviewKey, studyLang, wordState, type SessionItem,
} from '@slovo/core';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Icon, ICONS, PhraseCard, VideoCard } from '@/components/ui';
import { store } from '@/lib/store';
import { reschedule } from '@/lib/reminder';
import { speak, stopSpeaking } from '@/lib/speech';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
type Item = SessionItem & { retry?: boolean };

export default function Sessao() {
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<Item[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [finished, setFinished] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // Nova sessão sempre que a tela abre.
  useFocusEffect(
    useCallback(() => {
      const s = store.settings;
      setQueue(buildSession(store.words, store.reviews, new Date(), { size: s.sessionSize, maxNew: s.maxNew, listIds: s.listIds }));
      setI(0);
      setPicked(null);
      setScore({ right: 0, total: 0 });
      setFinished(false);
      return () => stopSpeaking();
    }, []),
  );

  const item = queue[i];
  const lang = item ? store.languageOf(item.word) : 'ru';
  // Palavra firme (caixa 4 a 6): às vezes vira "complete a frase do vídeo".
  const cloze = useMemo(
    () => (item ? clozeFor(item.word, store.reviews.get(reviewKey(item.word.id, item.dir)), store.words, !!item.retry) : null),
    [item],
  );
  const opts = useMemo(() => (item ? (cloze ?? buildOptions(item.word, item.dir, store.words)) : null), [item, cloze]);

  // Russo → português: lê a palavra ao aparecer (na lacuna não, para não entregar a resposta).
  useEffect(() => {
    if (item && !cloze && item.dir === 'ru_pt' && store.settings.autoSpeak) void speak(item.word.term, lang);
  }, [item, cloze, lang]);

  if (!item && !finished && queue.length === 0) {
    return (
      <View style={[st.root, st.center, { paddingTop: insets.top }]}>
        <Text style={st.endH}>Nada para revisar agora</Text>
        <Btn label="Voltar" onPress={() => router.navigate('/')} style={{ marginTop: 20, alignSelf: 'stretch' }} />
      </View>
    );
  }

  if (finished || !item || !opts) {
    const pct = score.total ? Math.round((score.right / score.total) * 100) : 0;
    const suggest = videoToWatch(queue);
    return (
      <View style={[st.root, st.center, { paddingTop: insets.top, paddingHorizontal: 24 }]}>
        <View style={st.endCard}>
          <Text style={st.endLabel}>SESSÃO CONCLUÍDA</Text>
          <Text style={st.endBig}>{score.right}/{score.total}</Text>
          <Text style={st.endP}>{pct >= 80 ? 'Ótimo! Отли́чно!' : pct >= 50 ? 'Bom trabalho. As erradas voltam amanhã.' : 'Continue: as erradas voltam amanhã para você fixar.'}</Text>
        </View>
        {suggest && (
          <View style={{ alignSelf: 'stretch', marginTop: 16 }}>
            <VideoCard big video={suggest} text="Você já sabe as palavras de nível 1. Boa hora para assistir." />
          </View>
        )}
        <Btn kind="yellow" label="Voltar ao início" onPress={() => router.navigate('/')} style={{ marginTop: 22, alignSelf: 'stretch' }} />
      </View>
    );
  }

  const answered = picked !== null;
  const correct = answered && picked === opts.correct;
  const w = item.word;
  const notes = [w.term_notes, w.translation_notes].filter(Boolean);
  const list = store.listOf(w);

  function choose(k: number) {
    if (answered || !item || !opts) return;
    setPicked(k);
    const ok = k === opts.correct;
    store.answer(item.word, item.dir, ok, !!item.retry);
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
    // Errou: a mesma pergunta volta 3 perguntas depois.
    if (!ok) {
      setQueue((q) => {
        const nq = q.slice();
        nq.splice(Math.min(i + 4, nq.length), 0, { ...item, retry: true });
        return nq;
      });
    }
    // Lacuna: lê a frase inteira. Português → russo: lê a resposta certa em russo.
    if (cloze) void speak(item.word.phrase, lang);
    else if (item.dir === 'pt_ru') void speak(item.word.term, lang);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
  }

  function next() {
    if (i + 1 >= queue.length) {
      setFinished(true);
      void store.syncNow();
      void reschedule();
      return;
    }
    setI(i + 1);
    setPicked(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  const isRu = item.dir === 'ru_pt';
  const progress = (i + (answered ? 1 : 0)) / queue.length;

  return (
    <View style={[st.root, { paddingTop: insets.top + 8 }]}>
      <View style={st.top}>
        <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" accessibilityLabel="Sair da sessão" hitSlop={12}>
          <Icon d={ICONS.close} color={c.mute} size={26} />
        </Pressable>
        <View style={st.bar}>
          <View style={[st.barFill, { width: `${Math.max(4, progress * 100)}%` }]} />
        </View>
        <Text style={st.count}>{i + 1}/{queue.length}</Text>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={{ padding: 18, paddingBottom: 12, gap: 10 }}>
        {cloze ? (
          <View style={st.hero}>
            <Text style={st.heroLabel}>COMPLETE A FRASE DO VÍDEO</Text>
            <Text style={st.cloze}>
              {cloze.before}
              {answered ? <Text style={st.clozeFill}>{cloze.answer}</Text> : <Text style={st.clozeGap}>{'\u2007'.repeat(8)}</Text>}
              {cloze.after}
            </Text>
            <View style={st.hintChip}><Text style={st.hintChipT}>{w.translation}</Text></View>
          </View>
        ) : (
        <View style={st.hero}>
          <Text style={st.heroLabel}>{isRu ? (list?.name ?? `${studyLang(lang).name} → Português`).toUpperCase() : `PORTUGUÊS → ${studyLang(lang).name.toUpperCase()}`}</Text>
          <Text style={[st.word, !isRu && { fontSize: 40 }]} adjustsFontSizeToFit numberOfLines={2}>{promptText(w, item.dir)}</Text>
          {isRu ? (
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
              <Pressable onPress={() => void speak(w.term, lang)} style={st.audio} accessibilityRole="button" accessibilityLabel="Ouvir">
                <Icon d={ICONS.speaker} color="#fff" />
                <Text style={st.audioT}>Ouvir</Text>
              </Pressable>
              <Pressable onPress={() => void speak(w.term, lang, true)} style={st.audio} accessibilityRole="button" accessibilityLabel="Ouvir devagar">
                <Text style={st.audioT}>Devagar</Text>
              </Pressable>
            </View>
          ) : (
            !answered && list && <Text style={st.heroSub}>{list.name}</Text>
          )}
        </View>
        )}

        {opts.options.map((o, k) => {
          const isRight = answered && k === opts.correct;
          const isWrong = answered && k === picked && !correct;
          return (
            <Pressable
              key={o + k}
              onPress={() => choose(k)}
              disabled={answered}
              accessibilityRole="button"
              accessibilityLabel={`${LETTERS[k]}: ${o}`}
              style={({ pressed }) => [st.alt, isRight && st.altOk, isWrong && st.altErr, pressed && !answered && { opacity: 0.8 }]}>
              <View style={[st.badge, isRight && { backgroundColor: c.ok }, isWrong && { backgroundColor: c.bad }]}>
                <Text style={st.badgeT}>{LETTERS[k]}</Text>
              </View>
              <Text style={[st.altT, isRight && { color: c.okText }, isWrong && { color: c.badText }]}>{o}</Text>
              {isRight && !isRu && !cloze && (
                <Pressable onPress={() => void speak(w.term, lang)} hitSlop={10} accessibilityLabel="Ouvir">
                  <Icon d={ICONS.speaker} color={c.ok} />
                </Pressable>
              )}
            </Pressable>
          );
        })}

        {answered && !cloze && <PhraseCard term={w.term} phrase={w.phrase} notes={notes} lang={lang} videoId={store.videoOf(list)?.id} />}
        {answered && cloze && (
          <View style={st.wordCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={st.wordCardLabel}>A PALAVRA</Text>
              <Pressable onPress={() => void speak(w.term, lang)} accessibilityRole="button" accessibilityLabel="Ouvir a palavra" hitSlop={10}>
                <Icon d={ICONS.speaker} color={c.pri} />
              </Pressable>
            </View>
            <Text style={st.wordCardTerm}>
              {w.term}
              <Text style={st.wordCardTr}>{'  ·  '}{w.translation}</Text>
            </Text>
            {notes.map((x) => <Text key={x} style={st.wordCardNote}>{x}</Text>)}
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14, gap: 8 }}>
        {answered ? (
          <>
            {!correct && <Text style={st.again}>Volta para revisão daqui a pouco</Text>}
            {correct && cloze && <Text style={st.good}>Isso! Ouça a frase inteira</Text>}
            <Btn label={i + 1 >= queue.length ? 'Concluir' : 'Próxima'} onPress={next} />
          </>
        ) : (
          <>
            <Text style={st.hint}>{cloze ? 'Escolha a forma que cabe na frase' : isRu ? 'Escolha a tradução' : `Escolha a palavra em ${studyLang(lang).name.toLowerCase()}`}</Text>
            <Btn kind="off" label="Próxima" onPress={() => undefined} disabled />
          </>
        )}
      </View>
    </View>
  );
}

/**
 * Vídeo para sugerir no fim da sessão: de uma lista estudada agora, quando 80% das
 * palavras de nível 1 dela já estão dominadas.
 */
function videoToWatch(items: Item[]) {
  for (const listId of new Set(items.map((x) => x.word.list_id))) {
    const list = store.lists.find((l) => l.id === listId);
    const video = store.videoOf(list);
    if (!video) continue;
    const basic = store.words.filter((w) => w.list_id === listId && levelOf(w.term_notes) === 1);
    const known = basic.filter((w) => wordState(w, store.reviews) === 'dominada').length;
    if (basic.length && known / basic.length >= 0.8) return video;
  }
  return null;
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20 },
  bar: { flex: 1, height: 9, borderRadius: 9, backgroundColor: '#D5DCF7', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 9, backgroundColor: c.pri },
  count: { fontWeight: '800', fontSize: 16, color: c.ink },
  hero: { backgroundColor: c.pri, borderRadius: 22, padding: 18, alignItems: 'center', gap: 6, marginBottom: 4, elevation: 6, shadowColor: c.pri, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  heroLabel: { color: c.yellow, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textAlign: 'center' },
  heroSub: { color: 'rgba(255,255,255,.85)', fontSize: 15 },
  word: { color: '#fff', fontSize: 46, fontWeight: '900', textAlign: 'center', letterSpacing: -1 },
  audio: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: 'rgba(255,255,255,.2)', paddingHorizontal: 16, minHeight: 44, borderRadius: 12 },
  audioT: { color: '#fff', fontWeight: '800', fontSize: 16 },
  alt: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.card, borderWidth: 2, borderColor: c.line, borderRadius: 16, minHeight: 56, paddingHorizontal: 14, paddingVertical: 8 },
  altOk: { backgroundColor: c.okSoft, borderColor: c.ok },
  altErr: { backgroundColor: c.badSoft, borderColor: c.bad },
  badge: { width: 32, height: 32, borderRadius: 9, backgroundColor: c.pri, alignItems: 'center', justifyContent: 'center' },
  badgeT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  altT: { flex: 1, fontSize: 20, fontWeight: '600', color: c.ink },
  cloze: { color: '#fff', fontSize: 27, fontWeight: '700', textAlign: 'center', lineHeight: 38, marginVertical: 6 },
  clozeGap: { textDecorationLine: 'underline', textDecorationColor: c.yellow, color: c.yellow },
  clozeFill: { color: c.yellow, fontWeight: '800', textDecorationLine: 'underline' },
  hintChip: { backgroundColor: 'rgba(255,255,255,.2)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6 },
  hintChipT: { color: '#fff', fontWeight: '700', fontSize: 15 },
  wordCard: { backgroundColor: c.soft, borderWidth: 2, borderColor: c.pri, borderRadius: 18, padding: 14 },
  wordCardLabel: { color: c.pri, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  wordCardTerm: { fontSize: 23, fontWeight: '800', color: c.ink, marginTop: 4 },
  wordCardTr: { fontSize: 16, fontWeight: '500', color: c.mute },
  wordCardNote: { fontSize: 14, color: c.mute, marginTop: 4, lineHeight: 19 },
  good: { textAlign: 'center', color: c.ok, fontWeight: '800', fontSize: 15 },
  again: { textAlign: 'center', color: c.bad, fontWeight: '700', fontSize: 15 },
  hint: { textAlign: 'center', color: c.mute, fontSize: 15 },
  endCard: { backgroundColor: c.pri, borderRadius: 24, padding: 28, alignItems: 'center', alignSelf: 'stretch' },
  endLabel: { color: c.yellow, fontWeight: '800', letterSpacing: 0.8 },
  endBig: { color: '#fff', fontSize: 64, fontWeight: '900', marginTop: 6 },
  endP: { color: '#fff', fontSize: 17, textAlign: 'center', marginTop: 6, lineHeight: 24 },
  endH: { fontSize: 22, fontWeight: '800', color: c.ink },
});
