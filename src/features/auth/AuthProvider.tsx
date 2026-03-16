import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { normalizeAppError, type AppError } from "@/lib/backend";
import type { AppRole } from "@/lib/backend";
import { isAppRole } from "@/lib/backend";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: AppRole | null;
  loading: boolean;
  signUp: (input: { email: string; password: string; requestedRole: AppRole; displayName?: string }) => Promise<{ session: Session | null }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (nextUser: User | null) => {
    if (!nextUser) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", nextUser.id)
      .maybeSingle();

    if (error) {
      throw normalizeAppError(error, "Unable to load user profile");
    }

    setProfile(data ?? null);
  };

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setLoading(false);
        throw normalizeAppError(error, "Unable to initialize auth session");
      }
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadProfile(data.session?.user ?? null);
      setLoading(false);
    }).catch(() => {
      if (!mounted) return;
      setLoading(false);
      setSession(null);
      setUser(null);
      setProfile(null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setLoading(true);
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      try {
        await loadProfile(nextSession?.user ?? null);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    await loadProfile(user);
  };

  const role = useMemo<AppRole | null>(() => {
    if (!profile?.role) return null;
    return isAppRole(profile.role) ? profile.role : null;
  }, [profile]);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    user,
    profile,
    role,
    loading,
    signUp: async (input) => {
      const { email, password, requestedRole, displayName } = input;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            requested_role: requestedRole,
            display_name: displayName ?? "",
          },
        },
      });
      if (error) {
        throw normalizeAppError(error, "Unable to create account");
      }
      return { session: data.session };
    },
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw normalizeAppError(error, "Unable to sign in");
      }
    },
    signOut: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw normalizeAppError(error, "Unable to sign out");
      }
    },
    refreshProfile,
  }), [loading, profile, refreshProfile, role, session, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}

export function toAuthError(error: unknown): AppError {
  return normalizeAppError(error, "Authentication request failed");
}
