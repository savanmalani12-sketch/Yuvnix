import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase, signInWithGoogle, signOutUser } from '@/services/supabase';
import type { UserProfile, AuthContextValue } from '@/types';
import { isSupabaseConfigured } from '@/utils/env';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const previousId = useRef<string>();
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(isSupabaseConfigured);
  const user = session?.user ?? null;
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    // Keep this callback synchronous. Supabase holds its auth lock during delivery.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (previousId.current && previousId.current !== next?.user.id) cache.clear();
      previousId.current = next?.user.id;
      setSession(next);
      setInitializing(false);
    });
    return () => data.subscription.unsubscribe();
  }, [cache]);
  const account = useQuery({
    queryKey: ['account-profile', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<UserProfile | null> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data ? ({ ...data, email: user?.email ?? '' } as UserProfile) : null;
    },
  });
  const refreshProfile = useCallback(async () => {
    await cache.invalidateQueries({ queryKey: ['account-profile', user?.id] });
  }, [cache, user?.id]);
  const login = async () => {
    sessionStorage.setItem('yuvnix-return', window.location.pathname + window.location.search);
    const { error } = await signInWithGoogle();
    if (error) throw error;
  };
  const logout = async () => {
    const { error } = await signOutUser();
    if (error) throw error;
  };
  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile: account.data ?? null,
        isLoading: initializing || (!!user && account.isLoading),
        isAuthenticated: !!user,
        signInWithGoogle: login,
        signOut: logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth requires an AuthProvider.');
  return value;
}
