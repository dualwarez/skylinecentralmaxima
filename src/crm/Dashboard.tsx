import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AlertTriangle, BarChart3, Flame, Lock, RefreshCw, UserX, Users } from "lucide-react";
import { StageBadge } from "./LeadBadges";
import { isBlockExpired, unitStatus, type Unit } from "./units";
import { formatLakh } from "./partners";
import { memberStats } from "./TeamOverview";
import { roleShortLabels } from "./utils";
import type { LeadData } from "./useLeadData";
import {
  LEAD_SOURCES, LEAD_STAGES, OPEN_STAGES, SOURCE_LABELS, STAGE_LABELS, endOfToday, followUpBucket, relativeDay, staffName, startOfToday, toLocalInput,
  type Lead, type LeadStage,
} from "./leads";

type Props = {
  title: string;
  data: LeadData;
  units: Unit[];
  onOpen: (leadId: string) => void;
  onOpenUnit: (unitId: string) => void;
  onPerson: (userId: string) => void;
};

const DAY = 86_400_000;
const REACHED_VISIT: LeadStage[] = ["visited", "negotiation", "blocked", "sold"];

/** Site Head control room: today's numbers, funnel, team and what needs attention. */
export function Dashboard({ title, data, units, onOpen, onOpenUnit, onPerson }: Props) {
  const from = startOfToday().getTime();
  const to = endOfToday().getTime();
  // Numbers opened in the dialer today, to compare with the calls that got feedback.
  const [dialled, setDialled] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    void supabase.from("crm_call_sessions").select("caller_id").gte("started_at", new Date(from).toISOString()).limit(5000).then(({ data: rows }) => {
      const counts = new Map<string, number>();
      for (const row of rows ?? []) counts.set(row.caller_id, (counts.get(row.caller_id) ?? 0) + 1);
      setDialled(counts);
    });
  }, [from, data.recent]);
  const [bookings, setBookings] = useState<{ agreement_value: number; payment_received: number; booked_on: string }[]>([]);
  useEffect(() => { void supabase.from("crm_bookings").select("agreement_value, payment_received, booked_on").limit(5000).then(({ data: rows }) => setBookings(rows ?? [])); }, [data.leads]);
  const month = toLocalInput(new Date()).slice(0, 7);
  const monthBookings = bookings.filter(item => item.booked_on.startsWith(month));
  const sum = (rows: typeof bookings, key: "agreement_value" | "payment_received") => rows.reduce((total, row) => total + Number(row[key]), 0);
  const today = useMemo(() => {
    const isToday = (iso: string | null) => { if (!iso) return false; const at = new Date(iso).getTime(); return at >= from && at < to; };
    const calls = data.recent.filter(item => item.kind === "call" && isToday(item.created_at));
    const visits = data.visits.filter(visit => isToday(visit.checked_in_at ?? visit.scheduled_at) && visit.status !== "cancelled");
    return {
      leads: data.leads.filter(lead => isToday(lead.created_at)).length,
      calls: calls.length,
      connected: calls.filter(item => item.outcome === "connected" || item.outcome === "call_back").length,
      visitsArrived: visits.filter(visit => visit.status === "checked_in" || visit.status === "done").length,
      visitsBooked: visits.length,
      blocks: units.filter(unit => unitStatus(unit) === "blocked" && isToday(unit.blocked_at)).length,
      sales: units.filter(unit => unitStatus(unit) === "booked" && isToday(unit.booked_at)).length,
    };
  }, [data.recent, data.visits, data.leads, units, from, to]);

  const funnel = useMemo(() => LEAD_STAGES.map(stage => ({ stage, count: data.leads.filter(lead => lead.stage === stage).length })), [data.leads]);
  const maxFunnel = Math.max(1, ...funnel.map(item => item.count));

  const bySource = useMemo(() => LEAD_SOURCES.map(source => {
    const leads = data.leads.filter(lead => lead.source === source);
    return {
      source, total: leads.length,
      visited: leads.filter(lead => REACHED_VISIT.includes(lead.stage as LeadStage)).length,
      blocked: leads.filter(lead => lead.stage === "blocked").length,
      sold: leads.filter(lead => lead.stage === "sold").length,
      lost: leads.filter(lead => lead.stage === "lost").length,
    };
  }).filter(row => row.total > 0), [data.leads]);

  const team = useMemo(() => data.staff.filter(member => member.role && member.role !== "viewer").map(member => ({ member, stats: memberStats(member.id, data, units) })), [data, units]);

  const alerts = useMemo(() => {
    const open = data.leads.filter(lead => OPEN_STAGES.includes(lead.stage as LeadStage));
    const twoDays = Date.now() - 2 * DAY;
    return {
      overdue: open.filter(lead => followUpBucket(lead) === "overdue").sort((a, b) => (a.next_follow_up_at ?? "").localeCompare(b.next_follow_up_at ?? "")),
      hotIdle: open.filter(lead => lead.temperature === "hot" && (!lead.last_contacted_at || new Date(lead.last_contacted_at).getTime() < twoDays)),
      unassigned: open.filter(lead => !lead.owner_id && !lead.closing_manager_id),
      expiredBlocks: units.filter(unit => unitStatus(unit) === "blocked" && isBlockExpired(unit)),
      missedVisits: data.visits.filter(visit => visit.status === "scheduled" && new Date(visit.scheduled_at).getTime() < from),
      noFeedback: data.visits.filter(visit => visit.status === "checked_in" && visit.checked_in_at && Date.now() - new Date(visit.checked_in_at).getTime() > 3 * 3_600_000),
    };
  }, [data.leads, data.visits, units, from]);
  const leadName = (id: string) => data.leads.find(lead => lead.id === id)?.name ?? "Client";
  const alertCount = alerts.overdue.length + alerts.hotIdle.length + alerts.unassigned.length + alerts.expiredBlocks.length + alerts.missedVisits.length + alerts.noFeedback.length;

  function leadList(leads: Lead[], detail: (lead: Lead) => string) {
    return <ul className="crm-alert-list">{leads.slice(0, 8).map(lead => <li key={lead.id}><button className="crm-link-button" onClick={() => onOpen(lead.id)}>{lead.name}</button><small>{detail(lead)}</small></li>)}{leads.length > 8 && <li><small>and {leads.length - 8} more</small></li>}</ul>;
  }

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">{title}</p><h1>Site dashboard</h1><p>Today's numbers, the sales funnel, the team, and what needs your attention.</p></div>
      <button className="crm-icon-button" onClick={() => void data.reload()} title="Refresh"><RefreshCw size={18} /></button></section>
    {data.error && <div className="crm-empty">{data.error}</div>}
    <section className="crm-stats crm-stats-4" aria-label="Today">
      <article><span>New leads today</span><strong>{today.leads}</strong><small>{today.calls} calls · {today.connected} connected</small></article>
      <article className="is-available"><span>Site visits today</span><strong>{today.visitsArrived}</strong><small>of {today.visitsBooked} on the list</small></article>
      <article className="is-blocked"><span>Blocked today</span><strong>{today.blocks}</strong><small>{units.filter(unit => unitStatus(unit) === "blocked").length} blocked in total</small></article>
      <article className="is-booked"><span>Sold today</span><strong>{today.sales}</strong><small>{units.filter(unit => unitStatus(unit) === "booked").length} of {units.length} sold</small></article>
    </section>

    {bookings.length > 0 && <p className="dash-money">Booked so far <b>{formatLakh(sum(bookings, "agreement_value"))}</b> in {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}, received <b>{formatLakh(sum(bookings, "payment_received"))}</b>. This month <b>{formatLakh(sum(monthBookings, "agreement_value"))}</b>.</p>}

    <div className="crm-dash-grid">
      <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2><AlertTriangle size={20} /> Needs attention</h2><p>{alertCount ? `${alertCount} items` : "All clear"}</p></div></div>
        <div className="crm-alerts">
          {alerts.overdue.length > 0 && <article className="is-overdue"><h4>{alerts.overdue.length} follow-ups overdue</h4>{leadList(alerts.overdue, lead => `${relativeDay(lead.next_follow_up_at)} · ${staffName(data.staff, lead.owner_id ?? lead.closing_manager_id)}`)}</article>}
          {alerts.hotIdle.length > 0 && <article className="is-hot"><h4><Flame size={15} /> {alerts.hotIdle.length} hot clients not called in 2 days</h4>{leadList(alerts.hotIdle, lead => `last call ${relativeDay(lead.last_contacted_at)}`)}</article>}
          {alerts.expiredBlocks.length > 0 && <article className="is-blocked"><h4><Lock size={15} /> {alerts.expiredBlocks.length} blocks expired</h4><ul className="crm-alert-list">{alerts.expiredBlocks.slice(0, 8).map(unit => <li key={unit.id}><button className="crm-link-button" onClick={() => onOpenUnit(unit.id)}>{unit.tower} · {unit.unit_number}</button><small>{unit.customer_name ?? ""} · {staffName(data.staff, unit.blocked_by)}</small></li>)}</ul></article>}
          {alerts.noFeedback.length > 0 && <article><h4>{alerts.noFeedback.length} visits open for 3+ hours without feedback</h4><ul className="crm-alert-list">{alerts.noFeedback.map(visit => <li key={visit.id}><button className="crm-link-button" onClick={() => onOpen(visit.lead_id)}>{leadName(visit.lead_id)}</button><small>{staffName(data.staff, visit.closing_manager_id)}</small></li>)}</ul></article>}
          {alerts.missedVisits.length > 0 && <article><h4><UserX size={15} /> {alerts.missedVisits.length} past visits not marked</h4><ul className="crm-alert-list">{alerts.missedVisits.slice(0, 8).map(visit => <li key={visit.id}><button className="crm-link-button" onClick={() => onOpen(visit.lead_id)}>{leadName(visit.lead_id)}</button><small>{relativeDay(visit.scheduled_at)}</small></li>)}</ul></article>}
          {alerts.unassigned.length > 0 && <article><h4>{alerts.unassigned.length} clients with nobody assigned</h4>{leadList(alerts.unassigned, lead => SOURCE_LABELS[lead.source as keyof typeof SOURCE_LABELS] ?? lead.source)}</article>}
          {!alertCount && <p className="crm-history-note">Nothing needs attention right now.</p>}
        </div>
      </section>

      <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2><BarChart3 size={20} /> Sales funnel</h2><p>{data.leads.length} {data.leads.length === 1 ? "client" : "clients"} in the CRM</p></div></div>
        <div className="crm-funnel">{funnel.map(({ stage, count }) => <div key={stage} className="crm-funnel-row">
          <StageBadge stage={stage} /><div className="crm-funnel-bar"><span className={`is-${stage}`} style={{ width: `${(count / maxFunnel) * 100}%` }} /></div><b>{count}</b>
        </div>)}</div>
        {bySource.length > 0 && <table className="crm-mini-table">
          <thead><tr><th>Source</th><th>Clients</th><th>Visited+</th><th>Blocked</th><th>Sold</th><th>Lost</th></tr></thead>
          <tbody>{bySource.map(row => <tr key={row.source}><th scope="row">{SOURCE_LABELS[row.source]}</th><td>{row.total}</td><td>{row.visited}</td><td>{row.blocked}</td><td>{row.sold}</td><td>{row.lost}</td></tr>)}</tbody>
        </table>}
      </section>
    </div>

    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2><Users size={20} /> Team</h2><p>Tap a name for full details. Visits and sales are for the last 30 days.</p></div></div>
      {!team.length ? <div className="crm-empty">No team logins yet. Add them in Team.</div> : <table className="crm-mini-table crm-team-table">
        <thead><tr><th>Name</th><th>Designation</th><th>Numbers opened today</th><th>Calls today</th><th>Calls 7 days</th><th>Open clients</th><th>Overdue</th><th>Visits done</th><th>Sold</th></tr></thead>
        <tbody>{team.map(row => <tr key={row.member.id}><th scope="row"><button className="crm-link-button" onClick={() => onPerson(row.member.id)}>{row.member.username}</button></th><td>{row.member.role ? roleShortLabels[row.member.role] : "—"}</td><td>{dialled.get(row.member.id) ?? 0}</td><td>{row.stats.callsToday}</td><td>{row.stats.callsWeek}</td><td>{row.stats.open.length}</td><td className={row.stats.overdue.length ? "is-overdue" : ""}>{row.stats.overdue.length}</td><td>{row.stats.visitsDone}</td><td>{row.stats.sold}</td></tr>)}</tbody>
      </table>}
    </section>
    <p className="crm-inventory-note">Stages: {LEAD_STAGES.map(stage => STAGE_LABELS[stage]).join(" → ")}.</p>
  </div>;
}
