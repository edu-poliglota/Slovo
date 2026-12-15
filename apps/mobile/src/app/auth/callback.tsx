import { Redirect } from 'expo-router';

/** Destino do link slovo://auth/callback; a troca do código é feita em lib/supabase. */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
