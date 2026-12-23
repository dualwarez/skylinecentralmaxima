import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_PRIORITY, type CrmRole } from "./utils";

type AuthValue = {
  user: User | null;
  role: CrmRole | null;
  name: string;
  loading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue>({ user: null, role: null, name: "", loading: true, signOut: async () => {} });

export function CrmAuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<CrmRole | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const signedInAs = useRef<string | null>(null);

  const loadRole = useCallback(async (userId: string) => {
    const [{ data, error }, { data: profile }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("profiles").select("username, full_name").eq("id", userId).maybeSingle(),
    ]);
    // A dropped connection must not take away a role we already know, nor may a late reply for someone else.
    if (error || signedInAs.current !== userId) return;
    setName(profile?.full_name || profile?.username || "");
    const roles = data?.map(row => row.role) ?? [];
    setRole(ROLE_PRIORITY.find(item => roles.includes(item)) ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      signedInAs.current = data.user?.id ?? null;
      setUser(data.user);
      if (data.user) await loadRole(data.user.id);
      if (active) setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setTimeout(() => {
        if (!active) return;
        const nextUser = session?.user ?? null;
        // Supabase repeats SIGNED_IN whenever the tab comes back, for example from the dialer.
        // Clearing the role then would rebuild the screen and lose half-filled feedback.
        if (nextUser && nextUser.id === signedInAs.current) { void loadRole(nextUser.id); return; }
        signedInAs.current = nextUser?.id ?? null;
        setUser(nextUser);
        setRole(null);
        setLoading(false);
        if (nextUser) void loadRole(nextUser.id);
        void router.invalidate();
        if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      }, 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [loadRole, queryClient, router]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    signedInAs.current = null;
    setUser(null);
    setRole(null);
    await navigate({ to: "/auth", replace: true, search: { redirect: "/" } });
  }, [navigate, queryClient]);

  return <AuthContext.Provider value={{ user, role, name, loading, signOut }}>{children}</AuthContext.Provider>;
}

export function useCrmAuth() {
  return useContext(AuthContext);
}
