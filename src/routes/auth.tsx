import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Building2, KeyRound, LoaderCircle, ShieldCheck, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCrmAuth } from "@/crm/auth";
import { bootstrapAdmin, getCrmSetupStatus } from "@/crm/admin.functions";
import { emailForUsername } from "@/crm/utils";
import { IMG } from "@/deck/data";
import "@/crm/crm.css";

type Search = { redirect: string; denied?: boolean };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    redirect: typeof search["redirect"] === "string" && search["redirect"].startsWith("/") ? search["redirect"] : "/",
    ...(search["denied"] === true || search["denied"] === "true" ? { denied: true } : {}),
  }),
  head: () => ({ meta: [
    { title: "Central Maxima CRM — Secure Login" },
    { name: "description", content: "Secure staff login for Central Maxima unit bookings and administration." },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect, denied } = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading } = useCrmAuth();
  const bootstrapAdminFn = useServerFn(bootstrapAdmin);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(denied ? "This account has no CRM access. Ask the admin to create your login." : "");

  useEffect(() => {
    void getCrmSetupStatus().then(result => setNeedsSetup(result.needsSetup)).catch(() => setError("Setup status could not be checked. Please refresh.")).finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!loading && user) void navigate({ to: redirect, replace: true });
  }, [loading, user, navigate, redirect]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (needsSetup) {
        await bootstrapAdminFn({ data: { username: "admin", password } });
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: emailForUsername(needsSetup ? "admin" : username), password });
      if (signInError) throw signInError;
      await navigate({ to: redirect, replace: true });
    } catch (cause) {
      setError(cause instanceof Error && cause.message !== "Invalid login credentials" ? cause.message : "Incorrect user ID or password.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="crm-auth-page">
    <section className="crm-auth-brand">
      <img src={IMG.skylineLogo} alt="Skyline" />
      <div><span>CENTRAL MAXIMA</span><h1>Every booking.<br /><em>One clear picture.</em></h1><p>Your firm's simple CRM—units, bookings, and team access in one place.</p></div>
      <small>Secure staff workspace</small>
    </section>
    <section className="crm-auth-form-wrap">
      <form className="crm-auth-form" onSubmit={event => void submit(event)}>
        <div className="crm-auth-icon"><Building2 /></div>
        <p className="crm-eyebrow">CENTRAL MAXIMA CRM</p>
        <h2>{needsSetup ? "Primary admin setup" : "Welcome back"}</h2>
        <p>{needsSetup ? "First-time setup: set the admin user ID and choose a password." : "Sign in with your user ID and password."}</p>
        <label>User ID<div className="crm-input-with-icon"><UserRound size={18} /><input value={needsSetup ? "admin" : username} placeholder="Your user ID" autoCapitalize="none" spellCheck={false} onChange={event => setUsername(event.target.value)} autoComplete="username" required readOnly={needsSetup} /></div></label>
        <label>Password<div className="crm-input-with-icon"><KeyRound size={18} /><input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={needsSetup ? "new-password" : "current-password"} minLength={8} required /></div></label>
        {error && <p className="crm-form-error" role="alert">{error}</p>}
        <button className="crm-primary-button" disabled={busy || checking || loading} type="submit">{busy || checking ? <LoaderCircle className="crm-spin" size={18} /> : <ShieldCheck size={18} />}{needsSetup ? "Create admin & sign in" : "Sign in to CRM"}</button>
        <small><ShieldCheck size={14} /> Presentation and Projection are also protected by this login.</small>
      </form>
    </section>
  </main>;
}
