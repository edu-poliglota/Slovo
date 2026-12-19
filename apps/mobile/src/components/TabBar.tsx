import { colors as c } from '@slovo/core';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, ICONS } from './ui';

const TABS: Record<string, { label: string; icon: string; circle?: boolean }> = {
  index: { label: 'Estudar', icon: ICONS.play, circle: true },
  palavras: { label: 'Palavras', icon: ICONS.list },
  progresso: { label: 'Progresso', icon: ICONS.chart },
};

/** Barra inferior: ícone + rótulo curto; o item ativo ganha fundo azul-claro. Some na sessão de estudo. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  if (current === 'sessao' || current === 'separar') return null;
  return (
    <View style={[st.bar, { paddingBottom: insets.bottom + 8 }]}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const on = state.index === i;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!on && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={[st.item, on && { backgroundColor: c.soft }]}>
            <Icon d={tab.icon} circle={tab.circle} color={on ? c.pri : c.mute} />
            <Text style={[st.label, { color: on ? c.pri : c.mute }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, paddingHorizontal: 12, gap: 8 },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 6, borderRadius: 14 },
  label: { fontSize: 13, fontWeight: '700' },
});
