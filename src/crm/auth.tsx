import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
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

  const loadRole = useCallback(async (userId: string) => {
    const [{ data }, { data: profile }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("profiles").select("username, full_name").eq("id", userId).maybeSingle(),
    ]);
    setName(profile?.full_name || profile?.username || "");
    const roles = data?.map(row => row.role) ?? [];
    setRole(ROLE_PRIORITY.find(item => roles.includes(item)) ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      setUser(data.user);
      if (data.user) await loadRole(data.user.id);
      if (active) setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setTimeout(() => {
        if (!active) return;
        const nextUser = session?.user ?? null;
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
    setUser(null);
    setRole(null);
    await navigate({ to: "/auth", replace: true, search: { redirect: "/" } });
  }, [navigate, queryClient]);

  return <AuthContext.Provider value={{ user, role, name, loading, signOut }}>{children}</AuthContext.Provider>;
}

export function useCrmAuth() {
  return useContext(AuthContext);
}
