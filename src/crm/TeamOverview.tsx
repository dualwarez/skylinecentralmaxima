import { useCallback, useEffect, useMemo, useState } from "react";
import { Phone, RefreshCw, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { StageBadge, TempBadge } from "./LeadBadges";
import { unitStatus, type Unit } from "./units";
import { roleShortLabels, type CrmRole } from "./utils";
import type { LeadData } from "./useLeadData";
import { ACTIVITY_LABELS, OPEN_STAGES, OUTCOME_LABELS, followUpBucket, formatPhone, label, relativeDay, startOfToday, type LeadStage } from "./leads";

export type TeamMember = Database["public"]["Functions"]["crm_team_details"]["Returns"][number];
const DAY = 86_400_000;

/** One person's numbers. `clients` are the ones they own or close. */
export function memberStats(id: string, data: Pick<LeadData, "leads" | "visits" | "recent">, units: Unit[], now = Date.now()) {
  const today = startOfToday().getTime();
  const since = (iso: string | null, from: number) => !!iso && new Date(iso).getTime() >= from;
  const work = data.recent.filter(item => item.created_by === id);
  const calls = work.filter(item => item.kind === "call");
  const clients = data.leads.filter(lead => lead.owner_id === id || lead.closing_manager_id === id);
  const open = clients.filter(lead => OPEN_STAGES.includes(lead.stage as LeadStage));
  return {
    work, clients, open,
    callsToday: calls.filter(item => since(item.created_at, today)).length,
    callsWeek: calls.filter(item => since(item.created_at, now - 7 * DAY)).length,
    callsMonth: calls.length,
    hot: open.filter(lead => lead.temperature === "hot"),
    overdue: open.filter(lead => followUpBucket(lead) === "overdue"),
    visitsBooked: data.visits.filter(visit => visit.created_by === id && since(visit.created_at, now - 30 * DAY)).length,
    visitsDone: data.visits.filter(visit => visit.closing_manager_id === id && visit.status === "done" && since(visit.scheduled_at, now - 30 * DAY)).length,
    blocked: units.filter(unit => unitStatus(unit) === "blocked" && unit.blocked_by === id).length,
    sold: units.filter(unit => unitStatus(unit) === "booked" && unit.booked_by === id && since(unit.booked_at, now - 30 * DAY)).length,
    lastWork: work.reduce<string | null>((last, item) => !last || item.created_at > last ? item.created_at : last, null),
  };
}

export function useTeamDetails(enabled: boolean) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase.rpc("crm_team_details");
    setError(loadError?.message ?? "");
    if (data) setMembers(data);
  }, []);
  useEffect(() => { if (enabled) void load(); }, [enabled, load]);
  return { members, error, load };
}

type Props = { data: LeadData; units: Unit[]; team: ReturnType<typeof useTeamDetails>; onPerson: (id: string) => void };

/** Site Head: every employee, what they did, and what is waiting on them. */
export function TeamOverview({ data, units, team, onPerson }: Props) {
  const [role, setRole] = useState("all");
  const [search, setSearch] = useState("");
  const rows = useMemo(() => team.members.map(member => ({ member, stats: memberStats(member.id, data, units) })), [team.members, data, units]);
  const roles = [...new Set(team.members.map(member => member.role))].filter((item): item is string => !!item);
  const query = search.trim().toLowerCase();
  const shown = rows.filter(({ member }) => (role === "all" || member.role === role)
    && (!query || [member.full_name, member.username, member.mobile].some(text => text?.toLowerCase().includes(query))));
  const active = rows.filter(row => row.member.active);
  const today = startOfToday().toISOString();

  return <div className="crm-content">
    <section className="crm-welcome"><div><h1>Team</h1><p>Tap a name to see their clients, follow-ups and latest work.</p></div>
      <button className="crm-icon-button" onClick={() => { void team.load(); void data.reload(); }} title="Refresh"><RefreshCw size={18} /></button></section>
    {(team.error || data.error) && <p className="crm-form-error" role="alert">{team.error || data.error}</p>}
    <section className="crm-stats crm-stats-4" aria-label="Team today">
      <article><span>Employees</span><strong>{active.length}</strong><small>{rows.length - active.length} switched off</small></article>
      <article className="is-available"><span>Worked today</span><strong>{active.filter(row => row.stats.lastWork && row.stats.lastWork >= today).length}</strong><small>Saved a call, visit or note</small></article>
      <article className="is-blocked"><span>Calls today</span><strong>{active.reduce((sum, row) => sum + row.stats.callsToday, 0)}</strong><small>With feedback saved</small></article>
      <article className="is-overdue"><span>People with late follow-ups</span><strong>{active.filter(row => row.stats.overdue.length > 0).length}</strong><small>Tap them to see which</small></article>
    </section>
    <section className="crm-inventory">
      <div className="crm-filters">
        <select className="crm-filter-select" value={role} onChange={event => setRole(event.target.value)} aria-label="Designation"><option value="all">All designations</option>{roles.map(item => <option key={item} value={item}>{roleShortLabels[item as CrmRole] ?? item}</option>)}</select>
        <label className="crm-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, user ID or mobile" aria-label="Search team" /></label>
      </div>
      {!shown.length ? <p className="cp-empty">{rows.length ? "Nobody matches." : "No employees to show yet."}</p> : <ul className="people">{shown.map(({ member, stats }) => <li key={member.id} className={member.active ? "" : "is-off"}>
        <button onClick={() => onPerson(member.id)}>
          <span className="people-name"><strong>{member.full_name || member.username}</strong><small>{roleShortLabels[member.role as CrmRole] ?? "No designation"}{member.active ? "" : " · switched off"}</small></span>
          <span><b>{stats.callsToday}</b> calls today</span>
          <span><b>{stats.open.length}</b> open clients</span>
          <span className={stats.overdue.length ? "is-late" : ""}><b>{stats.overdue.length}</b> late</span>
          <span><b>{stats.sold}</b> sold in 30 days</span>
          <small className="people-last">{stats.lastWork ? `Last work ${relativeDay(stats.lastWork)}` : "No work in 30 days"}</small>
        </button></li>)}</ul>}
    </section>
  </div>;
}

/** One employee in full. */
export function PersonSheet({ member, data, units, onOpen, onClose }: { member: TeamMember; data: LeadData; units: Unit[]; onOpen: (leadId: string) => void; onClose: () => void }) {
  const stats = useMemo(() => memberStats(member.id, data, units), [member.id, data, units]);
  const names = useMemo(() => new Map(data.leads.map(lead => [lead.id, lead.name])), [data.leads]);
  const [tab, setTab] = useState<"late" | "hot" | "clients" | "work">(stats.overdue.length ? "late" : stats.hot.length ? "hot" : "clients");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const name = member.full_name || member.username;
  const facts: [string, number][] = [["Calls today", stats.callsToday], ["Calls in 7 days", stats.callsWeek], ["Calls in 30 days", stats.callsMonth], ["Visits booked", stats.visitsBooked], ["Visits finished", stats.visitsDone], ["Units blocked", stats.blocked], ["Units sold", stats.sold],
    ...(member.role === "sourcing_manager" ? [["Partners", member.partners], ["Partner numbers", member.partner_numbers]] as [string, number][] : [])];
  const list = tab === "late" ? stats.overdue : tab === "hot" ? stats.hot : stats.open;
  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="crm-booking-modal person" role="dialog" aria-modal="true" aria-label={name}>
      <button className="crm-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <h2>{name}</h2>
      <p className="person-sub">{roleShortLabels[member.role as CrmRole] ?? "No designation"} · user ID {member.username}{member.active ? "" : " · switched off"}</p>
      {member.mobile && <a className="crm-secondary-button" href={`tel:+91${member.mobile}`}><Phone size={15} /> {formatPhone(member.mobile)}</a>}
      <p className="person-sub">Last sign-in {member.last_sign_in_at ? relativeDay(member.last_sign_in_at) : "never"} · last work {stats.lastWork ? relativeDay(stats.lastWork) : "none in 30 days"} · joined {new Date(member.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
      <dl className="person-facts">{facts.map(([text, value]) => <div key={text}><dt>{text}</dt><dd>{value}</dd></div>)}</dl>
      <p className="person-sub">Visits and sales are for the last 30 days.</p>
      <div className="faq-topics">{([["late", `Late (${stats.overdue.length})`], ["hot", `Hot (${stats.hot.length})`], ["clients", `Open clients (${stats.open.length})`], ["work", "Latest work"]] as const).map(([key, text]) => <button key={key} type="button" className={tab === key ? "is-active" : ""} onClick={() => setTab(key)}>{text}</button>)}</div>
      {tab === "work" ? (!stats.work.length ? <p className="crm-history-note">Nothing saved in the last 30 days.</p> : <ul className="person-list">{stats.work.slice(0, 40).map(item => <li key={item.id}><div><button className="crm-link-button" onClick={() => onOpen(item.lead_id)}>{names.get(item.lead_id) ?? "Client"}</button><small>{label(ACTIVITY_LABELS, item.kind)}{item.outcome ? `: ${label(OUTCOME_LABELS, item.outcome)}` : ""}{item.notes ? ` · ${item.notes}` : ""}</small></div><time>{relativeDay(item.created_at)}</time></li>)}</ul>)
        : !list.length ? <p className="crm-history-note">{tab === "late" ? "No late follow-ups." : tab === "hot" ? "No hot clients." : "No open clients."}</p>
        : <ul className="person-list">{list.slice(0, 60).map(lead => <li key={lead.id}><div><button className="crm-link-button" onClick={() => onOpen(lead.id)}>{lead.name}</button><span className="crm-queue-meta"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} /></span></div><time>{lead.next_follow_up_at ? relativeDay(lead.next_follow_up_at) : "No follow-up"}</time></li>)}</ul>}
    </section></div>;
}
