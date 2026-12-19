import { colors as c, studyLang, decodePhrase, levelOf, notesWithoutLevel, parseText, plainKey, reviewKey, SITE_URL, wordState, type ParsedTable, type Word } from '@slovo/core';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, Icon, ICONS, LevelBadge, Phrase, PhraseCard, Screen, Toast, VideoCard } from '@/components/ui';
import { useApp, useStore } from '@/lib/app';
import { speak } from '@/lib/speech';

/** Bolinhas 1–6 da caixa de cada sentido. */
function Dots({ box, label }: { box: number; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Text style={{ fontSize: 11, color: c.mute, width: 40 }}>{label}</Text>
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <View key={n} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: n <= box ? (box >= 5 ? c.ok : c.pri) : c.line }} />
      ))}
    </View>
  );
}

function WordRow({ w, box1, box2, videoId }: { w: Word; box1: number; box2: number; videoId?: string | null }) {
  const [open, setOpen] = useState(false);
  const level = levelOf(w.term_notes);
  return (
    <Pressable onPress={() => setOpen(!open)} style={st.row} accessibilityRole="button">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {level !== null && <LevelBadge level={level} short />}
        <View style={{ flex: 1 }}>
          <Text style={st.term}>{w.term}</Text>
          <Text style={st.tr}>{w.translation}</Text>
        </View>
        <View style={{ gap: 4 }}>
          <Dots box={box1} label="ru→pt" />
          <Dots box={box2} label="pt→ru" />
        </View>
      </View>
      {open && (
        <View style={{ marginTop: 8, gap: 4 }}>
          <PhraseCard term={w.term} phrase={w.phrase} notes={[w.term_notes, w.translation_notes]} lang="ru" videoId={videoId} />
          <Pressable onPress={() => void speak(w.term)} style={st.listen} hitSlop={6}>
            <Icon d={ICONS.speaker} color={c.pri} size={18} />
            <Text style={{ color: c.pri, fontWeight: '700' }}>Ouvir</Text>
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

/** Colar a tabela do Google Docs / Word e conferir antes de salvar. */
function PasteModal({ onClose }: { onClose(): void }) {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedTable | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const read = (t: string) => {
    setText(t);
    const p = parseText(t);
    setParsed(p.rows.length ? p : null);
    if (p.title && !name) setName(p.title);
  };
  const ready = parsed?.rows.filter((r) => !r.problems.length) ?? [];
  const bad = parsed?.rows.filter((r) => r.problems.length) ?? [];
  const existing = store.lists.find((l) => plainKey(l.name) === plainKey(name));

  async function save() {
    if (!parsed) return;
    setBusy(true);
    try {
      const n = await store.importRows(name.trim() || 'Minha lista', parsed.rows, existing?.id);
      Alert.alert('Palavras salvas', `${n} ${n === 1 ? 'palavra salva' : 'palavras salvas'} em "${name.trim() || 'Minha lista'}".`);
      onClose();
    } catch {
      Alert.alert('Não foi possível salvar', 'Verifique a internet e tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[st.h2, { flex: 1 }]}>Colar tabela</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Fechar">
            <Icon d={ICONS.close} />
          </Pressable>
        </View>
        <Text style={st.p}>Copie a tabela do Google Docs ou do Word (com o título acima) e cole aqui. Colunas: {studyLang(store.language).name} | Português | Frase do vídeo.</Text>
        <Btn kind="white" label="Colar da área de transferência" icon={<Icon d={ICONS.paste} color={c.pri} />} onPress={async () => read(await Clipboard.getStringAsync())} />
        <TextInput
          value={text}
          onChangeText={read}
          multiline
          placeholder="…ou cole aqui"
          placeholderTextColor={c.mute}
          style={st.input}
          textAlignVertical="top"
        />
        {parsed && (
          <>
            <Card style={{ gap: 8 }}>
              <Text style={st.label}>NOME DA LISTA</Text>
              <TextInput value={name} onChangeText={setName} style={st.nameInput} placeholder="Ex.: Animais e cuidados" placeholderTextColor={c.mute} />
              <Text style={st.p}>{existing ? 'Lista já existe: as palavras repetidas são atualizadas.' : 'Lista nova.'}</Text>
            </Card>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={[st.tag, { backgroundColor: c.okSoft, color: c.okText }]}>{ready.length} prontas</Text>
              {bad.length > 0 && <Text style={[st.tag, { backgroundColor: c.yellowSoft, color: '#7A5500' }]}>{bad.length} com problema</Text>}
            </View>
            {parsed.rows.slice(0, 40).map((r, k) => (
              <View key={k} style={[st.prev, r.problems.length > 0 && { backgroundColor: '#FFE9A8', borderColor: c.yellowLine }]}>
                <Text style={st.term}>{r.term || '—'}<Text style={st.tr}>  {r.translation || ''}</Text></Text>
                {!!r.termNotes && <Text style={st.note}>{notesWithoutLevel(r.termNotes)}</Text>}
                {!!r.phrase && <Phrase term={r.term} phrase={decodePhrase(r.phrase).text} style={{ fontSize: 15, color: c.ink }} />}
                {r.problems.map((p) => (
                  <Text key={p} style={{ color: '#7A5500', fontWeight: '700' }}>{p} (corrija no site ou na tabela)</Text>
                ))}
              </View>
            ))}
            {parsed.rows.length > 40 && <Text style={st.p}>+ {parsed.rows.length - 40} linhas</Text>}
            <Btn label={busy ? 'Salvando…' : `Salvar ${ready.length} ${ready.length === 1 ? 'palavra' : 'palavras'}`} onPress={save} disabled={busy || !ready.length} icon={busy ? <ActivityIndicator color="#fff" /> : undefined} />
          </>
        )}
        {!parsed && text.length > 0 && <Text style={[st.p, { color: c.bad }]}>Não encontrei a tabela. As colunas precisam estar separadas (copie a tabela inteira).</Text>}
      </ScrollView>
    </Modal>
  );
}

export default function Palavras() {
  const store = useStore();
  const { user } = useApp();
  const params = useLocalSearchParams<{ colar?: string }>();
  const [paste, setPaste] = useState(false);
  const [q, setQ] = useState('');
  const [openList, setOpenList] = useState<string | null>(null);
  useEffect(() => {
    if (params.colar === '1') setPaste(true);
  }, [params.colar]);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  async function removeList(id: string, name: string) {
    try {
      await store.deleteList(id);
      setOpenList(null);
      setToast(`Lista "${name}" excluída`);
    } catch {
      Alert.alert('Não foi possível excluir', 'Confira a internet e tente de novo.');
    }
  }

  const byList = useMemo(() => {
    const m = new Map<string, Word[]>();
    for (const w of store.words) m.set(w.list_id, [...(m.get(w.list_id) ?? []), w]);
    for (const ws of m.values()) ws.sort((a, b) => a.position - b.position);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.getVersion()]);
  const k = plainKey(q);
  const found = k ? store.words.filter((w) => plainKey(w.term).includes(k) || plainKey(w.translation).includes(k)) : [];
  const box = (w: Word, d: 'ru_pt' | 'pt_ru') => store.reviews.get(reviewKey(w.id, d))?.box ?? 0;

  return (
    <Screen title="Palavras" overlay={<Toast text={toast} />}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn label="Colar tabela" onPress={() => setPaste(true)} style={{ flex: 1 }} icon={<Icon d={ICONS.paste} color="#fff" />} />
        {/* Importar do YouTube usa o dicionário russo; alemão e inglês ainda não têm. */}
        {store.language === 'ru' && (
          <Btn kind="white" label="Do YouTube" onPress={() => void Linking.openURL(`${SITE_URL}/importar?aba=youtube`)} icon={<Icon d={ICONS.play} color={c.pri} />} />
        )}
        {user && (
          <Btn kind="white" label={store.sync === 'syncing' ? '…' : 'Atualizar'} onPress={() => void store.syncNow()} icon={<Icon d={ICONS.sync} color={c.pri} />} />
        )}
      </View>
      {user && store.sync === 'offline' && <Text style={st.p}>Sem internet: mostrando o que já está no celular.</Text>}
      {user && store.sync === 'error' && <Text style={[st.p, { color: c.bad }]}>Não foi possível sincronizar agora.</Text>}

      <TextInput value={q} onChangeText={setQ} placeholder={`Buscar em ${studyLang(store.language).name.toLowerCase()} ou português`} placeholderTextColor={c.mute} style={st.search} />

      {k ? (
        <Card style={{ padding: 6 }}>
          {found.length === 0 && <Text style={[st.p, { padding: 12 }]}>Nada encontrado.</Text>}
          {found.slice(0, 50).map((w) => (
            <WordRow key={w.id} w={w} box1={box(w, 'ru_pt')} box2={box(w, 'pt_ru')} videoId={store.videoOf(store.listOf(w))?.id} />
          ))}
        </Card>
      ) : store.lists.length === 0 ? (
        <Card>
          <Text style={st.h2}>Nenhuma lista ainda</Text>
          <Text style={[st.p, { marginTop: 6 }]}>
            {user ? 'Cadastre no site do Slovo e toque em Atualizar, ou cole a tabela aqui.' : 'Cole a tabela aqui. Entrando com Google (engrenagem), as listas do site aparecem sozinhas.'}
          </Text>
        </Card>
      ) : (
        store.lists.map((l) => {
          const ws = byList.get(l.id) ?? [];
          const open = openList === l.id;
          const video = store.videoOf(l);
          const levels = [1, 2, 3].map((n) => ws.filter((w) => levelOf(w.term_notes) === n).length);
          const pct = ws.length ? Math.round((ws.filter((w) => wordState(w, store.reviews) === 'dominada').length / ws.length) * 100) : 0;
          return (
            <Card key={l.id} style={{ padding: 0, overflow: 'hidden' }}>
              <Pressable onPress={() => setOpenList(open ? null : l.id)} style={st.listHead} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={st.listName}>{l.name}</Text>
                  <Text style={st.p}>{ws.length} {ws.length === 1 ? 'palavra' : 'palavras'}</Text>
                </View>
                <Text style={{ fontSize: 22, color: c.pri, fontWeight: '800' }}>{open ? '−' : '+'}</Text>
              </Pressable>
              {open && (
                <View style={{ paddingHorizontal: 6, paddingBottom: 6 }}>
                  {video && (
                    <View style={{ paddingHorizontal: 6, paddingBottom: 8, gap: 10 }}>
                      <VideoCard video={video} pct={pct} text={`Você já domina ${pct}% das palavras`} />
                      {levels.some(Boolean) && (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {levels.map((n, i) => (n ? <LevelBadge key={i} level={i + 1} count={n} /> : null))}
                        </View>
                      )}
                    </View>
                  )}
                  {ws.map((w) => (
                    <WordRow key={w.id} w={w} box1={box(w, 'ru_pt')} box2={box(w, 'pt_ru')} videoId={video?.id} />
                  ))}
                  <Btn
                    kind="danger"
                    label="Excluir lista"
                    onPress={() =>
                      Alert.alert(
                        'Excluir lista?',
                        `"${l.name}" sai ${user ? 'do app e do site' : 'deste celular'}, com o progresso dessas ${ws.length} palavras. Não dá para desfazer.`,
                        [
                          { text: 'Cancelar', style: 'cancel' },
                          { text: 'Excluir', style: 'destructive', onPress: () => void removeList(l.id, l.name) },
                        ],
                      )
                    }
                    style={{ marginTop: 6 }}
                  />
                </View>
              )}
            </Card>
          );
        })
      )}
      {paste && <PasteModal onClose={() => setPaste(false)} />}
    </Screen>
  );
}

const st = StyleSheet.create({
  h2: { fontSize: 22, fontWeight: '800', color: c.ink },
  p: { fontSize: 15, color: c.mute, lineHeight: 21 },
  label: { fontSize: 12, fontWeight: '800', color: c.pri, letterSpacing: 0.6 },
  input: { minHeight: 120, backgroundColor: '#FAFBFF', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9C2F0', borderRadius: 14, padding: 12, fontSize: 14, color: c.ink },
  nameInput: { minHeight: 48, borderWidth: 1.5, borderColor: c.line, borderRadius: 12, paddingHorizontal: 14, fontSize: 17, fontWeight: '600', color: c.ink },
  search: { minHeight: 50, backgroundColor: c.card, borderWidth: 2, borderColor: c.line, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, color: c.ink },
  tag: { fontWeight: '800', fontSize: 14, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, overflow: 'hidden' },
  prev: { backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line, borderRadius: 14, padding: 12, gap: 3 },
  row: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#EEF0F8' },
  term: { fontSize: 19, fontWeight: '800', color: c.ink },
  tr: { fontSize: 16, fontWeight: '500', color: c.mute },
  note: { fontSize: 14, color: c.mute },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, alignSelf: 'flex-start' },
  listHead: { flexDirection: 'row', alignItems: 'center', padding: 18, gap: 10 },
  listName: { fontSize: 20, fontWeight: '800', color: c.ink },
});
