import { useMemo, useState } from "react";
import { StageBadge, TempBadge } from "./LeadBadges";
import { OUTCOME_LABELS, callLog, label, maskPhone, relativeDay, staffName, startOfToday, type Lead, type LeadActivity, type StaffMember } from "./leads";

type Props = { leads: Lead[]; activities: LeadActivity[]; staff: StaffMember[]; firmOf: (partnerId: string | null) => string; onOpen: (leadId: string) => void };
type Filter = "all" | "today" | "waiting";

/** For the Sourcing Manager: which Tele Caller called which partner client, and what came of it. */
export function PartnerCallLog({ leads, activities, staff, firmOf, onOpen }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [caller, setCaller] = useState("all");
  const rows = useMemo(() => callLog(leads, activities), [leads, activities]);
  const from = startOfToday().toISOString();
  const groups: Record<Filter, typeof rows> = { all: rows, today: rows.filter(row => row.last && row.last.created_at >= from), waiting: rows.filter(row => !row.lead.last_contacted_at) };
  const callers = [...new Set(rows.flatMap(row => [row.last?.created_by, row.lead.owner_id]).filter((id): id is string => !!id))];
  const shown = groups[filter].filter(row => caller === "all" || row.last?.created_by === caller || row.lead.owner_id === caller);
  return <section className="crm-inventory call-log">
    <div className="crm-inventory-top"><div><h2>Calls to partner clients</h2><p>Who called which number, and the result.</p></div></div>
    <div className="crm-filters">
      <div className="crm-segmented">{([["all", "All"], ["today", "Called today"], ["waiting", "Not called yet"]] as const).map(([key, text]) => <button key={key} className={filter === key ? "is-active" : ""} onClick={() => setFilter(key)}>{text} {groups[key].length}</button>)}</div>
      {callers.length > 1 && <select className="crm-filter-select" value={caller} onChange={event => setCaller(event.target.value)} aria-label="Caller"><option value="all">Every caller</option>{callers.map(id => <option key={id} value={id}>{staffName(staff, id)}</option>)}</select>}
    </div>
    {!shown.length ? <p className="crm-history-note">{leads.length ? "No clients here." : "Numbers your partners give show up here by themselves."}</p>
      : <ul>{shown.slice(0, 200).map(({ lead, last, count }) => <li key={lead.id}><button onClick={() => onOpen(lead.id)}>
        <span><strong>{lead.name}</strong><small>{maskPhone(lead.phone)} · {firmOf(lead.cp_id)}</small></span>
        <span><strong>{last ? staffName(staff, last.created_by) : lead.owner_id ? staffName(staff, lead.owner_id) : "Waiting for a caller"}</strong><small>{last ? `${label(OUTCOME_LABELS, last.outcome)}, ${relativeDay(last.created_at)}${count > 1 ? ` · ${count} calls` : ""}` : lead.last_contacted_at ? `Last call ${relativeDay(lead.last_contacted_at)}` : lead.owner_id ? "Has the number, not called yet" : `Added ${relativeDay(lead.created_at)}`}</small></span>
        <span><span className="call-log-badges"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} /></span><small>{lead.next_follow_up_at ? `Next call ${relativeDay(lead.next_follow_up_at)}${lead.owner_id ? ` by ${staffName(staff, lead.owner_id)}` : ""}` : ""}</small></span>
      </button></li>)}</ul>}
    {shown.length > 200 && <p className="crm-inventory-note">Showing the first 200.</p>}
  </section>;
}
