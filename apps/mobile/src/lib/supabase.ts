// O URL nativo do React Native não aceita mudar o protocolo, e o supabase-js faz isso ao iniciar.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SITE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@slovo/core';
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
    global: { fetch: keyFetch },
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  AppState.addEventListener('change', (s) => {
    if (s === 'active') c.auth.startAutoRefresh();
    else c.auth.stopAutoRefresh();
  });
  client = c;
  return c;
}

/** A chave publicável nova não é um JWT: vai só no cabeçalho apikey, como faz o site. */
const keyFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers);
  if (headers.get('Authorization') === `Bearer ${SUPABASE_PUBLISHABLE_KEY}`) headers.delete('Authorization');
  headers.set('apikey', SUPABASE_PUBLISHABLE_KEY);
  return fetch(input, { ...init, headers });
};

/**
 * Login com Google pelo site: o Lovable cuida do Google, e a página /app-login
 * devolve a sessão ao app pelo link slovo://auth/callback.
 */
export async function signInWithGoogle(): Promise<boolean> {
  const redirectTo = 'slovo://auth/callback';
  const supabase = getSupabase();
  if (Platform.OS === 'web') throw new Error('Use o site para entrar no navegador');
  const res = await WebBrowser.openAuthSessionAsync(`${SITE_URL}/app-login`, redirectTo);
  if (res.type !== 'success') return false;
  const params = Linking.parse(res.url).queryParams ?? {};
  const access_token = params.access_token;
  const refresh_token = params.refresh_token;
  if (typeof access_token !== 'string' || typeof refresh_token !== 'string') throw new Error('Login cancelado');
  const { error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) throw error;
  return true;
}
