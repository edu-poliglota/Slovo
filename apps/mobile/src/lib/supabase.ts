// O URL nativo do React Native não aceita mudar o protocolo, e o supabase-js faz isso ao iniciar.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@slovo/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

/** O login só existe depois de preencher a URL e a chave do Lovable Cloud em @slovo/core. */
export const cloudConfigured = !!SUPABASE_URL && !!SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

/** Cliente criado só quando é usado: um erro aqui nunca impede o app de abrir. */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  if (!cloudConfigured) throw new Error('Login ainda não configurado');
  const c = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { storage: AsyncStorage, flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web' },
  });
  AppState.addEventListener('change', (s) => {
    if (s === 'active') c.auth.startAutoRefresh();
    else c.auth.stopAutoRefresh();
  });
  client = c;
  return c;
}

/** Login com Google (PKCE) no navegador do sistema; volta pelo link slovo://auth/callback. */
export async function signInWithGoogle(): Promise<boolean> {
  const redirectTo = Linking.createURL('auth/callback');
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
  });
  if (error) throw error;
  if (Platform.OS === 'web') return false;
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== 'success') return false;
  const code = Linking.parse(res.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('Login cancelado');
  const { error: e2 } = await supabase.auth.exchangeCodeForSession(code);
  if (e2) throw e2;
  return true;
}
