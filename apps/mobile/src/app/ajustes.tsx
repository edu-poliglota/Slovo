import { APP_VERSION, colors as c, RELEASES, SITE_URL, STUDY_LANGS, studyLang } from '@slovo/core';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Btn, Card, Icon, ICONS, Screen, Segmented } from '@/components/ui';
import { useApp, useStore } from '@/lib/app';
import { DEFAULT_REMINDER, describeReminder, getReminder, saveReminder, WEEKDAYS, type ReminderMode, type ReminderSettings } from '@/lib/reminder';
import { findVoice, resetVoices, speak } from '@/lib/speech';
import { fetchLatest, isNewer } from '@/lib/update';

const pad = (n: number) => String(n).padStart(2, '0');

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={{ gap: 12 }}>
      <Text style={st.h2}>{title}</Text>
      {children}
    </Card>
  );
}

function Stepper({ label, onMinus, onPlus }: { label: string; onMinus(): void; onPlus(): void }) {
  return (
    <View style={st.stepper}>
      <Pressable onPress={onMinus} style={st.stepBtn} accessibilityRole="button" accessibilityLabel="Menos" hitSlop={6}>
        <Text style={st.stepT}>−</Text>
      </Pressable>
      <Text style={st.clock}>{label}</Text>
      <Pressable onPress={onPlus} style={st.stepBtn} accessibilityRole="button" accessibilityLabel="Mais" hitSlop={6}>
        <Text style={st.stepT}>+</Text>
      </Pressable>
    </View>
  );
}

export default function Ajustes() {
  const store = useStore();
  const { user, cloudConfigured, signIn, signOut } = useApp();
  const [rem, setRem] = useState<ReminderSettings>(DEFAULT_REMINDER);
  const [remMsg, setRemMsg] = useState<string | null>(null);
  const [voice, setVoice] = useState<'?' | 'ok' | 'none'>('?');
  const [busy, setBusy] = useState(false);
  const [upd, setUpd] = useState<string | null>(null);
  const lang = studyLang(store.language);

  useFocusEffect(
    useCallback(() => {
      void getReminder().then(setRem);
      resetVoices();
      void findVoice(store.language).then((v) => setVoice(v ? 'ok' : 'none'));
    }, [store.language]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  async function setReminder(next: ReminderSettings) {
    setRem(next);
    const ok = await saveReminder(next);
    setRemMsg(ok ? null : 'Permita as notificações do Slovo nas configurações do Android para receber o lembrete.');
  }
  const shift = (min: number) => {
    const t = (rem.hour * 60 + rem.minute + min + 1440) % 1440;
    void setReminder({ ...rem, hour: Math.floor(t / 60), minute: t % 60 });
  };

  async function login() {
    setBusy(true);
    try {
      await signIn();
    } catch {
      Alert.alert('Não foi possível entrar', 'Verifique a internet e tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  async function checkUpdate() {
    setUpd('Buscando…');
    const r = await fetchLatest();
    if (!r) return setUpd('Não foi possível verificar agora.');
    if (!isNewer(r)) return setUpd(`Você já tem a versão mais recente (${APP_VERSION}).`);
    setUpd(null);
    void Linking.openURL(r.apkUrl);
  }

  return (
    <Screen
      title="Ajustes"
      settings={false}
      right={
        <Pressable onPress={() => router.navigate('/')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar">
          <Icon d={ICONS.close} size={26} />
        </Pressable>
      }>
      <Section title="Lembrete">
        <Segmented<ReminderMode>
          value={rem.mode}
          options={[{ v: 'off', label: 'Desligado' }, { v: 'daily', label: 'Diário' }, { v: 'weekly', label: 'Semanal' }]}
          onChange={(mode) => void setReminder({ ...rem, mode })}
        />
        {rem.mode === 'weekly' && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {WEEKDAYS.map((d, k) => {
              const on = rem.days.includes(k);
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    const days = on ? rem.days.filter((x) => x !== k) : [...rem.days, k];
                    if (days.length) void setReminder({ ...rem, days });
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[st.wd, on && { backgroundColor: c.pri, borderColor: c.pri }]}>
                  <Text style={{ color: on ? '#fff' : c.ink, fontWeight: '800' }}>{d}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {rem.mode !== 'off' && (
          <>
            <Stepper label={`${pad(rem.hour)}:${pad(rem.minute)}`} onMinus={() => shift(-15)} onPlus={() => shift(15)} />
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
              {[[7, 30], [12, 30], [19, 0], [21, 0]].map(([h, m]) => (
                <Pressable key={h} onPress={() => void setReminder({ ...rem, hour: h, minute: m })} style={st.preset}>
                  <Text style={{ color: c.pri, fontWeight: '700' }}>{pad(h)}:{pad(m)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={st.p}>Lembrete {describeReminder(rem)}. Se você já estudou no dia, ele não aparece.</Text>
          </>
        )}
        {remMsg && <Text style={[st.p, { color: c.bad }]}>{remMsg}</Text>}
      </Section>

      <Section title="Língua de estudo">
        <Segmented value={store.language} options={STUDY_LANGS.map((l) => ({ v: l.code as string, label: `${l.flag} ${l.name}` }))} onChange={(v) => store.setSettings({ language: v })} />
        <Text style={st.p}>Você vê só as listas dessa língua. O progresso de cada uma fica guardado.</Text>
      </Section>

      <Section title="Sessão">
        <Text style={st.label}>Perguntas por sessão</Text>
        <Segmented value={store.settings.sessionSize} options={[10, 15, 20, 30].map((v) => ({ v, label: String(v) }))} onChange={(v) => store.setSettings({ sessionSize: v })} />
        <Text style={st.label}>Palavras novas por sessão</Text>
        <Segmented value={store.settings.maxNew} options={[3, 5, 8, 12].map((v) => ({ v, label: String(v) }))} onChange={(v) => store.setSettings({ maxNew: v })} />
        {store.lists.length > 1 && (
          <>
            <Text style={st.label}>Estudar as listas</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[{ id: '', name: 'Todas' }, ...store.lists].map((l) => {
                const on = l.id ? store.settings.listIds.includes(l.id) : store.settings.listIds.length === 0;
                return (
                  <Pressable
                    key={l.id || 'all'}
                    onPress={() => {
                      if (!l.id) return store.setSettings({ listIds: [] });
                      const ids = on ? store.settings.listIds.filter((x) => x !== l.id) : [...store.settings.listIds, l.id];
                      store.setSettings({ listIds: ids });
                    }}
                    style={[st.chip, on && { backgroundColor: c.pri, borderColor: c.pri }]}>
                    <Text style={{ color: on ? '#fff' : c.ink, fontWeight: '700' }}>{l.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </Section>

      <Section title={`Voz em ${lang.name.toLowerCase()}`}>
        <View style={st.line}>
          <Text style={[st.p, { flex: 1, color: c.ink }]}>Ler a palavra ao aparecer</Text>
          <Switch value={store.settings.autoSpeak} onValueChange={(v) => store.setSettings({ autoSpeak: v })} trackColor={{ true: c.pri, false: c.line }} thumbColor="#fff" />
        </View>
        <Btn kind="white" label={`Testar: ${lang.hello}`} onPress={() => void speak(lang.hello, lang.code)} icon={<Icon d={ICONS.speaker} color={c.pri} />} />
        {voice === 'none' && Platform.OS === 'android' && (
          <View style={st.warn}>
            <Text style={{ fontWeight: '800', color: '#7A5500' }}>Voz em {lang.name.toLowerCase()} não encontrada</Text>
            <Text style={{ color: '#7A5500', marginTop: 4, lineHeight: 20 }}>
              Configurações do Android → Sistema → Idiomas → Saída de texto para fala → engrenagem do Google → Instalar dados de voz → {lang.name}.
            </Text>
          </View>
        )}
      </Section>

      <Section title="Conta">
        {user ? (
          <>
            <Text style={st.p}>Conectado como <Text style={{ color: c.ink, fontWeight: '700' }}>{user.name ?? user.email}</Text>. As listas do site aparecem aqui e o progresso vai para o site.</Text>
            <Text style={st.p}>
              {store.sync === 'syncing' ? 'Sincronizando…' : store.pending ? `${store.pending} respostas esperando internet.` : 'Tudo sincronizado.'}
            </Text>
            <Btn kind="white" label="Abrir o site" onPress={() => void Linking.openURL(SITE_URL)} />
            <Btn kind="white" label="Sair" onPress={() => void signOut()} />
          </>
        ) : cloudConfigured ? (
          <>
            <Text style={st.p}>Sem conta, tudo fica só neste celular. Entrando com Google, as listas do site aparecem aqui e o que você já fez vai junto para a conta.</Text>
            <Btn label={busy ? 'Abrindo o Google…' : 'Entrar com Google'} onPress={login} disabled={busy} icon={busy ? <ActivityIndicator color="#fff" /> : undefined} />
            <Btn kind="white" label="Abrir o site" onPress={() => void Linking.openURL(SITE_URL)} />
          </>
        ) : (
          <Text style={st.p}>Os dados ficam só neste celular. O login com Google chega em breve.</Text>
        )}
      </Section>

      <Section title="Sobre">
        <Text style={st.p}>Slovo {APP_VERSION}</Text>
        <Btn kind="white" label="Buscar atualizações" onPress={() => void checkUpdate()} />
        {upd && <Text style={st.p}>{upd}</Text>}
        {RELEASES.slice(0, 2).map((r) => (
          <View key={r.version} style={{ gap: 2 }}>
            <Text style={{ fontWeight: '800', color: c.ink }}>Versão {r.version} · {r.date.split('-').reverse().join('/')}</Text>
            {[...r.features, ...r.improvements, ...r.fixes].map((f) => (
              <Text key={f} style={st.p}>• {f}</Text>
            ))}
          </View>
        ))}
      </Section>

      {!user && (
        <Btn
          kind="danger"
          label="Apagar os dados deste celular"
          onPress={() =>
            Alert.alert('Apagar tudo?', 'Listas, palavras e progresso saem deste celular. Não dá para desfazer.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Apagar', style: 'destructive', onPress: () => void store.clearThisDevice() },
            ])
          }
        />
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  h2: { fontSize: 20, fontWeight: '800', color: c.ink },
  p: { fontSize: 15, color: c.mute, lineHeight: 21 },
  label: { fontSize: 13, fontWeight: '800', color: c.pri, letterSpacing: 0.4 },
  wd: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 },
  stepBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
  stepT: { fontSize: 28, fontWeight: '800', color: c.pri, marginTop: -2 },
  clock: { fontSize: 44, fontWeight: '900', color: c.ink, minWidth: 130, textAlign: 'center' },
  preset: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: c.soft },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: c.line },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  warn: { backgroundColor: c.yellowSoft, borderWidth: 1.5, borderColor: c.yellowLine, borderRadius: 14, padding: 12 },
});
