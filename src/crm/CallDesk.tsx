import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BellRing, CircleHelp, Clock, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import { CallBox } from "./CallBox";
import { HelpSheet } from "./ProjectHelp";
import { StageBadge, TempBadge } from "./LeadBadges";
import { SOURCE_LABELS, callQueue, callsOf, label, relativeDay, startOfToday, type Lead } from "./leads";
import { hidesPartner, type CrmRole } from "./utils";
import type { LeadData } from "./useLeadData";
import type { useFollowUpAlerts } from "./followUpAlerts";

type Props = {
  data: LeadData;
  role: CrmRole | null;
  userId: string | undefined;
  alerts: ReturnType<typeof useFollowUpAlerts>;
  onOpen: (leadId: string) => void;
  onAdd: () => void;
  onMessage: (text: string) => void;
};

const REFRESH_MS = 120_000;

/** Tele Caller and Sourcing Manager calling: one client on screen, feedback before the next. */
export function CallDesk({ data, role, userId, alerts, onOpen, onAdd, onMessage }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [poolEmpty, setPoolEmpty] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const claimed = useRef(false);
  const { reload, activeCall } = data;
  const mine = useMemo(() => callsOf(data.leads, userId, role), [data.leads, userId, role]);
  const queue = useMemo(() => callQueue(mine, alerts.now), [mine, alerts.now]);
  const activeLead = activeCall ? data.leads.find(lead => lead.id === activeCall.lead_id) ?? null : null;
  const pickedLead = picked ? data.leads.find(lead => lead.id === picked) ?? null : null;
  const current = activeLead ?? pickedLead ?? queue.next[0] ?? null;
  const waiting = queue.next.filter(lead => lead.id !== current?.id);
  const isCaller = role === "tele_caller";

  const today = useMemo(() => {
    const from = startOfToday().getTime();
    const calls = data.recent.filter(item => item.kind === "call" && item.created_by === userId && new Date(item.created_at).getTime() >= from);
    return { calls: calls.length, spoke: calls.filter(item => item.outcome === "connected" || item.outcome === "call_back").length, hot: calls.filter(item => item.temperature === "hot").length };
  }, [data.recent, userId]);

  const claim = useCallback(async () => {
    setClaiming(true);
    const { data: id, error } = await supabase.rpc("crm_claim_next");
    if (error) onMessage(error.message);
    else if (id) { await reload(); setPicked(id); }
    setPoolEmpty(!id);
    setClaiming(false);
  }, [onMessage, reload]);

  // Nothing left to call: take the next new number that nobody handles.
  useEffect(() => {
    if (!isCaller || data.loading || current) { claimed.current = false; return; }
    if (claimed.current) return;
    claimed.current = true;
    void claim();
  }, [isCaller, data.loading, current, claim]);
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") { claimed.current = false; void reload(); } }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  function listRow(lead: Lead) {
    return <li key={lead.id}><button onClick={() => { setPicked(lead.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} disabled={!!activeLead}>
      <strong>{lead.name}</strong><span><TempBadge temperature={lead.temperature} />{!lead.last_contacted_at && <i className="call-new">New</i>}</span>
      <small>{lead.last_contacted_at ? relativeDay(lead.next_follow_up_at) : `Added ${relativeDay(lead.created_at)}`}</small></button></li>;
  }

  const late = queue.due.length;
  return <div className="crm-content call-desk">
    <header className="call-top"><h1>{late ? `${late} follow-up${late === 1 ? " is" : "s are"} due` : current ? "Next call" : "All calls done"}</h1>
      <div>{alerts.canAsk && <button className="crm-secondary-button" onClick={alerts.ask}><BellRing size={16} /> Turn on alerts</button>}
        <button className="crm-icon-button" onClick={() => void reload()} title="Refresh" aria-label="Refresh"><RefreshCw size={17} /></button>
        <button className="crm-secondary-button" onClick={onAdd}><Plus size={16} /> Add client</button></div></header>
    <dl className="call-tally"><div><dt>Calls today</dt><dd>{today.calls}</dd></div><div><dt>Spoke to</dt><dd>{today.spoke}</dd></div><div><dt>Hot today</dt><dd>{today.hot}</dd></div><div className={late ? "is-late" : ""}><dt>Due now</dt><dd>{late}</dd></div><div><dt>New</dt><dd>{queue.fresh.length}</dd></div></dl>
    {data.error && <div className="crm-empty">{data.error}</div>}
    {helpOpen && <HelpSheet role={role} onClose={() => setHelpOpen(false)} />}
    <div className="call-layout">
      <div>
        {data.loading || (claiming && !current) ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Finding your next client…</p>
          : current ? <SpotlightCard theme="light" spotlightColor="#b58a45" className="call-card" key={current.id}>
            <div className="call-who"><div className="crm-lead-badges"><StageBadge stage={current.stage} /><TempBadge temperature={current.temperature} />{!current.last_contacted_at && <i className="call-new">First call</i>}</div>
              <h2>{current.name}</h2>
              <p>{[current.requirement.join(", "), current.budget, current.location].filter(Boolean).join(" · ") || "Requirement not asked yet"}</p>
              <p className="call-from">{[hidesPartner(role) ? null : label(SOURCE_LABELS, current.source), hidesPartner(role) ? null : current.source_detail, current.last_contacted_at ? `last call ${relativeDay(current.last_contacted_at)}` : `added ${relativeDay(current.created_at)}`].filter(Boolean).join(" · ")}</p>
              {current.notes && <blockquote>{current.notes}</blockquote>}
              <button className="crm-link-button" onClick={() => onOpen(current.id)}>See full history</button></div>
            <button className="call-help" onClick={() => setHelpOpen(true)}><CircleHelp size={18} /> Client asked something? Search project help</button>
            <CallBox lead={current} activeCall={activeCall} otherName={null} onDialled={reload} onSaved={async text => { setPicked(null); await reload(); onMessage(text); }} />
          </SpotlightCard>
          : <div className="call-empty"><h2>No client is waiting</h2><p>{poolEmpty || !isCaller ? "New numbers from partners and the team show up here by themselves." : "Checking for new numbers."}{queue.later[0] ? ` Your next follow-up is ${queue.later[0].name}, ${relativeDay(queue.later[0].next_follow_up_at)}.` : ""}</p>
            {isCaller && <button className="crm-primary-button" onClick={() => void claim()} disabled={claiming}>Check for new numbers</button>}</div>}
        {activeCall && !activeLead && !data.loading && <p className="crm-form-error">An earlier call has no feedback yet, but its client is not on your list. Refresh the page.</p>}
      </div>
      <aside className="call-lists">
        <section><h3>After this <b>{waiting.length}</b></h3>{waiting.length ? <ul>{waiting.slice(0, 30).map(listRow)}</ul> : <p>Nobody else is waiting.</p>}</section>
        <section><h3><Clock size={15} /> Coming follow-ups <b>{queue.later.length}</b></h3>{queue.later.length ? <ul>{queue.later.slice(0, 20).map(listRow)}</ul> : <p>None planned.</p>}</section>
      </aside>
    </div>
  </div>;
}
