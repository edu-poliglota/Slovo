import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { reschedule } from './reminder';
import { moveGuestToCloud, store } from './store';
import { cloudConfigured, getSupabase, signInWithGoogle } from './supabase';

const GUEST_KEY = 'slovo:guest';

export interface AppUser {
  id: string;
  name: string | null;
  email: string | null;
}

interface AppCtx {
  ready: boolean;
  user: AppUser | null;
  /** A pessoa escolheu "Continuar sem conta". */
  guest: boolean;
  cloudConfigured: boolean;
  signIn(): Promise<boolean>;
  signOut(): Promise<void>;
  continueAsGuest(): void;
}

const Ctx = createContext<AppCtx | null>(null);

const userOf = (s: Session | null): AppUser | null => {
  const u = s?.user;
  if (!u) return null;
  const m = u.user_metadata ?? {};
  return { id: u.id, name: m.full_name ?? m.name ?? null, email: u.email ?? null };
};

/** Sem conta: tudo no celular. Com conta Google: grava no celular primeiro e sincroniza com o site. */
export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [guest, setGuest] = useState(false);
  const current = useRef<string | null | undefined>(undefined);

  const apply = useCallback(async (s: Session | null) => {
    const u = userOf(s);
    if (current.current === (u?.id ?? null)) return;
    current.current = u?.id ?? null;
    if (u) {
      const sb = getSupabase();
      try {
        await moveGuestToCloud(sb, u.id);
      } catch {}
      await store.load(u.id, sb);
      void store.syncNow();
    } else {
      await store.load('guest', null);
    }
    setUser(u);
    void reschedule();
  }, []);

  useEffect(() => {
    let off: (() => void) | undefined;
    (async () => {
      setGuest((await AsyncStorage.getItem(GUEST_KEY)) === '1');
      let session: Session | null = null;
      if (cloudConfigured) {
        try {
          const sb = getSupabase();
          session = (await sb.auth.getSession()).data.session;
          const sub = sb.auth.onAuthStateChange((_e, s) => void apply(s));
          off = () => sub.data.subscription.unsubscribe();
        } catch {}
      }
      await apply(session);
      setReady(true);
    })();
    // Ao voltar para o app: sincroniza e refaz os lembretes.
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        void store.syncNow();
        void reschedule();
      }
    });
    return () => {
      off?.();
      sub.remove();
    };
  }, [apply]);

  const value: AppCtx = {
    ready,
    user,
    guest,
    cloudConfigured,
    signIn: async () => {
      const ok = await signInWithGoogle();
      if (ok) await apply((await getSupabase().auth.getSession()).data.session);
      return ok;
    },
    signOut: async () => {
      try {
        await getSupabase().auth.signOut();
      } catch {}
      await apply(null);
    },
    continueAsGuest: () => {
      setGuest(true);
      void AsyncStorage.setItem(GUEST_KEY, '1');
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fora do AppProvider');
  return c;
}

/** Re-renderiza quando os dados mudam. */
export function useStore() {
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return store;
}
