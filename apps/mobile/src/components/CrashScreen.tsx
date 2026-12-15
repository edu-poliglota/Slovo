import { Component, type ReactNode } from 'react';
import { Platform, ScrollView, Text } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

/** Mostra o erro na tela (com o texto para print) em vez de o app fechar. */
export class CrashScreen extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch() {
    SplashScreen.hideAsync().catch(() => undefined);
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <ScrollView style={{ flex: 1, backgroundColor: '#F5F6FA' }} contentContainerStyle={{ padding: 24, paddingTop: 64 }}>
        <Text style={{ fontSize: 20, fontWeight: '700', color: '#14162B' }}>O Slovo encontrou um erro</Text>
        <Text style={{ fontSize: 15, color: '#555A72', marginTop: 8 }}>
          Tire um print desta tela e envie para o suporte. Os seus dados continuam no celular.
        </Text>
        <Text selectable style={{ fontSize: 12, color: '#B91C1C', marginTop: 16, fontFamily: Platform.OS === 'android' ? 'monospace' : undefined }}>
          {String(error.stack || error.message || error)}
        </Text>
      </ScrollView>
    );
  }
}
