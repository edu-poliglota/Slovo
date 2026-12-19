import { buildSession, colors as c, quoteOfDay, SITE_URL, sessionCounts, streak, studyLang } from '@slovo/core';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { LanguageChip } from '@/components/LanguagePick';
import { Btn, Card, Screen } from '@/components/ui';
import { useStore } from '@/lib/app';
import { describeReminder, getReminder, type ReminderSettings } from '@/lib/reminder';

export default function Estudar() {
  const store = useStore();
  const [rem, setRem] = useState<ReminderSettings | null>(null);
  useFocusEffect(
    useCallback(() => {
      void getReminder().then(setRem);
    }, []),
  );
  const q = quoteOfDay();
  const lang = studyLang(store.language);
  const { settings, words, reviews } = store;
  const items = useMemo(
    () => buildSession(words, reviews, new Date(), { size: settings.sessionSize, maxNew: settings.maxNew, listIds: settings.listIds }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store.getVersion()],
  );
  const n = sessionCounts(items);
  const days = streak(store.studyDays);
  const mastered = useMemo(() => words.filter((w) => (reviews.get(`${w.id}:ru_pt`)?.box ?? 0) >= 5 && (reviews.get(`${w.id}:pt_ru`)?.box ?? 0) >= 5).length, [words, reviews]);

  return (
    <Screen title="Slovo" right={<LanguageChip />}>
      {/* Provérbio do dia: só há provérbios em russo. */}
      {store.language === 'ru' && (
        <Card style={st.quote}>
          <Text style={st.quoteRu}>{q.ru}</Text>
          <Text style={st.quotePt}>{q.pt}</Text>
        </Card>
      )}

      {words.length === 0 ? (
        <Card style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 40 }}>{lang.flag}</Text>
          <Text style={[st.emptyH, { textAlign: 'center', marginTop: 6 }]}>Nenhuma lista em {lang.name.toLowerCase()} ainda</Text>
          <Text style={[st.emptyP, { textAlign: 'center' }]}>
            Cole uma tabela do Google Docs ou do Word ({lang.name} | Português | Frase) ou importe pelo site.
          </Text>
          <Btn label="Colar tabela" onPress={() => router.navigate({ pathname: '/palavras', params: { colar: '1' } })} style={{ marginTop: 14, alignSelf: 'stretch' }} />
          <Btn kind="white" label="Abrir o site" onPress={() => void Linking.openURL(SITE_URL)} style={{ marginTop: 8, alignSelf: 'stretch' }} />
        </Card>
      ) : (
        <Card hero>
          <Text style={st.heroLabel}>Sessão de hoje</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={st.big}>{n.total}</Text>
            <Text style={st.bigUnit}>{n.total === 1 ? 'pergunta' : 'perguntas'}</Text>
          </View>
          {n.total > 0 ? (
            <>
              <View style={st.chips}>
                {n.erro > 0 && <Text style={[st.chip, { backgroundColor: c.coral }]}>{n.erro} {n.erro === 1 ? 'errada' : 'erradas'}</Text>}
                {n.revisao > 0 && <Text style={st.chip}>{n.revisao} revisão</Text>}
                {n.nova > 0 && <Text style={st.chip}>{n.nova} {n.nova === 1 ? 'nova' : 'novas'}</Text>}
              </View>
              <Btn kind="yellow" label="Começar" onPress={() => router.navigate('/sessao')} style={{ marginTop: 18 }} />
            </>
          ) : (
            <Text style={st.done}>Tudo revisado por hoje. Volte amanhã!</Text>
          )}
        </Card>
      )}

      <View style={{ flexDirection: 'row', gap: 14 }}>
        <Card style={[st.stat, { backgroundColor: c.yellowSoft, borderColor: c.yellowLine }]}>
          <Text style={st.statN}>{days}</Text>
          <Text style={st.statL}>{days === 1 ? 'dia seguido' : 'dias seguidos'}</Text>
        </Card>
        <Card style={[st.stat, { backgroundColor: c.greenSoft, borderColor: c.greenLine }]}>
          <Text style={st.statN}>{mastered}</Text>
          <Text style={st.statL}>{mastered === 1 ? 'palavra dominada' : 'palavras dominadas'}</Text>
        </Card>
      </View>

      {rem && (
        <Text style={st.rem} onPress={() => router.navigate('/ajustes')}>
          {rem.mode === 'off' ? 'Lembrete desligado · Ativar' : `Lembrete: ${describeReminder(rem)}`}
        </Text>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  quote: { backgroundColor: c.pri, borderColor: c.pri },
  quoteRu: { color: '#fff', fontSize: 18, fontWeight: '800' },
  quotePt: { color: '#fff', fontSize: 15, marginTop: 4, opacity: 0.92 },
  heroLabel: { color: 'rgba(255,255,255,.9)', fontSize: 16, fontWeight: '600' },
  big: { color: '#fff', fontSize: 68, fontWeight: '900', letterSpacing: -2 },
  bigUnit: { color: '#fff', fontSize: 21, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 2 },
  chip: { color: '#fff', backgroundColor: 'rgba(255,255,255,.2)', fontWeight: '700', fontSize: 15, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 9, overflow: 'hidden' },
  done: { color: '#fff', fontSize: 17, fontWeight: '600', marginTop: 6 },
  stat: { flex: 1, padding: 16 },
  statN: { fontSize: 32, fontWeight: '900', color: c.ink },
  statL: { fontSize: 15, fontWeight: '600', color: c.mute },
  rem: { textAlign: 'center', color: c.mute, fontSize: 15, paddingVertical: 6 },
  emptyH: { fontSize: 20, fontWeight: '800', color: c.ink },
  emptyP: { fontSize: 16, color: c.mute, marginTop: 6, lineHeight: 23 },
});
