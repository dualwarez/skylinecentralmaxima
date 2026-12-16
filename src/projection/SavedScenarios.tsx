import { useCallback, useEffect, useState } from "react";
import { Cloud, LoaderCircle, Save, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { normalizeProjectionState, type ProjectionState } from "./data";
import { useProjectionAuth } from "./auth";

type ScenarioRow = Tables<"projection_scenarios">;
type Props = {
  state: ProjectionState;
  dirty: boolean;
  onLoad: (state: ProjectionState, name: string) => void;
  onSaved: () => void;
};

export function SavedScenarios({ state, dirty, onLoad, onSaved }: Props) {
  const { user } = useProjectionAuth();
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
    const { error } = await supabase.from("projection_scenarios").insert({ name: name.trim(), payload: state as unknown as NonNullable<Json>, created_by: user.id });
    if (error) setMessage(error.message);
    else { setMessage("Scenario saved to Lovable Cloud."); onSaved(); await refresh(); }
    setBusy(false);
  }

  async function remove(id: string) {
    setBusy(true);
    const { error } = await supabase.from("projection_scenarios").delete().eq("id", id);
    if (error) setMessage(error.message);
    else await refresh();
    setBusy(false);
  }

  return <section id="save" className="projection-save">
    <div className="projection-save-intro"><Cloud size={28} /><div><p className="projection-eyebrow">SAVED WORKING SCENARIOS</p><h2>Keep the calculation. Reopen it anywhere.</h2><p>Save the current rates, sales phases, roles, salaries and headcounts. Only scenario names and dates appear here—no team member identity information.</p></div></div>
    <div className="projection-save-workspace">
      <div className="projection-save-controls"><label>Scenario name<input value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label><button type="button" className="projection-primary-button" disabled={busy || !name.trim() || !user} onClick={() => void save()}><Save size={16} /> {busy ? "Saving…" : "Save scenario"}</button></div>
      <p className={`projection-dirty ${dirty ? "is-dirty" : ""}`}>{dirty ? "Unsaved changes" : "Current calculation is saved"}</p>
      {message && <p className="projection-save-message" role="status">{message}</p>}
      <div className="projection-saved-list">{rows.length ? rows.map(row => <article key={row.id}><div><strong>{row.name}</strong><span>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.created_at))}</span></div><div><button type="button" onClick={() => { const restored = normalizeProjectionState(row.payload); onLoad(restored, row.name); setName(row.name); }}><Upload size={14} /> Load</button>{row.created_by === user?.id && <button type="button" aria-label={`Delete ${row.name}`} disabled={busy} onClick={() => void remove(row.id)}><Trash2 size={14} /> Delete</button>}</div></article>) : <p>{user ? "No saved scenarios yet. Your first saved calculation will appear here." : <><LoaderCircle className="projection-spin" size={16} /> Checking access…</>}</p>}</div>
    </div>
  </section>;
}
