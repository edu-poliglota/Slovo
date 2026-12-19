import { colors as c } from '@slovo/core';
import { router, Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CrashScreen } from '@/components/CrashScreen';
import { LanguagePick } from '@/components/LanguagePick';
import { TabBar } from '@/components/TabBar';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { Welcome } from '@/components/Welcome';
import { AppProvider, useApp, useStore } from '@/lib/app';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const ROUTES = ['index', 'palavras', 'progresso', 'ajustes', 'sessao', 'separar', 'auth/callback'] as const;

function Root() {
  const { ready } = useApp();
  const store = useStore();
  // Boas-vindas toda vez que o app abre.
  const [welcome, setWelcome] = useState(true);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  // Tocar no lembrete abre direto a tela Estudar.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      setWelcome(false);
      router.navigate('/');
    });
    return () => sub.remove();
  }, []);
  if (!ready) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
        {ROUTES.map((name) => (
          <Tabs.Screen key={name} name={name} />
        ))}
      </Tabs>
      {welcome ? <Welcome onEnter={() => setWelcome(false)} /> : !store.settings.language ? <LanguagePick /> : <UpdatePrompt />}
    </>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <CrashScreen>
        <AppProvider>
          <Root />
        </AppProvider>
      </CrashScreen>
    </SafeAreaProvider>
  );
}
