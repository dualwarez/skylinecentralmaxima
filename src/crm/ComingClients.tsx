import { useCallback, useEffect, useState } from "react";
import { Flame, LoaderCircle, Phone, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { StageBadge, TempBadge } from "./LeadBadges";
import { SOURCE_LABELS, formatPhone, label, relativeDay } from "./leads";

export type ComingClient = Database["public"]["Functions"]["crm_closing_clients"]["Returns"][number];

/** Hot clients and fixed visits on their way to a Closing Manager, with what the caller learnt. */
export function ComingClients({ version, onOpen, onTaken }: { version: unknown; onOpen: (leadId: string) => void; onTaken: (message: string) => Promise<void> }) {
  const [clients, setClients] = useState<ComingClient[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase.rpc("crm_closing_clients");
    if (loadError) setError(loadError.message); else setClients(data ?? []);
  }, []);
  // Reads again after every change on screen, each minute, and when the tab comes back.
  useEffect(() => { void load(); }, [load, version]);
  useEffect(() => {
    const check = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [load]);

  async function take(client: ComingClient) {
    setBusy(client.lead_id); setError("");
    const { error: takeError } = await supabase.rpc("crm_take_client", { _lead_id: client.lead_id });
    setBusy("");
    if (takeError) { setError(takeError.message); void load(); return; }
    await onTaken(`${client.name} is now your client.`);
  }

  return <section className="coming" aria-label="Hot clients coming to you">
    <header><h2><Flame size={20} /> Hot clients and visits</h2><p>{clients?.length ? "Read this before you meet or call the client." : ""}</p></header>
    {error && <p className="crm-form-error" role="alert">{error}</p>}
    {!clients ? !error && <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p>
      : !clients.length ? <p className="crm-history-note">When a caller marks a client hot or fixes a site visit, the details show here.</p>
      : <ul>{clients.map(client => <li key={client.lead_id} className={client.temperature === "hot" ? "is-hot" : ""}>
        <div className="coming-top"><strong>{client.name}</strong><span className="crm-queue-meta"><TempBadge temperature={client.temperature} /><StageBadge stage={client.stage} /></span></div>
        {client.visit_at && <p className="coming-visit">Visit {relativeDay(client.visit_at)}{client.visit_code ? ` · code ${client.visit_code}` : ""}</p>}
        <dl>
          <div><dt>Wants</dt><dd>{client.requirement?.join(", ") || "Not asked yet"}</dd></div>
          <div><dt>Budget</dt><dd>{client.budget || "Not asked yet"}</dd></div>
          <div><dt>Lives in</dt><dd>{client.location || "Not asked yet"}</dd></div>
          <div><dt>Came from</dt><dd>{label(SOURCE_LABELS, client.source)}</dd></div>
          <div><dt>Handled by</dt><dd>{client.caller ?? "Nobody yet"}{client.last_call_at ? `, last call ${relativeDay(client.last_call_at)}` : ""}</dd></div>
          {!client.mine && client.closing_manager && <div><dt>Closing manager</dt><dd>{client.closing_manager}</dd></div>}
        </dl>
        {client.last_remark && <blockquote>{client.last_remark}</blockquote>}
        <div className="coming-actions">{client.closing_manager_id ? <>
          {!client.phone.includes("*") && <a className="crm-primary-button" href={`tel:+91${client.phone}`}><Phone size={16} /> {formatPhone(client.phone)}</a>}
          <button className="crm-secondary-button" onClick={() => onOpen(client.lead_id)}>Open client</button></>
          : <><button className="crm-primary-button" disabled={!!busy} onClick={() => void take(client)}>{busy === client.lead_id ? <LoaderCircle className="crm-spin" size={16} /> : <UserPlus size={16} />} Take this client</button><small>{formatPhone(client.phone)}. The full number opens once you take them.</small></>}</div>
      </li>)}</ul>}
  </section>;
}
