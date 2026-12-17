import { useMemo, useState } from "react";
import { AlarmClock, CalendarClock, Phone, PhoneCall, PhoneOff, Plus, RefreshCw, Sparkles } from "lucide-react";
import { StageBadge, TempBadge } from "./LeadBadges";
import { isManagerRole, type CrmRole } from "./utils";
import type { LeadData } from "./useLeadData";
import {
  OPEN_STAGES, canSeePhone, endOfToday, followUpBucket, formatPhone, maskPhone, relativeDay, staffName, startOfToday,
  type Lead, type LeadStage,
} from "./leads";

type Props = {
  data: LeadData;
  role: CrmRole | null;
  userId: string | undefined;
  onOpen: (leadId: string, panel?: "call" | "visit") => void;
  onAdd: () => void;
};

const TEMP_ORDER: Record<string, number> = { hot: 0, warm: 1, cold: 2 };

/** Tele Caller home: who to call now, with feedback after every call. */
export function CallQueue({ data, role, userId, onOpen, onAdd }: Props) {
  const manager = isManagerRole(role);
  const [scope, setScope] = useState<"mine" | "all">(manager ? "all" : "mine");
  const sections = useMemo(() => {
    const mine = (lead: Lead) => lead.owner_id === userId || (!lead.owner_id && lead.created_by === userId);
    const open = data.leads.filter(lead => OPEN_STAGES.includes(lead.stage as LeadStage) && (scope === "all" || mine(lead)));
    const byDue = (a: Lead, b: Lead) => (a.next_follow_up_at ?? "").localeCompare(b.next_follow_up_at ?? "") || (TEMP_ORDER[a.temperature ?? ""] ?? 3) - (TEMP_ORDER[b.temperature ?? ""] ?? 3);
    const fresh = open.filter(lead => !lead.last_contacted_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const called = open.filter(lead => lead.last_contacted_at);
    return {
      overdue: called.filter(lead => followUpBucket(lead) === "overdue").sort(byDue),
      today: called.filter(lead => followUpBucket(lead) === "today").sort(byDue),
      fresh,
      upcoming: called.filter(lead => followUpBucket(lead) === "upcoming").sort(byDue).slice(0, 50),
      unplanned: called.filter(lead => followUpBucket(lead) === "none"),
    };
  }, [data.leads, scope, userId]);

  const stats = useMemo(() => {
    const from = startOfToday().getTime();
    const to = endOfToday().getTime();
    const today = data.recent.filter(item => { const at = new Date(item.created_at).getTime(); return at >= from && at < to && (scope === "all" || item.created_by === userId); });
    const calls = today.filter(item => item.kind === "call");
    return {
      calls: calls.length,
      connected: calls.filter(item => item.outcome === "connected" || item.outcome === "call_back").length,
      visits: today.filter(item => item.kind === "visit").length,
    };
  }, [data.recent, scope, userId]);

  function row(lead: Lead, tone: string) {
    const showPhone = canSeePhone(lead, userId, role);
    return <li key={lead.id} className={`crm-queue-row is-${tone}`}>
      <button className="crm-queue-main" onClick={() => onOpen(lead.id)}>
        <strong>{lead.name}</strong>
        <span className="crm-queue-meta"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} />{lead.requirement.length > 0 && <small>{lead.requirement.join(", ")}</small>}{scope === "all" && <small>· {staffName(data.staff, lead.owner_id)}</small>}</span>
      </button>
      <span className="crm-queue-due">{lead.next_follow_up_at ? relativeDay(lead.next_follow_up_at) : lead.last_contacted_at ? "No follow-up set" : `Added ${relativeDay(lead.created_at)}`}</span>
      {showPhone
        ? <a className="crm-queue-call" href={`tel:+91${lead.phone}`} onClick={() => onOpen(lead.id, "call")} title={`Call ${formatPhone(lead.phone)}`}><Phone size={16} /> <span>{formatPhone(lead.phone)}</span></a>
        : <span className="crm-masked">{maskPhone(lead.phone)}</span>}
    </li>;
  }

  function section(title: string, Icon: typeof Phone, leads: Lead[], tone: string, empty: string) {
    return <section className={`crm-queue-section is-${tone}`}>
      <header><Icon size={17} /><h3>{title}</h3><span>{leads.length}</span></header>
      {leads.length ? <ul>{leads.map(lead => row(lead, tone))}</ul> : <p className="crm-history-note">{empty}</p>}
    </section>;
  }

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">CALLING DESK</p><h1>Who to call <em>now.</em></h1><p>Tap a number to call. After the call, fill the feedback and the next follow-up.</p></div>
      <div className="crm-welcome-actions">
        {manager && <div className="crm-segmented">{([["mine", "My leads"], ["all", "Everyone"]] as const).map(([value, text]) => <button key={value} className={scope === value ? "is-active" : ""} onClick={() => setScope(value)}>{text}</button>)}</div>}
        <button className="crm-primary-button" onClick={onAdd}><Plus size={18} /> Add lead</button>
      </div>
    </section>
    <section className="crm-stats crm-stats-4" aria-label="Today">
      <article className="is-overdue"><span>Overdue</span><strong>{sections.overdue.length}</strong><small>Missed follow-ups</small></article>
      <article><span>Calls today</span><strong>{stats.calls}</strong><small>{stats.connected} connected</small></article>
      <article className="is-available"><span>Visits booked today</span><strong>{stats.visits}</strong><small>From calls</small></article>
      <article><span>New leads</span><strong>{sections.fresh.length}</strong><small>Never called yet</small></article>
    </section>
    {data.error && <div className="crm-empty">{data.error}</div>}
    <div className="crm-queue-top"><button className="crm-icon-button" onClick={() => void data.reload()} title="Refresh"><RefreshCw size={18} /></button></div>
    <div className="crm-queue-grid">
      {section("Overdue", AlarmClock, sections.overdue, "overdue", "Nothing overdue. Well done.")}
      {section("Due today", PhoneCall, sections.today, "today", "No follow-ups due today.")}
      {section("New leads", Sparkles, sections.fresh, "fresh", "No new leads waiting.")}
      {section("Coming up", CalendarClock, sections.upcoming, "upcoming", "Nothing planned yet.")}
      {sections.unplanned.length > 0 && section("No follow-up set", PhoneOff, sections.unplanned, "unplanned", "")}
    </div>
  </div>;
}
