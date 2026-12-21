import { useMemo, useState } from "react";
import { CalendarCheck, ClipboardPen, DoorOpen, KeyRound, LoaderCircle, MonitorSmartphone, RefreshCw, Search, UserCheck, UserX, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LeadForm } from "./LeadForm";
import { SiteVisitForm, type SiteVisitFormMode } from "./SiteVisitForm";
import { StageBadge } from "./LeadBadges";
import type { CrmRole } from "./utils";
import type { LeadData } from "./useLeadData";
import {
  SOURCE_LABELS, VISIT_STATUS_LABELS, addActivity, endOfToday, isValidPhone, label, maskPhone, normalizePhone, relativeDay, staffName, startOfToday,
  type Lead, type LeadStage, type SiteVisit, type StaffMember,
} from "./leads";

type Props = {
  data: LeadData;
  role: CrmRole | null;
  userId: string | undefined;
  onOpen: (leadId: string) => void;
  onMessage: (message: string) => void;
};

const BEFORE_VISIT: LeadStage[] = ["new", "contacted", "interested", "visit_scheduled"];

function closingManagers(staff: StaffMember[]) {
  return staff.filter(member => member.role === "closing_manager" || member.role === "sales");
}

/** Reception: find the client by mobile, check them in and hand over to a Closing Manager. */
export function ReceptionDesk({ data, role, userId, onOpen, onMessage }: Props) {
  const [phone, setPhone] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [visitForm, setVisitForm] = useState<{ mode: SiteVisitFormMode; leadId?: string; visitId?: string } | null>(null);
  const digits = normalizePhone(phone);
  const found = digits.length === 10 ? data.leads.find(lead => lead.phone === digits || lead.alt_phone === digits) ?? null : null;

  const from = startOfToday().getTime();
  const to = endOfToday().getTime();
  const todayVisits = useMemo(() => data.visits
    .filter(visit => { const at = new Date(visit.checked_in_at ?? visit.scheduled_at).getTime(); return at >= from && at < to && visit.status !== "cancelled"; })
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)), [data.visits, from, to]);

  const board = useMemo(() => closingManagers(data.staff).map(member => {
    const mineToday = todayVisits.filter(visit => visit.closing_manager_id === member.id);
    const current = mineToday.find(visit => visit.status === "checked_in");
    return { member, current, count: mineToday.filter(visit => visit.status === "checked_in" || visit.status === "done").length };
  }), [data.staff, todayVisits]);
  const suggested = [...board].filter(item => !item.current).sort((a, b) => a.count - b.count)[0]?.member.id ?? "";
  const leadOf = (visit: SiteVisit) => data.leads.find(lead => lead.id === visit.lead_id);

  async function checkIn(lead: Lead, closingManagerId: string) {
    if (!userId) return;
    const existing = todayVisits.find(visit => visit.lead_id === lead.id && visit.status === "scheduled");
    const now = new Date().toISOString();
    const result = existing
      ? await supabase.from("crm_site_visits").update({ status: "checked_in", checked_in_at: now, closing_manager_id: closingManagerId || null }).eq("id", existing.id)
      : await supabase.from("crm_site_visits").insert({ lead_id: lead.id, scheduled_at: now, status: "checked_in", checked_in_at: now, closing_manager_id: closingManagerId || null, created_by: userId });
    if (result.error) { onMessage(result.error.message); return; }
    const stage: LeadStage = BEFORE_VISIT.includes(lead.stage as LeadStage) || lead.stage === "lost" ? "visited" : (lead.stage as LeadStage);
    const { error } = await supabase.from("crm_leads").update({ stage, closing_manager_id: closingManagerId || lead.closing_manager_id, lost_reason: stage === "visited" ? null : lead.lost_reason }).eq("id", lead.id);
    if (error) { onMessage(error.message); return; }
    try {
      await addActivity({ lead_id: lead.id, kind: "visit", notes: `Arrived at site${closingManagerId ? `, with ${staffName(data.staff, closingManagerId)}` : ""}` }, userId);
      if (stage !== lead.stage) await addActivity({ lead_id: lead.id, kind: "stage", stage_to: stage }, userId);
    } catch { /* history is best effort */ }
    setPhone("");
    setShowForm(false);
    await data.reload();
    onMessage(`${lead.name} checked in${closingManagerId ? ` with ${staffName(data.staff, closingManagerId)}` : ""}.`);
  }

  async function setVisitStatus(visit: SiteVisit, status: "no_show" | "done") {
    if (!userId) return;
    const { error } = await supabase.from("crm_site_visits").update({ status, ...(status === "done" ? { checked_out_at: new Date().toISOString() } : {}) }).eq("id", visit.id);
    if (error) { onMessage(error.message); return; }
    try { await addActivity({ lead_id: visit.lead_id, kind: "visit", notes: status === "no_show" ? "Did not come for the site visit" : "Site visit finished" }, userId); } catch { /* best effort */ }
    await data.reload();
  }

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">RECEPTION DESK</p><h1>Welcome every <em>visitor.</em></h1><p>Ask for the mobile number first. It shows straight away if the client is already registered and with whom.</p></div>
      <button className="crm-icon-button" onClick={() => void data.reload()} title="Refresh"><RefreshCw size={18} /></button></section>
    {data.error && <div className="crm-empty">{data.error}</div>}

    <section className="crm-svf-launch">
      <div>
        <p className="crm-eyebrow"><ClipboardPen size={13} /> SITE VISIT &amp; CLIENT PROFILING FORM</p>
        <h2>Register every visit <em>beautifully.</em></h2>
        <p>Type the client's visit code and the booking details fill themselves. Walk-ins get a code when the form is saved.</p>
      </div>
      <div className="crm-svf-launch-actions">
        <button className="crm-svf-launch-main" onClick={() => setVisitForm({ mode: "staff" })}><KeyRound size={18} /> Open form</button>
        <button className="crm-svf-launch-alt" onClick={() => setVisitForm({ mode: "client" })}><MonitorSmartphone size={18} /> Client tablet mode</button>
      </div>
    </section>

    <div className="crm-reception-grid">
      <section className="crm-inventory crm-reception-lookup">
        <label className="crm-big-search"><Search size={22} /><input inputMode="tel" value={phone} onChange={event => { setPhone(event.target.value); setShowForm(false); }} placeholder="Visitor's mobile number" aria-label="Visitor's mobile number" maxLength={16} /></label>
        {digits.length === 10 && !isValidPhone(digits) && <p className="crm-form-error">That does not look like a mobile number.</p>}
        {found && <article className="crm-found-card">
          <div className="crm-found-head"><div><p className="crm-eyebrow">ALREADY REGISTERED</p><h3>{found.name}</h3></div><StageBadge stage={found.stage} /></div>
          <dl className="crm-lead-facts">
            <div><dt>Source</dt><dd>{label(SOURCE_LABELS, found.source)}{found.source_detail ? ` · ${found.source_detail}` : ""}</dd></div>
            <div><dt>Handled by</dt><dd>{staffName(data.staff, found.owner_id)}</dd></div>
            <div><dt>Closing manager</dt><dd>{staffName(data.staff, found.closing_manager_id)}</dd></div>
            <div><dt>Wants</dt><dd>{found.requirement.join(", ") || "—"}</dd></div>
          </dl>
          {found.source === "channel_partner" && <p className="crm-viewer-note">Channel partner client: confirm the CP name with the visitor before check-in.</p>}
          <CheckInControl staff={data.staff} board={board} preferred={found.closing_manager_id ?? suggested} onCheckIn={id => checkIn(found, id)} />
          <div className="crm-found-links"><button className="crm-link-button" onClick={() => setVisitForm({ mode: "staff", leadId: found.id })}>Fill site visit form</button><button className="crm-link-button" onClick={() => onOpen(found.id)}>Open full details</button></div>
        </article>}
        {digits.length === 10 && isValidPhone(digits) && !found && !showForm && <div className="crm-empty crm-new-visitor">
          <p>New visitor. Not in the CRM yet.</p>
          <div className="crm-row-actions"><button className="crm-primary-button" onClick={() => setVisitForm({ mode: "staff" })}><ClipboardPen size={18} /> Site visit form</button>
          <button className="crm-secondary-button" onClick={() => setShowForm(true)}><DoorOpen size={18} /> Quick register</button></div>
        </div>}
        {showForm && userId && <LeadForm role={role} userId={userId} staff={data.staff} initialPhone={digits} defaultSource="walk_in" title="Register walk-in" submitLabel="Register"
          onCancel={() => setShowForm(false)} onOpenExisting={onOpen}
          onCreated={async lead => { await data.reload(); setShowForm(false); onMessage(`${lead.name} registered. Check them in below.`); }} />}
      </section>

      <section className="crm-inventory crm-cm-board">
        <div className="crm-inventory-top"><div><h2><Users size={20} /> Closing managers</h2><p>Who is free right now</p></div></div>
        {!board.length ? <p className="crm-history-note">No Closing Manager logins yet. The admin can add them in Team.</p>
          : <ul>{board.map(({ member, current, count }) => { const lead = current ? leadOf(current) : undefined; return <li key={member.id} className={current ? "is-busy" : "is-free"}>
              <strong>{member.username}</strong>
              <span>{current ? `With ${lead?.name ?? "a client"} since ${relativeDay(current.checked_in_at)}` : "Free"}</span>
              <small>{count} today{member.id === suggested ? " · next in line" : ""}</small>
            </li>; })}</ul>}
      </section>
    </div>

    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2><CalendarCheck size={20} /> Today's visits</h2><p>{todayVisits.length} on the list</p></div></div>
      {!todayVisits.length ? <div className="crm-empty">No visits booked for today yet.</div>
        : <div className="crm-activity-table crm-visit-table">
            <div className="crm-activity-head"><span>Time</span><span>Client</span><span>Status</span><span>Closing manager</span><span>Action</span></div>
            {todayVisits.map(visit => { const lead = leadOf(visit); return <div key={visit.id} className="crm-activity-row">
              <span className="crm-visit-when"><time dateTime={visit.checked_in_at ?? visit.scheduled_at} title={visit.checked_in_at ? "Arrived" : "Booked for"}>{new Date(visit.checked_in_at ?? visit.scheduled_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</time>{visit.visit_code && <small className="svf-code-chip">{visit.visit_code}</small>}</span>
              <button className="crm-link-button" onClick={() => lead && onOpen(lead.id)}><strong>{lead?.name ?? "Client"}</strong><small>{lead ? maskPhone(lead.phone) : ""}</small></button>
              <span><span className={`crm-visit-status is-${visit.status}`}>{label(VISIT_STATUS_LABELS, visit.status)}</span></span>
              <span>{staffName(data.staff, visit.closing_manager_id)}</span>
              <span className="crm-row-actions">
                {visit.status !== "cancelled" && visit.status !== "no_show" && <button className="crm-secondary-button" onClick={() => setVisitForm({ mode: "staff", visitId: visit.id })}><ClipboardPen size={15} /> {visit.profile_done_at ? "Form ✓" : "Form"}</button>}
                {visit.status === "scheduled" && lead && <CheckInControl compact staff={data.staff} board={board} preferred={visit.closing_manager_id ?? lead.closing_manager_id ?? suggested} onCheckIn={id => checkIn(lead, id)} />}
                {visit.status === "scheduled" && <button className="crm-secondary-button" onClick={() => void setVisitStatus(visit, "no_show")}><UserX size={15} /> No-show</button>}
                {visit.status === "checked_in" && <button className="crm-secondary-button" onClick={() => void setVisitStatus(visit, "done")}>Visit over</button>}
              </span>
            </div>; })}
          </div>}
    </section>
    {visitForm && userId && <SiteVisitForm data={data} role={role} userId={userId} initialMode={visitForm.mode} initialLeadId={visitForm.leadId} initialVisitId={visitForm.visitId}
      onClose={() => setVisitForm(null)} onMessage={onMessage} />}
  </div>;
}

type BoardItem = { member: StaffMember; current: SiteVisit | undefined; count: number };

function CheckInControl({ staff, board, preferred, compact = false, onCheckIn }: { staff: StaffMember[]; board: BoardItem[]; preferred: string; compact?: boolean; onCheckIn: (closingManagerId: string) => Promise<void> }) {
  const [managerId, setManagerId] = useState(preferred);
  const [busy, setBusy] = useState(false);
  const managers = closingManagers(staff);
  return <div className={`crm-checkin${compact ? " is-compact" : ""}`}>
    <select value={managerId} onChange={event => setManagerId(event.target.value)} aria-label="Closing manager">
      <option value="">No closing manager</option>
      {managers.map(member => { const item = board.find(entry => entry.member.id === member.id); return <option key={member.id} value={member.id}>{member.username}{item?.current ? " (with client)" : " (free)"}</option>; })}
    </select>
    <button className="crm-primary-button" disabled={busy} onClick={() => { setBusy(true); void onCheckIn(managerId).finally(() => setBusy(false)); }}>{busy ? <LoaderCircle className="crm-spin" size={16} /> : <UserCheck size={16} />} Check in</button>
  </div>;
}
