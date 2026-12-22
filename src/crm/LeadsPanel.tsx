import { useMemo, useState } from "react";
import { Download, Plus, RefreshCw, Search } from "lucide-react";
import { StageBadge, TempBadge } from "./LeadBadges";
import { hidesPartner, hidesPhones, isManagerRole, type CrmRole } from "./utils";
import type { LeadData } from "./useLeadData";
import {
  LEAD_SOURCES, LEAD_STAGES, OPEN_STAGES, SOURCE_LABELS, STAGE_LABELS, TEMPERATURES, TEMPERATURE_LABELS,
  canSeePhone, followUpBucket, formatPhone, label, maskPhone, normalizePhone, relativeDay, staffName,
  type Lead, type LeadStage,
} from "./leads";

type Props = {
  data: LeadData;
  role: CrmRole | null;
  userId: string | undefined;
  onOpen: (leadId: string) => void;
  onAdd: () => void;
};

function csvCell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Every client this login may see, with search and filters. */
export function LeadsPanel({ data, role, userId, onOpen, onAdd }: Props) {
  const manager = isManagerRole(role);
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<"open" | "all" | LeadStage>("open");
  const [source, setSource] = useState("all");
  const [temperature, setTemperature] = useState("all");
  const [owner, setOwner] = useState("all");

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    const digits = normalizePhone(query);
    return data.leads.filter(lead =>
      (stage === "all" || (stage === "open" ? OPEN_STAGES.includes(lead.stage as LeadStage) : lead.stage === stage)) &&
      (source === "all" || lead.source === source) &&
      (temperature === "all" || lead.temperature === temperature) &&
      (owner === "all" || (owner === "none" ? !lead.owner_id : lead.owner_id === owner || lead.closing_manager_id === owner)) &&
      (!query || lead.name.toLowerCase().includes(query) || (digits.length >= 4 && lead.phone.includes(digits)) || (!hidesPartner(role) && lead.source_detail?.toLowerCase().includes(query))),
    );
  }, [data.leads, search, stage, source, temperature, owner, role]);

  function exportCsv() {
    const header = ["Name", "Phone", "Stage", "Interest", "Source", "Source detail", "Wants", "Budget", "Lives in", "Handled by", "Closing manager", "Next follow-up", "Last call", "Lost reason", "Added on"];
    const rows = shown.map((lead: Lead) => [lead.name, lead.phone, label(STAGE_LABELS, lead.stage), label(TEMPERATURE_LABELS, lead.temperature), label(SOURCE_LABELS, lead.source), lead.source_detail, lead.requirement.join(" / "), lead.budget, lead.location,
      staffName(data.staff, lead.owner_id), staffName(data.staff, lead.closing_manager_id), lead.next_follow_up_at ? new Date(lead.next_follow_up_at).toLocaleString("en-IN") : "", lead.last_contacted_at ? new Date(lead.last_contacted_at).toLocaleString("en-IN") : "", lead.lost_reason, new Date(lead.created_at).toLocaleDateString("en-IN")]);
    const csv = "﻿" + [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = `central-maxima-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">CLIENTS</p><h1>Clients</h1><p>{manager || role === "receptionist" ? "All clients in the CRM." : "Clients you handle, added, or meet as closing manager."}</p></div>
      <div className="crm-welcome-actions">{manager && <button className="crm-secondary-button" onClick={exportCsv} disabled={!shown.length}><Download size={17} /> Excel (CSV)</button>}<button className="crm-primary-button" onClick={onAdd}><Plus size={18} /> Add client</button></div></section>
    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Clients</h2><p>{shown.length} shown</p></div><button className="crm-icon-button" onClick={() => void data.reload()} title="Refresh"><RefreshCw size={18} /></button></div>
      <div className="crm-filters">
        <label className="crm-search"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={hidesPartner(role) ? "Name or last 4 digits…" : hidesPhones(role) ? "Name, last 4 digits or CP…" : "Name, phone or CP…"} aria-label="Search clients" /></label>
        <select className="crm-filter-select" value={stage} onChange={event => setStage(event.target.value as typeof stage)} aria-label="Stage"><option value="open">Open clients</option><option value="all">All stages</option>{LEAD_STAGES.map(item => <option key={item} value={item}>{STAGE_LABELS[item]}</option>)}</select>
        {!hidesPartner(role) && <select className="crm-filter-select" value={source} onChange={event => setSource(event.target.value)} aria-label="Source"><option value="all">All sources</option>{LEAD_SOURCES.map(item => <option key={item} value={item}>{SOURCE_LABELS[item]}</option>)}</select>}
        <select className="crm-filter-select" value={temperature} onChange={event => setTemperature(event.target.value)} aria-label="Interest"><option value="all">Any interest</option>{TEMPERATURES.map(item => <option key={item} value={item}>{TEMPERATURE_LABELS[item]}</option>)}</select>
        {(manager || role === "receptionist") && <select className="crm-filter-select" value={owner} onChange={event => setOwner(event.target.value)} aria-label="Team member"><option value="all">Whole team</option><option value="none">Nobody assigned</option>{data.staff.filter(member => member.role && member.role !== "viewer" && member.role !== "receptionist").map(member => <option key={member.id} value={member.id}>{member.username}</option>)}</select>}
      </div>
      {data.error ? <div className="crm-empty">{data.error}</div>
        : data.loading ? <div className="crm-empty">Loading…</div>
        : !shown.length ? <div className="crm-empty">No clients match. Use “Add client” to register one.</div>
        : <div className="crm-activity-table crm-leads-table">
            <div className="crm-activity-head"><span>Client</span><span>Stage</span><span>{hidesPartner(role) ? "Added" : "Source"}</span><span>Handled by</span><span>Next follow-up</span></div>
            {shown.slice(0, 500).map(lead => <button key={lead.id} className="crm-activity-row" onClick={() => onOpen(lead.id)}>
              <span><strong>{lead.name}</strong><small>{hidesPhones(role) ? "Number hidden" : canSeePhone(lead, userId, role) ? formatPhone(lead.phone) : maskPhone(lead.phone)}{lead.requirement.length ? ` · ${lead.requirement.join(", ")}` : ""}</small></span>
              <span className="crm-queue-meta"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} /></span>
              {hidesPartner(role) ? <span>{relativeDay(lead.created_at)}</span> : <span>{label(SOURCE_LABELS, lead.source)}{lead.source_detail ? <small>{lead.source_detail}</small> : null}</span>}
              <span>{staffName(data.staff, lead.owner_id)}{lead.closing_manager_id ? <small>CM: {staffName(data.staff, lead.closing_manager_id)}</small> : null}</span>
              <span className={followUpBucket(lead) === "overdue" ? "is-overdue" : ""}>{relativeDay(lead.next_follow_up_at)}</span>
            </button>)}
          </div>}
      {shown.length > 500 && <p className="crm-inventory-note">Showing the first 500. Use search or filters to narrow down.</p>}
    </section>
  </div>;
}
