import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

type ProjectionAuthValue = { user: User | null; loading: boolean };
const ProjectionAuthContext = createContext<ProjectionAuthValue>({ user: null, loading: true });

export function ProjectionAuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [value, setValue] = useState<ProjectionAuthValue>({ user: null, loading: true });

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setValue({ user: data.user, loading: false });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (active) setValue({ user: session?.user ?? null, loading: false });
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient, router]);

  return <ProjectionAuthContext.Provider value={value}>{children}</ProjectionAuthContext.Provider>;
}

export function useProjectionAuth() {
  return useContext(ProjectionAuthContext);
}

function GoogleMark() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}

export function ProjectionAuthPanel({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/skyline-projection` },
      });
      setMessage(error ? error.message : "Check your email to confirm your account, then return here to sign in.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
      else onAuthenticated();
    }
    setBusy(false);
  }

  async function oauth(provider: "google" | "lovable") {
    setBusy(true);
    setMessage("");
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/skyline-projection`,
    });
    if (result.error) setMessage(result.error.message);
    else if (!result.redirected) onAuthenticated();
    setBusy(false);
  }

  return <div className="projection-auth-panel">
    <div className="projection-auth-heading"><div><span>Cloud save</span><h3>{mode === "signin" ? "Sign in to save" : "Create your account"}</h3></div><div className="projection-auth-tabs"><button type="button" className={mode === "signin" ? "is-active" : ""} onClick={() => { setMode("signin"); setMessage(""); }}>Sign in</button><button type="button" className={mode === "signup" ? "is-active" : ""} onClick={() => { setMode("signup"); setMessage(""); }}>Sign up</button></div></div>
    <div className="projection-auth-socials">
      <button type="button" className="projection-auth-google" disabled={busy} onClick={() => void oauth("google")}><GoogleMark /> Continue with Google</button>
      <button type="button" className="projection-auth-lovable" disabled={busy} onClick={() => void oauth("lovable")}><LovableMark /> Continue with Lovable</button>
    </div>
    <div className="projection-auth-divider"><span>or use email</span></div>
    <form onSubmit={event => void submit(event)} className="projection-auth-form">
      <label>Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@company.com" /></label>
      <label>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={event => setPassword(event.target.value)} placeholder="Minimum 6 characters" /></label>
      <button type="submit" className="projection-primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
    </form>
    {message && <p className="projection-auth-message" role="status">{message}</p>}
    <p className="projection-auth-note">Only your calculation scenarios are stored. No team profile information is shown in this presentation.</p>
  </div>;
}
