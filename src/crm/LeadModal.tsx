import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { BadgeCheck, CalendarPlus, Handshake, LoaderCircle, MessageCircle, Pencil, Phone, PhoneCall, Save, Tags, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatWhen, UNIT_TYPES } from "./units";
import { StageBadge, TempBadge } from "./LeadBadges";
import { CallBox } from "./CallBox";
import { canManageBookings, canWorkLeads, hidesPartner, hidesPhones, isManagerRole, roleShortLabels, type CrmRole } from "./utils";
import { BookingPanel } from "./LeadBooking";
import { tagDaysLeft } from "./partners";
import {
  ACTIVITY_LABELS, CALL_OUTCOMES, LEAD_SOURCES, LEAD_STAGES, LOST_REASONS, NO_ANSWER_OUTCOMES, OUTCOME_LABELS, SOURCE_LABELS, STAGE_LABELS,
  TEMPERATURES, TEMPERATURE_LABELS, VISIT_STATUS_LABELS, FUNDING, HEARD_FROM, OCCUPATIONS, PARKING, PURPOSES, TIMELINES, optionLabel,
  addActivity, canSeePhone, formatPhone, fromLocalInput, isValidPhone, label, maskPhone, normalizePhone, relativeDay, setLeadStage, staffName,
  suggestedFollowUp, toLocalInput,
  type ActiveCall, type CallOutcome, type Lead, type LeadActivity, type LeadStage, type SiteVisit, type StaffMember,
} from "./leads";

type Panel = "call" | "visit" | "stage" | "edit" | "booking";
type Props = {
  lead: Lead;
  visits: SiteVisit[];
  staff: StaffMember[];
  role: CrmRole | null;
  userId: string | undefined;
  initialPanel?: Panel;
  activeCall?: ActiveCall | null;
  onClose: () => void;
  onChanged: (message: string) => Promise<void>;
};

const STAGES_BEFORE_VISIT: LeadStage[] = ["new", "contacted", "interested"];

export function LeadModal({ lead, visits, staff, role, userId, initialPanel = "call", activeCall = null, onClose, onChanged }: Props) {
  const [panel, setPanel] = useState<Panel>(initialPanel);
  const [history, setHistory] = useState<LeadActivity[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Bumped after each save so the open form starts fresh.
  const [formKey, setFormKey] = useState(0);
  const canWork = canWorkLeads(role);
  const canAssign = isManagerRole(role) || role === "receptionist";
  const covered = hidesPhones(role);
  const noPartner = hidesPartner(role);
  const showPhone = canSeePhone(lead, userId, role);
  const leadVisits = useMemo(() => visits.filter(visit => visit.lead_id === lead.id).sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at)), [visits, lead.id]);

  const loadHistory = useCallback(async () => {
    const { data } = await supabase.from("crm_lead_activities").select("*").eq("lead_id", lead.id).order("created_at", { ascending: false }).limit(200);
    setHistory(data ?? []);
  }, [lead.id]);
  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function run(action: () => Promise<string>) {
    if (!userId) return;
    setBusy(true);
    setError("");
    try {
      const message = await action();
      setFormKey(key => key + 1);
      await loadHistory();
      await onChanged(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : typeof cause === "object" && cause && "message" in cause ? String(cause.message) : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div className="crm-booking-modal crm-lead-modal" role="dialog" aria-modal="true" aria-label={`Client ${lead.name}`}>
      <button type="button" className="crm-modal-close" onClick={onClose} aria-label="Close"><X /></button>
      <div className="crm-lead-badges"><StageBadge stage={lead.stage} /><TempBadge temperature={lead.temperature} />{!noPartner && <span className="crm-source-chip">{label(SOURCE_LABELS, lead.source)}{lead.source_detail ? ` · ${lead.source_detail}` : ""}</span>}</div>
      <h2>{lead.name}</h2>
      <div className="crm-lead-contact">
        {showPhone ? <>
          <a className="crm-call-link" href={`tel:+91${lead.phone}`}><Phone size={16} /> {formatPhone(lead.phone)}</a>
          <a className="crm-wa-link" href={`https://wa.me/91${lead.phone}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
          {lead.alt_phone && <a className="crm-call-link is-alt" href={`tel:+91${lead.alt_phone}`}>Alt: {formatPhone(lead.alt_phone)}</a>}
        </> : <span className="crm-masked" title="The full number opens only in your phone's dialer">{maskPhone(lead.phone)}</span>}
      </div>

      <dl className="crm-lead-facts">
        <div><dt>Wants</dt><dd>{lead.requirement.length ? lead.requirement.join(", ") : "Not asked yet"}</dd></div>
        <div><dt>Budget</dt><dd>{lead.budget || "—"}</dd></div>
        <div><dt>Lives in</dt><dd>{lead.location || "—"}</dd></div>
        <div><dt>Next follow-up</dt><dd className={lead.next_follow_up_at && new Date(lead.next_follow_up_at) < new Date() ? "is-overdue" : ""}>{relativeDay(lead.next_follow_up_at)}</dd></div>
        <div><dt>Handled by</dt><dd>{staffName(staff, lead.owner_id)}</dd></div>
        <div><dt>Closing manager</dt><dd>{staffName(staff, lead.closing_manager_id)}</dd></div>
        <div><dt>Last call</dt><dd>{relativeDay(lead.last_contacted_at)}</dd></div>
        <div><dt>Added</dt><dd>{formatWhen(lead.created_at)}{noPartner && lead.source === "channel_partner" ? "" : " · "}{noPartner && lead.source === "channel_partner" ? "" : lead.created_by && !staff.some(member => member.id === lead.created_by) && lead.source === "channel_partner" ? "Partner portal" : staffName(staff, lead.created_by)}</dd></div>
        {lead.cp_id && !noPartner && <div><dt><Handshake size={12} /> Partner tag</dt><dd>{partnerTag(lead.cp_tag_until)}</dd></div>}
        {lead.stage === "lost" && <div><dt>Lost because</dt><dd>{lead.lost_reason || "—"}</dd></div>}
        {profileFacts(lead).filter(([term]) => !noPartner || term !== "Channel partner").map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
        {lead.notes && <div className="is-wide"><dt>Notes</dt><dd>{lead.notes}</dd></div>}
      </dl>

      {canWork && <>
        <div className="crm-segmented crm-lead-tabs" role="tablist">
          {([["call", covered ? "Call" : "Log call", PhoneCall], ["visit", "Site visit", CalendarPlus], ["stage", "Stage", Tags], ["edit", "Edit", Pencil], ...(canManageBookings(role) ? [["booking", "Booking", BadgeCheck] as const] : [])] as const).map(([value, text, Icon]) =>
            <button key={value} role="tab" aria-selected={panel === value} className={panel === value ? "is-active" : ""} onClick={() => { setPanel(value); setError(""); }}><Icon size={14} /> {text}</button>)}
        </div>
        {panel === "call" && covered && lead.owner_id && lead.owner_id !== userId && <p className="crm-form-hint">{staffName(staff, lead.owner_id)} handles this client and gets the follow-ups. You can still call.</p>}
        {panel === "call" && covered && <CallBox lead={lead} activeCall={activeCall} otherName={activeCall && activeCall.lead_id !== lead.id ? "another client" : null} onDialled={() => onChanged("")} onSaved={message => run(async () => message)} />}
        {panel === "call" && !covered && <CallForm key={formKey} lead={lead} busy={busy} onSubmit={values => run(() => saveCall(lead, values, userId!))} />}
        {panel === "visit" && <VisitForm key={formKey} lead={lead} staff={staff} canAssign={canAssign} busy={busy} onSubmit={values => run(() => bookVisit(lead, values, userId!))} />}
        {panel === "stage" && <StageForm key={formKey} lead={lead} busy={busy} onSubmit={values => run(async () => {
          await setLeadStage(lead, values.stage, userId!, {
            lost_reason: values.stage === "lost" ? values.reason : null,
            ...(values.stage === "lost" || values.stage === "sold" ? { next_follow_up_at: null } : {}),
          });
          if (values.notes) await addActivity({ lead_id: lead.id, kind: "note", notes: values.notes }, userId!);
          return `${lead.name} moved to ${STAGE_LABELS[values.stage]}.`;
        })} />}
        {panel === "booking" && <BookingPanel key={formKey} lead={lead} busy={busy} onSaved={message => run(async () => message)} />}
        {panel === "edit" && <EditForm key={formKey} lead={lead} staff={staff} canAssign={canAssign} covered={covered} showSource={!noPartner} busy={busy} onSubmit={values => run(() => saveEdit(lead, values, staff, userId!))} />}
      </>}
      {error && <p className="crm-form-error" role="alert">{error}</p>}

      <section className="crm-unit-history crm-lead-history">
        <h3>History</h3>
        {leadVisits.length > 0 && <ul className="crm-visit-list">{leadVisits.map(visit => <li key={visit.id}>
          <CalendarPlus size={14} /> <strong>Site visit {relativeDay(visit.checked_in_at ?? visit.scheduled_at)}</strong>{visit.visit_code && <b className="svf-code-chip">{visit.visit_code}</b>}
          <span className={`crm-visit-status is-${visit.status}`}>{label(VISIT_STATUS_LABELS, visit.status)}</span>
          {visit.closing_manager_id && <small>with {staffName(staff, visit.closing_manager_id)}</small>}
          {visit.feedback && <p>{visit.feedback}</p>}
        </li>)}</ul>}
        {!history.length ? <p className="crm-history-note">No calls or notes yet.</p>
          : <ol>{history.map(item => <li key={item.id} className="crm-timeline-item">
            <span className={`crm-event-badge is-${item.kind}`}>{label(ACTIVITY_LABELS, item.kind)}</span>
            <span>
              {item.kind === "call" && <b>{label(OUTCOME_LABELS, item.outcome)}</b>}
              {item.kind === "stage" && <b>→ {label(STAGE_LABELS, item.stage_to)}</b>}
              {item.temperature && <> <TempBadge temperature={item.temperature} /></>}
              {item.notes && !(noPartner && item.kind === "created") && <em> {item.notes}</em>}
              {item.next_follow_up_at && <small> · next: {relativeDay(item.next_follow_up_at)}</small>}
              <small> · {item.actor_username ?? "—"}</small>
            </span>
            <time dateTime={item.created_at}>{formatWhen(item.created_at)}</time>
          </li>)}</ol>}
      </section>
    </div>
  </div>;
}

function partnerTag(until: string | null) {
  const days = tagDaysLeft(until);
  if (days === Infinity) return "Booked: stays with the partner";
  if (days === null) return "Ended (client is the company's)";
  return `${days} day${days === 1 ? "" : "s"} left`;
}

// Call feedback -------------------------------------------------------------
type CallValues = { outcome: CallOutcome; temperature: string; notes: string; followUp: string; lostReason: string };

function CallForm({ lead, busy, onSubmit }: { lead: Lead; busy: boolean; onSubmit: (values: CallValues) => void }) {
  const [values, setValues] = useState<CallValues>({ outcome: "connected", temperature: lead.temperature ?? "", notes: "", followUp: toLocalInput(suggestedFollowUp("connected")), lostReason: LOST_REASONS[0]! });
  const closes = values.outcome === "not_interested" || values.outcome === "wrong_number";
  const noAnswer = NO_ANSWER_OUTCOMES.includes(values.outcome);

  function pickOutcome(outcome: CallOutcome) {
    setValues(current => ({ ...current, outcome, followUp: toLocalInput(suggestedFollowUp(outcome)) }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }

  return <form className="crm-lead-form" onSubmit={submit}>
    <p className="crm-form-hint">Fill this after every call. The next follow-up is required, so no client is forgotten.</p>
    <fieldset className="crm-choice-row"><legend>Call result</legend>
      {CALL_OUTCOMES.map(outcome => <label key={outcome} className={`crm-choice${values.outcome === outcome ? " is-checked" : ""}`}>
        <input type="radio" name="outcome" checked={values.outcome === outcome} onChange={() => pickOutcome(outcome)} />{OUTCOME_LABELS[outcome]}
      </label>)}
    </fieldset>
    {!noAnswer && !closes && <fieldset className="crm-choice-row"><legend>Client interest</legend>
      {TEMPERATURES.map(temp => <label key={temp} className={`crm-choice is-${temp}${values.temperature === temp ? " is-checked" : ""}`}>
        <input type="radio" name="temperature" checked={values.temperature === temp} onChange={() => setValues({ ...values, temperature: temp })} />{TEMPERATURE_LABELS[temp]}
      </label>)}
    </fieldset>}
    {values.outcome === "not_interested" && <label>Reason<select value={values.lostReason} onChange={event => setValues({ ...values, lostReason: event.target.value })}>{LOST_REASONS.map(reason => <option key={reason}>{reason}</option>)}</select></label>}
    <label>What the client said<textarea value={values.notes} onChange={event => setValues({ ...values, notes: event.target.value })} maxLength={1000} rows={3} placeholder={noAnswer ? "Optional" : "Requirement, budget, family, questions asked…"} /></label>
    {!closes && <label><span className="crm-label-row">Next follow-up {noAnswer ? <small>retry in 2 hours suggested</small> : null}</span><input type="datetime-local" required value={values.followUp} min={toLocalInput(new Date())} onChange={event => setValues({ ...values, followUp: event.target.value })} /></label>}
    {closes && <p className="crm-viewer-note">This will close the lead as <b>Lost</b> and remove it from the calling list.</p>}
    <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <Save size={18} />} Save call</button>
  </form>;
}

async function saveCall(lead: Lead, values: CallValues, userId: string) {
  const closes = values.outcome === "not_interested" || values.outcome === "wrong_number";
  const connected = values.outcome === "connected" || values.outcome === "call_back";
  const nextFollowUp = closes ? null : fromLocalInput(values.followUp);
  if (!closes && !nextFollowUp) throw new Error("Choose the next follow-up date and time.");
  const temperature = values.temperature || lead.temperature;
  let stage = lead.stage as LeadStage;
  if (closes) stage = "lost";
  else if (connected && stage === "new") stage = temperature === "hot" || temperature === "warm" ? "interested" : "contacted";
  else if (connected && stage === "contacted" && (temperature === "hot" || temperature === "warm")) stage = "interested";

  const { error } = await supabase.from("crm_leads").update({
    last_contacted_at: new Date().toISOString(),
    next_follow_up_at: nextFollowUp,
    temperature,
    stage,
    ...(closes ? { lost_reason: values.outcome === "wrong_number" ? "Wrong number" : values.lostReason } : {}),
  }).eq("id", lead.id);
  if (error) throw error;
  await addActivity({ lead_id: lead.id, kind: "call", outcome: values.outcome, temperature: values.temperature || null, notes: values.notes.trim() || null, next_follow_up_at: nextFollowUp }, userId);
  if (stage !== lead.stage) await addActivity({ lead_id: lead.id, kind: "stage", stage_to: stage }, userId);
  return closes ? `Call saved. ${lead.name} closed as lost.` : `Call saved. Next follow-up ${relativeDay(nextFollowUp)}.`;
}

// Site visit booking --------------------------------------------------------
type VisitValues = { when: string; closingManagerId: string; notes: string };

function VisitForm({ lead, staff, canAssign, busy, onSubmit }: { lead: Lead; staff: StaffMember[]; canAssign: boolean; busy: boolean; onSubmit: (values: VisitValues) => void }) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(11, 0, 0, 0);
  const [values, setValues] = useState<VisitValues>({ when: toLocalInput(tomorrow), closingManagerId: lead.closing_manager_id ?? "", notes: "" });
  const managers = staff.filter(member => member.role === "closing_manager" || member.role === "sales" || member.role === "site_head");
  return <form className="crm-lead-form" onSubmit={event => { event.preventDefault(); onSubmit(values); }}>
    <p className="crm-form-hint">The visit goes to Reception's list for that day. A reminder call is added for the day before.</p>
    <label>Visit date and time<input type="datetime-local" required value={values.when} min={toLocalInput(new Date())} onChange={event => setValues({ ...values, when: event.target.value })} /></label>
    {canAssign && <label>Closing manager <select value={values.closingManagerId} onChange={event => setValues({ ...values, closingManagerId: event.target.value })}>
      <option value="">Reception will assign on arrival</option>
      {managers.map(member => <option key={member.id} value={member.id}>{member.username} · {member.role ? roleShortLabels[member.role] : ""}</option>)}
    </select></label>}
    <label>Note for the site team<textarea rows={2} maxLength={500} value={values.notes} onChange={event => setValues({ ...values, notes: event.target.value })} placeholder="e.g. Coming with parents, wants 2 BHK on a high floor" /></label>
    <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <CalendarPlus size={18} />} Book site visit</button>
  </form>;
}

async function bookVisit(lead: Lead, values: VisitValues, userId: string) {
  const when = fromLocalInput(values.when);
  if (!when) throw new Error("Choose the visit date and time.");
  const { data: booked, error } = await supabase.from("crm_site_visits").insert({ lead_id: lead.id, scheduled_at: when, closing_manager_id: values.closingManagerId || null, created_by: userId }).select("visit_code").single();
  if (error) throw error;
  const code = booked.visit_code;
  const visitAt = new Date(when);
  const reminder = new Date(visitAt);
  reminder.setDate(reminder.getDate() - 1);
  reminder.setHours(11, 0, 0, 0);
  const followUp = reminder > new Date() ? reminder : new Date(Math.max(Date.now(), visitAt.getTime() - 2 * 3_600_000));
  const stage: LeadStage = STAGES_BEFORE_VISIT.includes(lead.stage as LeadStage) ? "visit_scheduled" : (lead.stage as LeadStage);
  const { error: leadError } = await supabase.from("crm_leads").update({
    stage, next_follow_up_at: followUp.toISOString(),
    ...(values.closingManagerId ? { closing_manager_id: values.closingManagerId } : {}),
  }).eq("id", lead.id);
  if (leadError) throw leadError;
  await addActivity({ lead_id: lead.id, kind: "visit", notes: `Site visit booked for ${relativeDay(when)}${code ? ` (code ${code})` : ""}${values.notes.trim() ? `. ${values.notes.trim()}` : ""}`, next_follow_up_at: followUp.toISOString() }, userId);
  if (stage !== lead.stage) await addActivity({ lead_id: lead.id, kind: "stage", stage_to: stage }, userId);
  return `Site visit booked for ${relativeDay(when)}.${code ? ` Visit code ${code}: share it with the client.` : ""}`;
}

// Stage change --------------------------------------------------------------
type StageValues = { stage: LeadStage; reason: string; notes: string };

function StageForm({ lead, busy, onSubmit }: { lead: Lead; busy: boolean; onSubmit: (values: StageValues) => void }) {
  const [values, setValues] = useState<StageValues>({ stage: lead.stage as LeadStage, reason: lead.lost_reason ?? LOST_REASONS[0]!, notes: "" });
  return <form className="crm-lead-form" onSubmit={event => { event.preventDefault(); onSubmit(values); }}>
    <p className="crm-form-hint">Blocking and selling a unit is done from the Units screen. Use this to keep the client's stage right.</p>
    <label>Stage<select value={values.stage} onChange={event => setValues({ ...values, stage: event.target.value as LeadStage })}>{LEAD_STAGES.map(stage => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}</select></label>
    {values.stage === "lost" && <label>Why was this client lost?<select value={values.reason} onChange={event => setValues({ ...values, reason: event.target.value })}>{LOST_REASONS.map(reason => <option key={reason}>{reason}</option>)}</select></label>}
    <label>Note <textarea rows={2} maxLength={1000} value={values.notes} onChange={event => setValues({ ...values, notes: event.target.value })} placeholder="Optional" /></label>
    <button className="crm-primary-button" disabled={busy || (values.stage === lead.stage && !values.notes.trim())}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <Tags size={18} />} Save stage</button>
  </form>;
}

// Edit details and assignment ----------------------------------------------
type EditValues = Pick<Lead, "name" | "email" | "budget" | "location" | "notes" | "source" | "source_detail" | "owner_id" | "closing_manager_id"> & { alt_phone: string; requirement: string[] };

function EditForm({ lead, staff, canAssign, covered, showSource, busy, onSubmit }: { lead: Lead; staff: StaffMember[]; canAssign: boolean; covered: boolean; showSource: boolean; busy: boolean; onSubmit: (values: EditValues) => void }) {
  const [values, setValues] = useState<EditValues>({
    name: lead.name, email: lead.email, budget: lead.budget, location: lead.location, notes: lead.notes, source: lead.source, source_detail: lead.source_detail,
    owner_id: lead.owner_id, closing_manager_id: lead.closing_manager_id, alt_phone: lead.alt_phone ?? "", requirement: lead.requirement,
  });
  const set = (patch: Partial<EditValues>) => setValues(current => ({ ...current, ...patch }));
  const owners = staff.filter(member => member.role && ["tele_caller", "sourcing_manager", "closing_manager", "sales", "site_head", "admin", "manager"].includes(member.role));
  const managers = staff.filter(member => member.role === "closing_manager" || member.role === "sales" || member.role === "site_head");
  return <form className="crm-lead-form crm-lead-grid" onSubmit={event => { event.preventDefault(); onSubmit(values); }}>
    <label>Name<input required maxLength={100} value={values.name} onChange={event => set({ name: event.target.value })} /></label>
    {!covered && <label>Alternate phone<input inputMode="tel" maxLength={16} value={values.alt_phone} onChange={event => set({ alt_phone: event.target.value })} placeholder="Optional" /></label>}
    <fieldset className="crm-choice-row is-wide"><legend>Wants</legend>{UNIT_TYPES.map(type => <label key={type} className={`crm-choice${values.requirement.includes(type) ? " is-checked" : ""}`}>
      <input type="checkbox" checked={values.requirement.includes(type)} onChange={() => set({ requirement: values.requirement.includes(type) ? values.requirement.filter(item => item !== type) : [...values.requirement, type] })} />{type}
    </label>)}</fieldset>
    <label>Budget<input maxLength={60} value={values.budget ?? ""} onChange={event => set({ budget: event.target.value || null })} placeholder="e.g. 45–50 lakh" /></label>
    <label>Lives in<input maxLength={80} value={values.location ?? ""} onChange={event => set({ location: event.target.value || null })} placeholder="Area" /></label>
    {showSource && <><label>Source<select value={values.source} onChange={event => set({ source: event.target.value })}>{LEAD_SOURCES.map(source => <option key={source} value={source}>{SOURCE_LABELS[source]}</option>)}</select></label>
    <label>Source detail<input maxLength={120} value={values.source_detail ?? ""} onChange={event => set({ source_detail: event.target.value || null })} placeholder="CP firm, campaign…" /></label></>}
    <label>Email<input type="email" maxLength={120} value={values.email ?? ""} onChange={event => set({ email: event.target.value || null })} placeholder="Optional" /></label>
    {canAssign && <>
      <label>Handled by<select value={values.owner_id ?? ""} onChange={event => set({ owner_id: event.target.value || null })}><option value="">Nobody yet</option>{owners.map(member => <option key={member.id} value={member.id}>{member.username} · {member.role ? roleShortLabels[member.role] : ""}</option>)}</select></label>
      <label>Closing manager<select value={values.closing_manager_id ?? ""} onChange={event => set({ closing_manager_id: event.target.value || null })}><option value="">Not assigned</option>{managers.map(member => <option key={member.id} value={member.id}>{member.username}</option>)}</select></label>
    </>}
    <label className="is-wide">Notes<textarea rows={2} maxLength={1000} value={values.notes ?? ""} onChange={event => set({ notes: event.target.value || null })} /></label>
    <button className="crm-primary-button is-wide" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <Save size={18} />} Save details</button>
  </form>;
}

async function saveEdit(lead: Lead, values: EditValues, staff: StaffMember[], userId: string) {
  // A covered number is never written back.
  const keepAlt = values.alt_phone.includes("*") || values.alt_phone === (lead.alt_phone ?? "");
  const altPhone = values.alt_phone.trim() ? normalizePhone(values.alt_phone) : null;
  if (!keepAlt && altPhone && !isValidPhone(altPhone)) throw new Error("Alternate phone must be a 10-digit mobile number.");
  const { error } = await supabase.from("crm_leads").update({
    name: values.name.trim(), ...(keepAlt ? {} : { alt_phone: altPhone }), email: values.email, budget: values.budget, location: values.location, notes: values.notes,
    source: values.source, source_detail: values.source_detail, requirement: values.requirement, owner_id: values.owner_id, closing_manager_id: values.closing_manager_id,
  }).eq("id", lead.id);
  if (error) throw error;
  const changes: string[] = [];
  if (values.owner_id !== lead.owner_id) changes.push(`handled by ${staffName(staff, values.owner_id)}`);
  if (values.closing_manager_id !== lead.closing_manager_id) changes.push(`closing manager ${staffName(staff, values.closing_manager_id)}`);
  if (changes.length) await addActivity({ lead_id: lead.id, kind: "assign", notes: `Now ${changes.join(", ")}` }, userId);
  return `Details saved for ${values.name.trim()}.`;
}

/** Site visit form answers, shown only when filled. */
function profileFacts(lead: Lead): [string, string][] {
  const rows: [string, string | null][] = [
    ["Occupation", [optionLabel(OCCUPATIONS, lead.occupation), lead.company, lead.designation].filter(Boolean).join(" · ") || null],
    ["Purpose", optionLabel(PURPOSES, lead.purpose)],
    ["Funding", optionLabel(FUNDING, lead.funding)],
    ["Buying timeline", optionLabel(TIMELINES, lead.timeline)],
    ["Parking", optionLabel(PARKING, lead.parking)],
    ["Heard about us", lead.heard_from.map(value => value === "other" ? lead.heard_other || "Other" : optionLabel(HEARD_FROM, value)).filter(Boolean).join(", ") || null],
    ["Channel partner", [lead.cp_firm, lead.cp_executive, lead.cp_mobile, lead.cp_rera ? `RERA ${lead.cp_rera}` : null].filter(Boolean).join(" · ") || null],
    ["Email", lead.email],
  ];
  return rows.filter((row): row is [string, string] => !!row[1]);
}
