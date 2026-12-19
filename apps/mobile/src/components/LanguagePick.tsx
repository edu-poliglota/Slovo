import { colors as c, STUDY_LANGS, studyLang } from '@slovo/core';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useStore } from '@/lib/app';
import { Btn, Credit } from './ui';

/** Uma linha por língua: bandeira, nome, quantas listas já existem e o botão de rádio. */
export function LanguageOptions({ value, onChange, compact }: { value: string | null; onChange(code: string): void; compact?: boolean }) {
  const store = useStore();
  return (
    <View style={{ gap: compact ? 10 : 12 }}>
      {STUDY_LANGS.map((l) => {
        const on = value === l.code;
        const n = store.allLists.filter((x) => (x.language || 'ru') === l.code).length;
        return (
          <Pressable
            key={l.code}
            onPress={() => onChange(l.code)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={l.name}
            style={({ pressed }) => [st.opt, compact && { paddingVertical: 12 }, on && st.optOn, pressed && { opacity: 0.85 }]}>
            <View style={[st.flag, compact && { width: 44, height: 44 }]}>
              <Text style={{ fontSize: compact ? 26 : 30 }}>{l.flag}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[st.name, compact && { fontSize: 18 }]}>{l.name}</Text>
              <Text style={st.sub}>
                {l.native} · {n === 0 ? 'nenhuma lista ainda' : n === 1 ? '1 lista' : `${n} listas`}
              </Text>
            </View>
            <View style={[st.radio, on && st.radioOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Primeira tela depois do login (ou de "Continuar sem conta"): escolher a língua de estudo. */
export function LanguagePick() {
  const store = useStore();
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const [pick, setPick] = useState<string | null>(null);
  const first = user?.name?.split(' ')[0];
  return (
    <View style={[st.root, { paddingTop: insets.top + 30, paddingBottom: insets.bottom + 14 }]}>
      <View style={{ flex: 1, paddingHorizontal: 24 }}>
        {first && <Text style={st.hi}>OLÁ, {first.toUpperCase()}</Text>}
        <Text style={st.h1} accessibilityRole="header">Qual língua você vai estudar?</Text>
        <Text style={st.p}>Você vê só as listas dessa língua. Dá para trocar depois.</Text>
        <LanguageOptions value={pick} onChange={setPick} />
      </View>
      <View style={{ paddingHorizontal: 24, gap: 10 }}>
        <Btn label="Continuar" kind={pick ? 'pri' : 'off'} disabled={!pick} onPress={() => pick && store.setSettings({ language: pick })} />
        <Credit />
      </View>
    </View>
  );
}

/** Botão "🇷🇺 Russo ▾" no topo da tela Estudar: abre a lista para trocar de língua. */
export function LanguageChip() {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const l = studyLang(store.language);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={({ pressed }) => [st.chip, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`Língua: ${l.name}. Trocar`}>
        <Text style={st.chipT}>{l.flag} {l.name} ▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={st.dim} onPress={() => setOpen(false)} accessibilityLabel="Fechar">
          <Pressable style={[st.sheet, { paddingBottom: insets.bottom + 24 }]} onPress={() => undefined}>
            <Text style={st.sheetH}>Trocar língua</Text>
            <LanguageOptions compact value={store.language} onChange={(code) => (store.setSettings({ language: code }), setOpen(false))} />
            <Text style={st.sheetNote}>O progresso de cada língua fica guardado.</Text>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const st = StyleSheet.create({
  chip: { backgroundColor: c.card, borderWidth: 2, borderColor: c.line, borderRadius: 12, paddingHorizontal: 12, minHeight: 40, justifyContent: 'center' },
  chipT: { fontWeight: '700', fontSize: 15, color: c.ink },
  dim: { flex: 1, backgroundColor: 'rgba(20,24,43,.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingTop: 22, gap: 12 },
  sheetH: { fontSize: 20, fontWeight: '800', color: c.ink },
  sheetNote: { fontSize: 13, color: c.mute, textAlign: 'center' },
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, backgroundColor: c.bg },
  hi: { fontSize: 14, fontWeight: '700', color: c.pri, letterSpacing: 0.5 },
  h1: { fontSize: 32, fontWeight: '800', color: c.ink, lineHeight: 38, marginTop: 8 },
  p: { fontSize: 15, color: c.mute, lineHeight: 22, marginTop: 8, marginBottom: 22 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.card, borderWidth: 2, borderColor: c.line, borderRadius: 20, padding: 16, paddingHorizontal: 18 },
  optOn: { borderColor: c.pri, backgroundColor: c.soft },
  flag: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#F5F6FA', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 20, fontWeight: '800', color: c.ink },
  sub: { fontSize: 14, color: c.mute, marginTop: 2 },
  radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 2.5, borderColor: c.line },
  radioOn: { borderWidth: 8, borderColor: c.pri },
});
