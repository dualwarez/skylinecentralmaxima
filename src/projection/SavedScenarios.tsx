import { useCallback, useEffect, useState } from "react";
import { Cloud, LoaderCircle, Save, Trash2, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { normalizeProjectionState, type ProjectionState } from "./data";
import { ProjectionAuthPanel, useProjectionAuth } from "./auth";

type ScenarioRow = Tables<"projection_scenarios">;

type Props = {
  state: ProjectionState;
  dirty: boolean;
  onLoad: (state: ProjectionState, name: string) => void;
  onSaved: () => void;
};

export function SavedScenarios({ state, dirty, onLoad, onSaved }: Props) {
  const { user, loading: authLoading } = useProjectionAuth();
  const queryClient = useQueryClient();
  const [showAuth, setShowAuth] = useState(false);
  const [name, setName] = useState("Working scenario");
  const [rows, setRows] = useState<ScenarioRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase.from("projection_scenarios").select("*").order("created_at", { ascending: false }).limit(30);
    if (error) setMessage(error.message);
    else setRows(data);
  }, [user]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function save() {
    if (!user || !name.trim()) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.from("projection_scenarios").insert({
      name: name.trim(),
      payload: state as unknown as NonNullable<Json>,
      created_by: user.id,
    });
    if (error) setMessage(error.message);
    else {
      setMessage("Scenario saved to Lovable Cloud.");
      onSaved();
      await refresh();
    }
    setBusy(false);
  }

  async function remove(id: string) {
    setBusy(true);
    const { error } = await supabase.from("projection_scenarios").delete().eq("id", id);
    if (error) setMessage(error.message);
    else await refresh();
    setBusy(false);
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setRows([]);
    setShowAuth(false);
  }

  return <section id="save" className="projection-save">
    <div className="projection-save-intro"><Cloud size={28} /><div><p className="projection-eyebrow">SAVED WORKING SCENARIOS</p><h2>Keep the calculation. Reopen it anywhere.</h2><p>Save the current rates, sales phases, roles, salaries and headcounts. Only scenario names and dates appear here—no team member identity information.</p></div></div>
    {authLoading ? <div className="projection-save-status"><LoaderCircle className="projection-spin" size={18} /> Checking Cloud access…</div> : !user ? <div className="projection-save-gate">
      {!showAuth ? <><p>Sign in only when you want to save or reopen a scenario. The live calculator remains open to everyone.</p><button type="button" className="projection-primary-button" onClick={() => setShowAuth(true)}><Save size={16} /> Sign in & save</button></> : <ProjectionAuthPanel onAuthenticated={() => { setShowAuth(false); setMessage("Signed in. You can now save this scenario."); }} />}
    </div> : <div className="projection-save-workspace">
      <div className="projection-save-controls"><label>Scenario name<input value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label><button type="button" className="projection-primary-button" disabled={busy || !name.trim()} onClick={() => void save()}><Save size={16} /> {busy ? "Saving…" : "Save scenario"}</button><button type="button" className="projection-text-button" onClick={() => void signOut()}>Sign out</button></div>
      <p className={`projection-dirty ${dirty ? "is-dirty" : ""}`}>{dirty ? "Unsaved changes" : "Current calculation is saved"}</p>
      {message && <p className="projection-save-message" role="status">{message}</p>}
      <div className="projection-saved-list">{rows.length ? rows.map(row => <article key={row.id}><div><strong>{row.name}</strong><span>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.created_at))}</span></div><div><button type="button" onClick={() => { const restored = normalizeProjectionState(row.payload); onLoad(restored, row.name); setName(row.name); }}><Upload size={14} /> Load</button>{row.created_by === user.id && <button type="button" aria-label={`Delete ${row.name}`} disabled={busy} onClick={() => void remove(row.id)}><Trash2 size={14} /> Delete</button>}</div></article>) : <p>No saved scenarios yet. Your first saved calculation will appear here.</p>}</div>
    </div>}
  </section>;
}
