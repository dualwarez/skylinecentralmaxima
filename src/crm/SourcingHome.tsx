import { useCallback, useEffect, useMemo, useState } from "react";
import { AlarmClock, CalendarClock, Flame, Handshake, IndianRupee, KeyRound, LoaderCircle, RefreshCw, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PartnerCallLog } from "./PartnerCallLog";
import { StageBadge, TempBadge } from "./LeadBadges";
import { OPEN_STAGES, endOfToday, formatPhone, relativeDay, startOfToday, type LeadStage } from "./leads";
import { RELEASE_SHARE, formatLakh, tagDaysLeft, type Booking, type Partner } from "./partners";
import type { LeadData } from "./useLeadData";

type Submission = { cp_id: string; status: string; created_at: string };
type Props = { data: LeadData; userId: string | undefined; showAll: boolean; onOpen: (leadId: string) => void; onPartners: () => void };

const DAY = 86_400_000;
const QUIET_DAYS = 14;
const EXPIRY_DAYS = 7;

/** Partners with a login who shared no number recently, quietest first. */
export function quietPartners(partners: Pick<Partner, "id" | "user_id" | "status" | "created_at">[], submissions: Submission[], now = Date.now()) {
  const last = new Map<string, number>();
  for (const row of submissions) last.set(row.cp_id, Math.max(last.get(row.cp_id) ?? 0, new Date(row.created_at).getTime()));
  return partners
    .filter(partner => partner.user_id && partner.status === "active")
    .map(partner => ({ id: partner.id, last: last.get(partner.id) ?? null, since: last.get(partner.id) ?? new Date(partner.created_at).getTime() }))
    .filter(row => now - row.since > QUIET_DAYS * DAY)
    .sort((a, b) => a.since - b.since);
}

/** Sourcing Manager home: my partners, their clients' visits, and what needs a call. */
export function SourcingHome({ data, userId, showAll, onOpen, onPartners }: Props) {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [partnerRes, subRes, bookingRes] = await Promise.all([
      supabase.from("crm_channel_partners").select("*").order("firm_name").limit(2000),
      supabase.from("crm_cp_submissions").select("cp_id, status, created_at").order("created_at", { ascending: false }).limit(50000),
      supabase.from("crm_bookings").select("*").order("booked_on", { ascending: false }).limit(5000),
    ]);
    setError((partnerRes.error ?? subRes.error ?? bookingRes.error)?.message ?? "");
    setPartners((partnerRes.data ?? []).filter(partner => showAll || partner.sourcing_manager_id === userId));
    setSubmissions(subRes.data ?? []);
    setBookings(bookingRes.data ?? []);
    setLoading(false);
  }, [showAll, userId]);
  useEffect(() => { void load(); }, [load]);

  const view = useMemo(() => {
    const byId = new Map(partners.map(partner => [partner.id, partner]));
    const from = startOfToday().getTime();
    const to = endOfToday().getTime();
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const leads = data.leads.filter(lead => lead.cp_id && byId.has(lead.cp_id));
    const leadById = new Map(leads.map(lead => [lead.id, lead]));
    const mySubs = submissions.filter(row => byId.has(row.cp_id));
    const myBookings = bookings.filter(booking => booking.cp_id && byId.has(booking.cp_id));
    const monthBookings = myBookings.filter(booking => new Date(booking.booked_on).getTime() >= monthStart);
    const visits = data.visits.filter(visit => leadById.has(visit.lead_id) && visit.status !== "cancelled" && visit.status !== "no_show");
    return {
      byId, leadById, leads,
      numbersMonth: mySubs.filter(row => new Date(row.created_at).getTime() >= monthStart).length,
      numbersToday: mySubs.filter(row => new Date(row.created_at).getTime() >= from).length,
      visitsToday: visits.filter(visit => { const at = new Date(visit.checked_in_at ?? visit.scheduled_at).getTime(); return at >= from && at < to; }),
      visitsNext: visits.filter(visit => visit.status === "scheduled" && new Date(visit.scheduled_at).getTime() >= to).slice(0, 20),
      monthBookings: monthBookings.length,
      monthValue: monthBookings.reduce((sum, booking) => sum + Number(booking.agreement_value), 0),
      ready: myBookings.filter(booking => booking.brokerage_status !== "released" && Number(booking.agreement_value) > 0 && Number(booking.payment_received) >= Number(booking.agreement_value) * RELEASE_SHARE),
      expiring: leads.filter(lead => { const days = tagDaysLeft(lead.cp_tag_until); return OPEN_STAGES.includes(lead.stage as LeadStage) && days !== null && days > 0 && days <= EXPIRY_DAYS; }).sort((a, b) => (a.cp_tag_until ?? "").localeCompare(b.cp_tag_until ?? "")),
      hot: leads.filter(lead => lead.temperature === "hot" && OPEN_STAGES.includes(lead.stage as LeadStage)).sort((a, b) => (b.last_contacted_at ?? "").localeCompare(a.last_contacted_at ?? "")),
      noLogin: partners.filter(partner => !partner.user_id),
      quiet: quietPartners(partners, mySubs),
    };
  }, [partners, submissions, bookings, data.leads, data.visits]);

  function visitRow(visit: LeadData["visits"][number]) {
    const lead = view.leadById.get(visit.lead_id);
    if (!lead) return null;
    return <li key={visit.id} className="crm-queue-row is-today"><button className="crm-queue-main" onClick={() => onOpen(lead.id)}><strong>{lead.name}</strong><span className="crm-queue-meta"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} /><small>{view.byId.get(lead.cp_id ?? "")?.firm_name}</small></span></button>
      <span className="crm-queue-due">{visit.status === "scheduled" ? relativeDay(visit.scheduled_at) : `Arrived ${relativeDay(visit.checked_in_at)}`}</span></li>;
  }
  function partnerRow(partner: Partner | undefined, note: string) {
    if (!partner) return null;
    return <li key={partner.id} className="crm-queue-row is-fresh"><button className="crm-queue-main" onClick={onPartners}><strong>{partner.firm_name}</strong><span className="crm-queue-meta"><small>{partner.contact_name} · {note}</small></span></button>
      <a className="crm-queue-call" href={`tel:+91${partner.mobile}`}>{formatPhone(partner.mobile)}</a></li>;
  }

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">SOURCING DASHBOARD</p><h1>My partners</h1><p>Who is visiting, who needs a call, and what your partners have booked.</p></div>
      <div className="crm-welcome-actions"><button className="crm-icon-button" onClick={() => { void load(); void data.reload(); }} title="Refresh"><RefreshCw size={18} /></button><button className="crm-primary-button" onClick={onPartners}><Handshake size={17} /> Open partners</button></div></section>
    {(error || data.error) && <p className="crm-form-error" role="alert">{error || data.error}</p>}
    <section className="crm-stats crm-stats-4" aria-label="Summary">
      <article><span>{showAll ? "Partners" : "My partners"}</span><strong>{partners.length}</strong><small>{partners.length - view.noLogin.length} with a login</small></article>
      <article className="is-blocked"><span>Numbers this month</span><strong>{view.numbersMonth}</strong><small>{view.numbersToday} today</small></article>
      <article className="is-available"><span>Visits today</span><strong>{view.visitsToday.length}</strong><small>{view.visitsNext.length} more booked ahead</small></article>
      <article className="is-booked"><span>Booked this month</span><strong className="cp-money">{formatLakh(view.monthValue)}</strong><small>{view.monthBookings} {view.monthBookings === 1 ? "booking" : "bookings"} · {view.ready.length} brokerage ready</small></article>
    </section>
    {loading ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p> : <><PartnerCallLog leads={view.leads} activities={data.recent} staff={data.staff} firmOf={id => view.byId.get(id ?? "")?.firm_name ?? ""} onOpen={onOpen} />
    <div className="crm-queue-grid">
      <section className="crm-queue-section is-hot"><header><Flame size={17} /><h3>Hot partner clients</h3><span>{view.hot.length}</span></header>
        {!view.hot.length ? <p className="crm-history-note">When a partner's client turns hot, they show up here.</p> : <ul>{view.hot.slice(0, 40).map(lead => <li key={lead.id} className="crm-queue-row"><button className="crm-queue-main" onClick={() => onOpen(lead.id)}><strong>{lead.name}</strong><span className="crm-queue-meta"><StageBadge stage={lead.stage} /><small>{view.byId.get(lead.cp_id ?? "")?.firm_name}</small></span></button><span className="crm-queue-due">{lead.next_follow_up_at ? relativeDay(lead.next_follow_up_at) : "No follow-up set"}</span></li>)}</ul>}</section>
      <section className="crm-queue-section is-today"><header><UserRound size={17} /><h3>Partner clients visiting</h3><span>{view.visitsToday.length + view.visitsNext.length}</span></header>
        {view.visitsToday.length + view.visitsNext.length === 0 ? <p className="crm-history-note">No visits booked by partner clients.</p> : <ul>{[...view.visitsToday, ...view.visitsNext].map(visitRow)}</ul>}</section>
      <section className="crm-queue-section is-overdue"><header><AlarmClock size={17} /><h3>Partner tag ending in {EXPIRY_DAYS} days</h3><span>{view.expiring.length}</span></header>
        {!view.expiring.length ? <p className="crm-history-note">No tags ending soon.</p> : <ul>{view.expiring.slice(0, 40).map(lead => <li key={lead.id} className="crm-queue-row is-overdue"><button className="crm-queue-main" onClick={() => onOpen(lead.id)}><strong>{lead.name}</strong><span className="crm-queue-meta"><StageBadge stage={lead.stage} /><small>{view.byId.get(lead.cp_id ?? "")?.firm_name}</small></span></button><span className="crm-queue-due">{tagDaysLeft(lead.cp_tag_until)} days left</span></li>)}</ul>}</section>
      <section className="crm-queue-section is-upcoming"><header><CalendarClock size={17} /><h3>Quiet for {QUIET_DAYS} days</h3><span>{view.quiet.length}</span></header>
        {!view.quiet.length ? <p className="crm-history-note">Every partner with a login has shared numbers recently.</p> : <ul>{view.quiet.slice(0, 40).map(row => partnerRow(view.byId.get(row.id), row.last ? `last number ${relativeDay(new Date(row.last).toISOString())}` : "no numbers yet"))}</ul>}</section>
      <section className="crm-queue-section is-fresh"><header><KeyRound size={17} /><h3>Need a login</h3><span>{view.noLogin.length}</span></header>
        {!view.noLogin.length ? <p className="crm-history-note">All partners have a login.</p> : <ul>{view.noLogin.slice(0, 40).map(partner => partnerRow(partner, "create the login in Partners"))}</ul>}</section>
      {view.ready.length > 0 && <section className="crm-queue-section is-blocks"><header><IndianRupee size={17} /><h3>Brokerage ready to release</h3><span>{view.ready.length}</span></header>
        <ul>{view.ready.map(booking => <li key={booking.id} className="crm-queue-row is-blocks"><button className="crm-queue-main" onClick={onPartners}><strong>{view.byId.get(booking.cp_id ?? "")?.firm_name}</strong><span className="crm-queue-meta"><small>{booking.unit_label ?? "Unit to be decided"} · {formatLakh(Number(booking.agreement_value))}</small></span></button><span className="crm-queue-due">30% received</span></li>)}</ul></section>}
    </div></>}
  </div>;
}
