import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Platform } from 'react-native';
import type { Viewer } from '@clean-streets/contracts';
import { api, demoMode } from './api';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase =
  !demoMode && url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          ...(Platform.OS !== 'web' ? { lock: undefined } : {}),
        },
      })
    : null;
type State = {
  session: Session | null;
  viewer: Viewer | null;
  actor: string;
  setActor: (value: string) => void;
  refreshViewer: () => Promise<void>;
  error: string | null;
};
const Context = createContext<State | null>(null);
export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [actor, setActor] = useState('guest');
  const [error, setError] = useState<string | null>(null);
  const refreshViewer = useCallback(async () => {
    try {
      setViewer(await api<Viewer | null>('me', session, actor));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Keine Verbindung zur API.');
    }
  }, [session, actor]);
  useEffect(() => {
    void refreshViewer();
  }, [refreshViewer]);
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase?.auth.startAutoRefresh();
      else supabase?.auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      subscription.remove();
    };
  }, []);
  return (
    <Context.Provider
      value={{ session, viewer, actor, setActor, refreshViewer, error }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('SessionProvider missing');
  return value;
}
