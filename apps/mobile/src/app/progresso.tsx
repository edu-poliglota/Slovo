import { colors as c, studyLang, dayKey, progressStats, repeatedErrors, reviewKey, streak, toSeparate, wordState } from '@slovo/core';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Btn, Card, Icon, ICONS, Phrase, Screen } from '@/components/ui';
import { useStore } from '@/lib/app';

export default function Progresso() {
  const store = useStore();
  const v = store.getVersion();
  const { words, reviews, lists } = store;
  const stats = useMemo(() => progressStats(words, reviews), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const errors = useMemo(() => repeatedErrors(words, reviews), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const week = useMemo(() => {
    // Acertos e erros dos últimos 7 dias (pela última resposta de cada carta).
    const since = Date.now() - 7 * 86400000;
    let right = 0;
    let wrong = 0;
    for (const r of reviews.values()) {
      if (!r.last_answer_at || Date.parse(r.last_answer_at) < since) continue;
      if (r.last_wrong_at === r.last_answer_at) wrong++;
      else right++;
    }
    return { right, wrong };
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  // Conheço / não conheço: palavras novas por lista e o que já foi separado neste celular.
  const sep = useMemo(() => {
    const left = toSeparate(words, reviews);
    const marks = store.marks;
    const alive = new Set(words.map((w) => w.id));
    let k = 0;
    let n = 0;
    for (const [id, m] of Object.entries(marks)) if (alive.has(id)) m === 'k' ? k++ : n++;
    const rows = lists
      .map((l) => {
        const ids = words.filter((w) => w.list_id === l.id).map((w) => w.id);
        const lk = ids.filter((id) => marks[id] === 'k').length;
        const ln = ids.filter((id) => marks[id] === 'n').length;
        return { list: l, left: left.filter((w) => w.list_id === l.id).length, k: lk, n: ln };
      })
      .filter((x) => x.left > 0 || x.k + x.n > 0);
    return { k, n, rows };
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = streak(store.studyDays);
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { d, on: store.studyDays.includes(dayKey(d)) };
  });

  function share() {
    const lines = [
      `Slovo: meu progresso em ${studyLang(store.language).name.toLowerCase()}`,
      `Palavras: ${stats.total} (${stats.dominada} dominadas, ${stats.aprendendo} aprendendo, ${stats.nova} novas)`,
      `Dias seguidos: ${days}`,
      `Últimos 7 dias: ${week.right} ${week.right === 1 ? 'acerto' : 'acertos'} e ${week.wrong} ${week.wrong === 1 ? 'erro' : 'erros'}`,
    ];
    if (errors.length) {
      lines.push('', 'Erros que se repetem:');
      for (const e of errors.slice(0, 10)) lines.push(`• ${e.word.term} = ${e.word.translation} (${e.wrong} erros)`);
    }
    void Share.share({ message: lines.join('\n') });
  }

  return (
    <Screen title="Progresso">
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={[st.big, { backgroundColor: c.greenSoft, borderColor: c.greenLine }]}>
          <Text style={st.bigN}>{stats.dominada}</Text>
          <Text style={st.bigL}>Dominadas</Text>
        </Card>
        <Card hero style={st.big}>
          <Text style={[st.bigN, { color: '#fff' }]}>{stats.aprendendo}</Text>
          <Text style={[st.bigL, { color: '#fff' }]}>Aprendendo</Text>
        </Card>
        <Card style={[st.big, { backgroundColor: c.yellowSoft, borderColor: c.yellowLine }]}>
          <Text style={st.bigN}>{stats.nova}</Text>
          <Text style={st.bigL}>Novas</Text>
        </Card>
      </View>

      <Card>
        <Text style={st.h2}>Conheço / não conheço</Text>
        {sep.rows.some((x) => x.left) && (
          <Text style={[st.p, { marginTop: 4 }]}>Separe as palavras novas antes de estudar. As que você conhece adiantam a memorização.</Text>
        )}
        {sep.k + sep.n > 0 && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Text style={[st.pill, { backgroundColor: c.okSoft, color: c.okText }]}>✓ Conheço {sep.k}</Text>
            <Text style={[st.pill, { backgroundColor: c.badSoft, color: c.badText }]}>✗ Não conheço {sep.n}</Text>
          </View>
        )}
        {!sep.rows.some((x) => x.left) && (
          <Text style={[st.p, { marginTop: 10 }]}>Nenhuma palavra nova para separar. Importe uma lista nova pelo site ou pelo YouTube.</Text>
        )}
        <View style={{ gap: 12, marginTop: 14 }}>
          {sep.rows.map((x) => (
            <View key={x.list.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: c.ink }}>{x.list.name}</Text>
                {x.left > 0 ? (
                  <Text style={{ fontSize: 13, color: c.mute }}>{x.left} para separar</Text>
                ) : (
                  <Text style={{ fontSize: 13, color: c.ok, fontWeight: '600' }}>✓ Separada: {x.k} conheço · {x.n} não</Text>
                )}
              </View>
              {x.left > 0 && (
                <Pressable
                  onPress={() => router.navigate({ pathname: '/separar', params: { lista: x.list.id } })}
                  style={({ pressed }) => [st.sepBtn, pressed && { opacity: 0.8 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Separar ${x.list.name}`}>
                  <Text style={st.sepBtnT}>Separar</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={st.h2}>Últimos 7 dias</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
          {last7.map(({ d, on }) => (
            <View key={d.toISOString()} style={{ alignItems: 'center', gap: 4 }}>
              <View style={[st.day, on && { backgroundColor: c.pri, borderColor: c.pri }]}>
                {on && <Icon d={ICONS.check} color="#fff" size={16} width={3} />}
              </View>
              <Text style={st.dayL}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][d.getDay()]}</Text>
            </View>
          ))}
        </View>
        <Text style={[st.p, { marginTop: 12 }]}>
          {week.right} {week.right === 1 ? 'acerto' : 'acertos'} e {week.wrong} {week.wrong === 1 ? 'erro' : 'erros'} · {days} {days === 1 ? 'dia seguido' : 'dias seguidos'}
        </Text>
      </Card>

      <Card>
        <Text style={st.h2}>Erros que se repetem</Text>
        {errors.length === 0 ? (
          <Text style={[st.p, { marginTop: 6 }]}>Nenhuma palavra errada 3 vezes ou mais. Muito bem!</Text>
        ) : (
          errors.slice(0, 15).map((e) => (
            <View key={e.word.id} style={st.err}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[st.term, { flex: 1 }]}>{e.word.term} <Text style={st.tr}>{e.word.translation}</Text></Text>
                <Text style={st.errN}>{e.wrong}×</Text>
              </View>
              {!!e.word.phrase && <Phrase term={e.word.term} phrase={e.word.phrase} style={{ fontSize: 15, color: c.ink }} />}
            </View>
          ))
        )}
      </Card>

      {lists.length > 0 && (
        <Card style={{ gap: 12 }}>
          <Text style={st.h2}>Por lista</Text>
          {lists.map((l) => {
            const ws = words.filter((w) => w.list_id === l.id);
            const dom = ws.filter((w) => wordState(w, reviews) === 'dominada').length;
            const seen = ws.filter((w) => reviews.has(reviewKey(w.id, 'ru_pt'))).length;
            const pct = ws.length ? dom / ws.length : 0;
            return (
              <View key={l.id} style={{ gap: 5 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: c.ink, flex: 1 }}>{l.name}</Text>
                  <Text style={st.p}>{dom}/{ws.length}</Text>
                </View>
                <View style={st.track}>
                  <View style={[st.fill, { width: `${Math.max(seen ? 3 : 0, pct * 100)}%` }]} />
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <Btn kind="white" label="Enviar resumo (WhatsApp, e-mail…)" onPress={share} icon={<Icon d={ICONS.share} color={c.pri} />} />
    </Screen>
  );
}

const st = StyleSheet.create({
  big: { flex: 1, padding: 12, alignItems: 'center' },
  bigN: { fontSize: 34, fontWeight: '900', color: c.ink },
  bigL: { fontSize: 13, fontWeight: '700', color: c.mute },
  h2: { fontSize: 19, fontWeight: '800', color: c.ink },
  p: { fontSize: 15, color: c.mute },
  day: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  dayL: { fontSize: 12, color: c.mute, fontWeight: '700' },
  err: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF0F8', gap: 3 },
  term: { fontSize: 18, fontWeight: '800', color: c.ink },
  tr: { fontSize: 15, fontWeight: '500', color: c.mute },
  errN: { fontSize: 15, fontWeight: '800', color: c.bad, backgroundColor: c.badSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  pill: { fontSize: 13, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, overflow: 'hidden' },
  sepBtn: { backgroundColor: c.pri, borderRadius: 12, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center' },
  sepBtnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  track: { height: 10, borderRadius: 6, backgroundColor: c.soft, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: c.ok, borderRadius: 6 },
});
