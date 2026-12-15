import { colors as c, SLOGAN_EN, SLOGAN_PT } from '@slovo/core';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/lib/app';
import { Btn, Credit } from './ui';

const LETTERS = [
  { ch: 'Ж', size: 92, top: '9%', left: '6%', rot: '-12deg' },
  { ch: 'Я', size: 72, top: '16%', right: '9%', rot: '10deg' },
  { ch: 'Щ', size: 58, top: '69%', left: '9%', rot: '8deg' },
  { ch: 'Ы', size: 70, top: '66%', right: '8%', rot: '-8deg' },
] as const;

function Floating({ l, i }: { l: (typeof LETTERS)[number]; i: number }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: 1, duration: 2600 + i * 400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 2600 + i * 400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, i]);
  const pos = { top: l.top, ...('left' in l ? { left: l.left } : { right: l.right }) } as const;
  return (
    <Animated.Text
      accessible={false}
      style={[st.float, pos, { fontSize: l.size, transform: [{ rotate: l.rot }, { translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }] }]}>
      {l.ch}
    </Animated.Text>
  );
}

/** Tela de boas-vindas, mostrada toda vez que o app abre. */
export function Welcome({ onEnter }: { onEnter(): void }) {
  const { user, guest, cloudConfigured, signIn, continueAsGuest } = useApp();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const known = !!user || guest || !cloudConfigured;

  async function google() {
    setBusy(true);
    setErr(null);
    try {
      if (await signIn()) onEnter();
    } catch {
      setErr('Não foi possível entrar. Verifique a internet e tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[st.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 10 }]}>
      {LETTERS.map((l, i) => (
        <Floating key={l.ch} l={l} i={i} />
      ))}
      <View style={st.center}>
        <View style={st.logo}>
          <Text style={st.logoText}>С</Text>
        </View>
        <Text style={st.name}>Slovo</Text>
        <Text style={st.sub}>сло́во · palavra</Text>
        <Text style={st.slogan}>{SLOGAN_PT}</Text>
        <Text style={st.sloganEn}>{SLOGAN_EN}</Text>
      </View>
      <View style={{ paddingHorizontal: 24, gap: 12 }}>
        {known ? (
          <>
            <Btn label="Começar" onPress={onEnter} />
            {user && <Text style={st.who}>Conectado como {user.name ?? user.email}</Text>}
          </>
        ) : (
          <>
            <Btn
              label={busy ? 'Abrindo o Google…' : 'Entrar com Google'}
              onPress={google}
              disabled={busy}
              icon={busy ? <ActivityIndicator color="#fff" /> : <View style={st.g}><Text style={st.gText}>G</Text></View>}
            />
            <Btn kind="white" label="Continuar sem conta" onPress={() => (continueAsGuest(), onEnter())} />
            {err && <Text style={st.err}>{err}</Text>}
          </>
        )}
        <Credit />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, backgroundColor: c.bg },
  float: { position: 'absolute', fontWeight: '900', color: c.pri, opacity: 0.3 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  logo: { width: 96, height: 96, borderRadius: 28, backgroundColor: c.pri, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#fff', fontSize: 56, fontWeight: '800', marginTop: -4 },
  name: { fontSize: 46, fontWeight: '800', color: c.ink, marginTop: 20, letterSpacing: -1 },
  sub: { fontSize: 17, color: c.pri, fontWeight: '600' },
  slogan: { fontSize: 21, fontWeight: '700', color: c.ink, marginTop: 26, textAlign: 'center', lineHeight: 28 },
  sloganEn: { fontSize: 16, color: c.mute, marginTop: 6, textAlign: 'center' },
  who: { textAlign: 'center', color: c.mute, fontSize: 14 },
  err: { textAlign: 'center', color: c.bad, fontSize: 14 },
  g: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  gText: { color: c.pri, fontWeight: '900', fontSize: 14 },
});
