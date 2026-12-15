import { APP_VERSION } from '@slovo/core';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '@slovo/core';
import { Btn, T } from '@/components/ui';
import { fetchLatest, isNewer, markNotified, skippedVersion, skipVersion, type LatestRelease } from '@/lib/update';

const CHECK_EVERY_MS = 30 * 60 * 1000;

/** Ao abrir o app (e ao voltar para ele), verifica se saiu versão nova e oferece baixar. Sem internet, não aparece nada. */
export function UpdatePrompt() {
  const [rel, setRel] = useState<LatestRelease | null>(null);

  const lastCheck = useRef(0);
  const dismissed = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      lastCheck.current = Date.now();
      const latest = await fetchLatest();
      if (!alive || !isNewer(latest)) return;
      if ((await skippedVersion()) === latest.version) return;
      // "Agora não" vale até o app ser fechado: não insiste na mesma versão a cada volta.
      if (dismissed.current === latest.version) return;
      // Com o app aberto, este aviso basta: não manda notificação desta versão depois.
      void markNotified(latest.version);
      setRel(latest);
    };
    void check();
    // Ao voltar para o app (estava em segundo plano), confere de novo, no máximo a cada 30 minutos.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastCheck.current >= CHECK_EVERY_MS) void check();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const close = () => {
    dismissed.current = rel?.version ?? null;
    setRel(null);
  };

  if (!rel) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <View style={st.backdrop}>
        <View style={[st.box, { backgroundColor: colors.card, borderColor: colors.line }]}>
          <T style={{ fontSize: 19, fontWeight: '700' }}>Nova versão disponível</T>
          <T muted>
            Versão {rel.version} (você tem a {APP_VERSION}). Seus dados continuam no celular ao atualizar.
          </T>
          {!!rel.notes && (
            <ScrollView style={{ maxHeight: 220 }}>
              <T style={{ fontSize: 14 }}>{rel.notes}</T>
            </ScrollView>
          )}
          <Btn label="Baixar e instalar" onPress={() => void Linking.openURL(rel.apkUrl)} />
          <Btn kind="ghost" label="Agora não" onPress={close} />
          <Btn kind="ghost" label="Pular esta versão" onPress={() => (void skipVersion(rel.version), setRel(null))} />
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  box: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 12 },
});
