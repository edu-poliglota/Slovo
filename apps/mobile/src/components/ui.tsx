import { colors as c, CREDIT, CREDIT_URL, decodePhrase, findInPhrase, formatTime, notesWithoutLevel, thumbnailUrl, videoUrl } from '@slovo/core';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { speak } from '@/lib/speech';

export const ICONS = {
  gear: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z',
  speaker: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  play: 'M10 8l6 4-6 4z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  close: 'M18 6L6 18M6 6l12 12',
  check: 'M20 6L9 17l-5-5',
  x: 'M18 6L6 18M6 6l12 12',
  paste: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9z',
  sync: 'M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8M21 4v5h-5M3 20v-5h5',
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
};

export function Icon({ d, size = 22, color = c.ink, width = 2, circle }: { d: string; size?: number; color?: string; width?: number; circle?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {circle && <Circle cx={12} cy={12} r={10} />}
      <Path d={d} />
      {d === ICONS.gear && <Circle cx={12} cy={12} r={3} />}
    </Svg>
  );
}

function GearButton() {
  return (
    <Pressable
      onPress={() => router.navigate('/ajustes')}
      accessibilityRole="button"
      accessibilityLabel="Configurações"
      hitSlop={8}
      style={({ pressed }) => [s.gear, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon d={ICONS.gear} />
    </Pressable>
  );
}

/** Tela padrão: título "Slovo" (ou outro) e engrenagem no canto, conteúdo rolável e crédito no fim. */
export function Screen({ title, children, settings = true, right, overlay }: { title: string; children: ReactNode; settings?: boolean; right?: ReactNode; overlay?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={[s.screen, { paddingTop: insets.top + 14 }]} keyboardShouldPersistTaps="handled">
      <View style={s.head}>
        <Text style={s.h1} accessibilityRole="header">{title}</Text>
        {right}
        {settings && <GearButton />}
      </View>
      <View style={{ flex: 1, gap: 14 }}>{children}</View>
      <Credit />
    </ScrollView>
    {overlay}
    </View>
  );
}

/** Aviso curto no pé da tela (some sozinho). */
export function Toast({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 20, backgroundColor: c.ink, borderRadius: 14, padding: 14 }}>
      <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>{text}</Text>
    </View>
  );
}

export function Credit({ light }: { light?: boolean }) {
  return (
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(CREDIT_URL)} style={[s.credit, { color: light ? 'rgba(255,255,255,.75)' : c.mute }]}>
      {CREDIT}
    </Text>
  );
}

export function T({ style, muted, ...p }: TextProps & { muted?: boolean }) {
  return <Text {...p} style={[{ color: muted ? c.mute : c.ink, fontSize: 16, lineHeight: 23 }, style]} />;
}

export function Card({ style, hero, ...p }: ViewProps & { hero?: boolean }) {
  return <View {...p} style={[s.card, hero && s.hero, style]} />;
}

type BtnKind = 'pri' | 'yellow' | 'ghost' | 'white' | 'danger' | 'off';
export function Btn({ label, onPress, kind = 'pri', disabled, style, icon }: { label: string; onPress(): void; kind?: BtnKind; disabled?: boolean; style?: StyleProp<ViewStyle>; icon?: ReactNode }) {
  const bg = { pri: c.pri, yellow: c.yellow, ghost: 'transparent', white: c.card, danger: 'transparent', off: '#E3E6EF' }[kind];
  const fg = { pri: '#fff', yellow: c.ink, ghost: c.pri, white: c.ink, danger: c.bad, off: '#9AA0B5' }[kind];
  const border = kind === 'white' ? c.line : kind === 'danger' ? c.badSoft : bg;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: border, opacity: pressed ? 0.75 : disabled && kind !== 'off' ? 0.5 : 1 }, style]}>
      {icon}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 17 }}>{label}</Text>
    </Pressable>
  );
}

/** Opções lado a lado (ex.: 10 / 15 / 20). */
export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange(v: T): void }) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable key={String(o.v)} onPress={() => onChange(o.v)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.segItem, on && { backgroundColor: c.pri }]}>
            <Text style={{ color: on ? '#fff' : c.ink, fontWeight: '700', fontSize: 15 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Frase com a palavra destacada (forma flexionada também). */
export function Phrase({ term, phrase, style }: { term: string; phrase: string; style?: StyleProp<TextStyle> }) {
  const h = findInPhrase(term, phrase);
  if (!h) return <Text style={style}>{phrase}</Text>;
  return (
    <Text style={style}>
      {phrase.slice(0, h.start)}
      <Text style={{ color: c.pri, fontWeight: '800', textDecorationLine: 'underline' }}>{phrase.slice(h.start, h.end)}</Text>
      {phrase.slice(h.end)}
    </Text>
  );
}

/** Cartão "Frase do vídeo", mostrado depois da resposta: tempo no vídeo, frase e exemplos traduzidos. */
export function PhraseCard({ term, phrase, notes, lang, videoId }: { term: string; phrase: string; notes: string[]; lang: string; videoId?: string | null }) {
  const { time, text, examples } = decodePhrase(phrase);
  const n = notes.map(notesWithoutLevel).filter(Boolean);
  if (!text && !n.length) return null;
  return (
    <View style={s.frase}>
      {!!text && (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={s.label}>FRASE DO VÍDEO</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {time !== null && !!videoId && (
                <Pressable onPress={() => void Linking.openURL(videoUrl(videoId, time))} style={s.time} accessibilityRole="link" accessibilityLabel={`Abrir o vídeo em ${formatTime(time)}`} hitSlop={8}>
                  <Text style={s.timeT}>▶ {formatTime(time)}</Text>
                </Pressable>
              )}
              <Pressable onPress={() => void speak(text, lang)} accessibilityRole="button" accessibilityLabel="Ouvir a frase" hitSlop={10}>
                <Icon d={ICONS.speaker} color={c.pri} />
              </Pressable>
            </View>
          </View>
          <Phrase term={term} phrase={text} style={{ fontSize: 21, fontWeight: '600', color: c.ink, marginTop: 4, lineHeight: 28 }} />
        </>
      )}
      {n.map((x) => (
        <Text key={x} style={{ fontSize: 14, color: c.mute, marginTop: 4, lineHeight: 19 }}>{x}</Text>
      ))}
      {examples.length > 0 && (
        <View style={s.examples}>
          <Text style={s.label}>MAIS EXEMPLOS</Text>
          {examples.map((e) => (
            <Pressable key={e.ru} onPress={() => void speak(e.ru, lang)} accessibilityRole="button" accessibilityLabel={`Ouvir: ${e.ru}`} style={{ marginTop: 6 }}>
              <Phrase term={term} phrase={e.ru} style={{ fontSize: 16, fontWeight: '600', color: c.ink, lineHeight: 22 }} />
              <Text style={{ fontSize: 14, color: c.mute, lineHeight: 19 }}>{e.pt}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {examples.length > 0 && <Text style={{ fontSize: 11.5, color: c.mute, marginTop: 6 }}>Exemplos: Tatoeba (CC BY)</Text>}
    </View>
  );
}

/** Selo do nível pela frequência (só palavras vindas de vídeo). */
export function LevelBadge({ level, short, count }: { level: number; short?: boolean; count?: number }) {
  const tone = level === 1 ? [c.okSoft, c.okText] : level === 2 ? [c.yellowSoft, '#7A5500'] : [c.badSoft, c.badText];
  return (
    <Text style={[s.level, { backgroundColor: tone[0], color: tone[1] }]}>{short ? `N${level}` : `Nível ${level}`}{count !== undefined ? ` · ${count}` : ''}</Text>
  );
}

/** Cartão "Assistir ao vídeo" com a miniatura e quanto da lista já está dominado. */
export function VideoCard({ video, pct, text, big }: { video: { id: string; title: string }; pct?: number; text?: string; big?: boolean }) {
  return (
    <Pressable onPress={() => void Linking.openURL(videoUrl(video.id))} accessibilityRole="link" accessibilityLabel={`Assistir ao vídeo ${video.title} no YouTube`} style={[s.video, big && { flexDirection: 'column', alignItems: 'stretch' }]}>
      <Image source={{ uri: thumbnailUrl(video.id) }} style={big ? s.thumbBig : s.thumb} />
      <View style={{ flex: big ? 0 : 1, gap: 3 }}>
        <Text style={s.label}>ASSISTIR AO VÍDEO</Text>
        <Text style={{ fontSize: 16, fontWeight: '800', color: c.ink }} numberOfLines={2}>{video.title}</Text>
        {!!text && <Text style={{ fontSize: 14, color: c.mute, lineHeight: 19 }}>{text}</Text>}
        {pct !== undefined && (
          <View style={{ height: 6, borderRadius: 6, backgroundColor: c.line, marginTop: 4, overflow: 'hidden' }}>
            <View style={{ width: `${pct}%`, height: '100%', backgroundColor: c.ok }} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  time: { backgroundColor: c.card, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  timeT: { color: c.pri, fontWeight: '800', fontSize: 13 },
  examples: { borderTopWidth: 1, borderTopColor: '#B9C2F0', marginTop: 10, paddingTop: 8 },
  level: { fontSize: 11.5, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', alignSelf: 'flex-start' },
  video: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card, borderWidth: 2, borderColor: c.pri, borderRadius: 18, padding: 12 },
  thumb: { width: 96, height: 54, borderRadius: 10, backgroundColor: '#2B2F45' },
  thumbBig: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: '#2B2F45', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  h1: { flex: 1, fontSize: 28, fontWeight: '800', color: c.ink, letterSpacing: -0.5 },
  gear: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  screen: { flexGrow: 1, paddingHorizontal: 18, paddingBottom: 10 },
  card: { backgroundColor: c.card, borderWidth: 2, borderColor: c.line, borderRadius: 20, padding: 18 },
  hero: { backgroundColor: c.pri, borderColor: c.pri, elevation: 6, shadowColor: c.pri, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  btn: { minHeight: 56, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 18, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  credit: { fontSize: 12, textAlign: 'center', paddingTop: 28, paddingBottom: 8, textDecorationLine: 'underline' },
  seg: { flexDirection: 'row', backgroundColor: c.soft, borderRadius: 14, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  frase: { backgroundColor: c.frase, borderWidth: 2, borderColor: c.pri, borderRadius: 20, padding: 14 },
  label: { fontSize: 12, fontWeight: '800', color: c.pri, letterSpacing: 0.6 },
});
