import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, LoaderCircle, Lock, RefreshCw, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ComingClients } from "./ComingClients";
import { StageBadge, TempBadge } from "./LeadBadges";
import { formatDate, isBlockExpired, unitStatus, type Unit } from "./units";
import type { LeadData } from "./useLeadData";
import {
  LOST_REASONS, OPEN_STAGES, addActivity, endOfToday, followUpBucket, fromLocalInput, relativeDay, startOfToday, toLocalInput,
  type Lead, type LeadStage, type SiteVisit,
} from "./leads";

type Props = {
  data: LeadData;
  units: Unit[];
  userId: string | undefined;
  onOpen: (leadId: string) => void;
  onOpenUnit: (unitId: string) => void;
  onMessage: (message: string) => void;
};

/** Closing Manager home: clients at site now, today's visits, my blocks and follow-ups. */
export function MyDay({ data, units, userId, onOpen, onOpenUnit, onMessage }: Props) {
  const [finishing, setFinishing] = useState<string | null>(null);
  const from = startOfToday().getTime();
  const to = endOfToday().getTime();
  const mineToday = useMemo(() => data.visits.filter(visit => visit.closing_manager_id === userId && visit.status !== "cancelled" && (() => { const at = new Date(visit.checked_in_at ?? visit.scheduled_at).getTime(); return at >= from && at < to; })()), [data.visits, userId, from, to]);
  const atSite = mineToday.filter(visit => visit.status === "checked_in");
  const coming = mineToday.filter(visit => visit.status === "scheduled");
  const myBlocks = units.filter(unit => unitStatus(unit) === "blocked" && unit.blocked_by === userId);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const soldThisMonth = units.filter(unit => unitStatus(unit) === "booked" && unit.booked_by === userId && unit.booked_at && new Date(unit.booked_at).getTime() >= monthStart).length;
  const myClients = useMemo(() => data.leads
    .filter(lead => lead.closing_manager_id === userId && OPEN_STAGES.includes(lead.stage as LeadStage))
    .sort((a, b) => (a.next_follow_up_at ?? "9").localeCompare(b.next_follow_up_at ?? "9")), [data.leads, userId]);
  const leadOf = (visit: SiteVisit) => data.leads.find(lead => lead.id === visit.lead_id);

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">MY DAY</p><h1>My day</h1><p>Hot clients first, then today's visits. Finish each visit with feedback.</p></div>
      <button className="crm-icon-button" onClick={() => void data.reload()} title="Refresh"><RefreshCw size={18} /></button></section>
    <section className="crm-stats crm-stats-4">
      <article className="is-available"><span>At site now</span><strong>{atSite.length}</strong><small>{coming.length} more coming today</small></article>
      <article className="is-blocked"><span>My blocks</span><strong>{myBlocks.length}</strong><small>{myBlocks.filter(isBlockExpired).length} expired</small></article>
      <article className="is-booked"><span>Sold this month</span><strong>{soldThisMonth}</strong><small>By you</small></article>
      <article><span>My open clients</span><strong>{myClients.length}</strong><small>{myClients.filter(lead => followUpBucket(lead) === "overdue").length} overdue follow-ups</small></article>
    </section>
    {data.error && <div className="crm-empty">{data.error}</div>}

    <ComingClients version={data.leads} onOpen={onOpen} onTaken={async message => { await data.reload(); onMessage(message); }} />

    <div className="crm-queue-grid">
      <section className="crm-queue-section is-today">
        <header><UserRound size={17} /><h3>At site with you</h3><span>{atSite.length}</span></header>
        {!atSite.length ? <p className="crm-history-note">Reception will check clients in to you.</p> : <ul>{atSite.map(visit => { const lead = leadOf(visit); if (!lead) return null; return <li key={visit.id} className="crm-queue-row is-today crm-visit-card">
          <button className="crm-queue-main" onClick={() => onOpen(lead.id)}><strong>{lead.name}</strong><span className="crm-queue-meta"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} /><small>{lead.requirement.join(", ")}</small>{lead.budget && <small>· {lead.budget}</small>}</span></button>
          <span className="crm-queue-due">Since {relativeDay(visit.checked_in_at)}</span>
          {finishing === visit.id
            ? <FinishVisit lead={lead} visit={visit} userId={userId} onDone={async message => { setFinishing(null); await data.reload(); onMessage(message); }} onCancel={() => setFinishing(null)} />
            : <button className="crm-primary-button" onClick={() => setFinishing(visit.id)}><CheckCircle2 size={16} /> Finish visit</button>}
        </li>; })}</ul>}
      </section>

      <section className="crm-queue-section is-upcoming">
        <header><CalendarClock size={17} /><h3>Coming today</h3><span>{coming.length}</span></header>
        {!coming.length ? <p className="crm-history-note">No more visits booked for you today.</p> : <ul>{coming.map(visit => { const lead = leadOf(visit); return <li key={visit.id} className="crm-queue-row is-upcoming">
          <button className="crm-queue-main" onClick={() => lead && onOpen(lead.id)}><strong>{lead?.name ?? "Client"}</strong>{lead && <span className="crm-queue-meta"><StageBadge stage={lead.stage} /><small>{lead.requirement.join(", ")}</small></span>}</button>
          <span className="crm-queue-due">{relativeDay(visit.scheduled_at)}</span>
        </li>; })}</ul>}
      </section>

      <section className="crm-queue-section is-blocks">
        <header><Lock size={17} /><h3>My blocked units</h3><span>{myBlocks.length}</span></header>
        {!myBlocks.length ? <p className="crm-history-note">No units blocked by you.</p> : <ul>{myBlocks.map(unit => { const expired = isBlockExpired(unit); return <li key={unit.id} className={`crm-queue-row ${expired ? "is-overdue" : "is-blocks"}`}>
          <button className="crm-queue-main" onClick={() => onOpenUnit(unit.id)}><strong>{unit.tower} · {unit.unit_number}</strong><span className="crm-queue-meta"><small>{unit.unit_type}</small><small>· {unit.customer_name ?? "No client name"}</small></span></button>
          <span className="crm-queue-due">{unit.block_until ? `${expired ? "Expired" : "Until"} ${formatDate(unit.block_until)}` : "No end date"}</span>
        </li>; })}</ul>}
      </section>

      <section className="crm-queue-section is-fresh">
        <header><UserRound size={17} /><h3>My clients</h3><span>{myClients.length}</span></header>
        {!myClients.length ? <p className="crm-history-note">Clients checked in to you will stay here until sold or lost.</p> : <ul>{myClients.slice(0, 60).map(lead => <li key={lead.id} className={`crm-queue-row is-${followUpBucket(lead) === "overdue" ? "overdue" : "fresh"}`}>
          <button className="crm-queue-main" onClick={() => onOpen(lead.id)}><strong>{lead.name}</strong><span className="crm-queue-meta"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} /></span></button>
          <span className="crm-queue-due">{lead.next_follow_up_at ? relativeDay(lead.next_follow_up_at) : "No follow-up set"}</span>
        </li>)}</ul>}
      </section>
    </div>
  </div>;
}

function FinishVisit({ lead, visit, userId, onDone, onCancel }: { lead: Lead; visit: SiteVisit; userId: string | undefined; onDone: (message: string) => Promise<void>; onCancel: () => void }) {
  const next = new Date();
  next.setDate(next.getDate() + 2);
  next.setHours(11, 0, 0, 0);
  const [result, setResult] = useState<"negotiation" | "follow_up" | "lost">("follow_up");
  const [feedback, setFeedback] = useState("");
  const [followUp, setFollowUp] = useState(toLocalInput(next));
  const [reason, setReason] = useState(LOST_REASONS[0]!);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!userId) return;
    if (!feedback.trim()) { setError("Write a line on how the visit went."); return; }
    setBusy(true);
    setError("");
    const stage: LeadStage = result === "lost" ? "lost" : result === "negotiation" ? "negotiation" : (["new", "contacted", "interested", "visit_scheduled"].includes(lead.stage) ? "visited" : lead.stage as LeadStage);
    const nextAt = result === "lost" ? null : fromLocalInput(followUp);
    const visitRes = await supabase.from("crm_site_visits").update({ status: "done", feedback: feedback.trim() }).eq("id", visit.id);
    const leadRes = visitRes.error ? visitRes : await supabase.from("crm_leads").update({ stage, next_follow_up_at: nextAt, lost_reason: result === "lost" ? reason : null }).eq("id", lead.id);
    if (leadRes.error) { setBusy(false); setError(leadRes.error.message); return; }
    try {
      await addActivity({ lead_id: lead.id, kind: "visit", notes: `Visit feedback: ${feedback.trim()}`, next_follow_up_at: nextAt }, userId);
      if (stage !== lead.stage) await addActivity({ lead_id: lead.id, kind: "stage", stage_to: stage }, userId);
    } catch { /* best effort */ }
    setBusy(false);
    await onDone(`Visit finished for ${lead.name}.`);
  }

  return <div className="crm-finish-visit">
    <div className="crm-segmented">{([["negotiation", "Negotiating"], ["follow_up", "Will think / follow up"], ["lost", "Not interested"]] as const).map(([value, text]) => <button key={value} className={result === value ? "is-active" : ""} onClick={() => setResult(value)}>{text}</button>)}</div>
    <textarea rows={2} maxLength={1000} value={feedback} onChange={event => setFeedback(event.target.value)} placeholder="How did the visit go? Units liked, price discussed, objections…" />
    {result === "lost" ? <select value={reason} onChange={event => setReason(event.target.value)}>{LOST_REASONS.map(item => <option key={item}>{item}</option>)}</select>
      : <label className="crm-inline-label">Next follow-up <input type="datetime-local" value={followUp} min={toLocalInput(new Date())} onChange={event => setFollowUp(event.target.value)} /></label>}
    {error && <p className="crm-form-error">{error}</p>}
    <div className="crm-row-actions"><button className="crm-secondary-button" onClick={onCancel} disabled={busy}>Cancel</button><button className="crm-primary-button" onClick={() => void save()} disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={16} /> : <CheckCircle2 size={16} />} Save feedback</button></div>
  </div>;
}
