import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, LoaderCircle, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { UNIT_TYPES } from "./units";
import { StageBadge } from "./LeadBadges";
import { hidesPartner, isManagerRole, roleShortLabels, type CrmRole } from "./utils";
import {
  LEAD_SOURCES, SOURCE_LABELS, addActivity, isValidPhone, label, loadLead, lookupPhone, normalizePhone,
  type Lead, type LeadSource, type PhoneMatch, type StaffMember,
} from "./leads";

type Props = {
  role: CrmRole | null;
  userId: string;
  staff: StaffMember[];
  initialPhone?: string;
  defaultSource?: LeadSource | undefined;
  title?: string;
  submitLabel?: string;
  onCreated: (lead: Lead) => Promise<void> | void;
  onOpenExisting?: (leadId: string) => void;
  onCancel?: () => void;
};

/** New client form. Checks the phone number against every lead first. */
export function LeadForm({ role, userId, staff, initialPhone = "", defaultSource, title = "Add a new client", submitLabel = "Add client", onCreated, onOpenExisting, onCancel }: Props) {
  const ownDefault: LeadSource = defaultSource ?? (role === "tele_caller" ? "tele_calling" : role === "sourcing_manager" ? "channel_partner" : role === "receptionist" ? "walk_in" : "walk_in");
  const [phone, setPhone] = useState(initialPhone);
  const [name, setName] = useState("");
  const [source, setSource] = useState<LeadSource>(ownDefault);
  const [sourceDetail, setSourceDetail] = useState("");
  const [requirement, setRequirement] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const canChooseOwner = isManagerRole(role) || role === "receptionist";
  const selfOwns = role === "tele_caller" || role === "sourcing_manager" || role === "closing_manager" || role === "sales";
  const [ownerId, setOwnerId] = useState(selfOwns ? userId : "");
  const [match, setMatch] = useState<PhoneMatch | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const digits = normalizePhone(phone);
  const owners = staff.filter(member => member.role && ["tele_caller", "sourcing_manager", "closing_manager", "sales", "site_head", "admin", "manager"].includes(member.role));

  useEffect(() => {
    setMatch(null);
    if (digits.length !== 10) return;
    let active = true;
    setChecking(true);
    lookupPhone(digits).then(found => { if (active) setMatch(found); }).catch(() => undefined).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [digits]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!isValidPhone(digits)) { setError("Enter a 10-digit mobile number."); return; }
    if (match) { setError("This number is already in the CRM."); return; }
    setBusy(true);
    setError("");
    const { data, error: insertError } = await supabase.from("crm_leads").insert({
      name: name.trim(), phone: digits, source, source_detail: sourceDetail.trim() || null, requirement, budget: budget.trim() || null,
      location: location.trim() || null, notes: notes.trim() || null, owner_id: ownerId || null, created_by: userId,
      next_follow_up_at: source === "walk_in" ? null : new Date().toISOString(),
    }).select("id").single();
    if (insertError || !data) {
      setBusy(false);
      setError(insertError?.code === "23505" ? "This number was just added by someone else. Search it again." : insertError?.message ?? "Could not add the client.");
      return;
    }
    try { await addActivity({ lead_id: data.id, kind: "created", notes: `${label(SOURCE_LABELS, source)}${sourceDetail.trim() ? ` · ${sourceDetail.trim()}` : ""}` }, userId); } catch { /* history is best effort */ }
    setBusy(false);
    const saved = await loadLead(data.id).catch(() => null);
    if (!saved) { setError("The client was added. Refresh the page to see them."); return; }
    await onCreated(saved);
  }

  return <form className="crm-lead-form crm-lead-grid crm-new-lead" onSubmit={event => void submit(event)}>
    <div className="crm-form-title is-wide"><h3>{title}</h3>{onCancel && <button type="button" className="crm-icon-button" onClick={onCancel} aria-label="Close form"><X size={18} /></button>}</div>
    <label className="is-wide"><span className="crm-label-row">Mobile number <small>checked for duplicates first</small></span>
      <input autoFocus inputMode="tel" required maxLength={16} value={phone} onChange={event => setPhone(event.target.value)} placeholder="10-digit mobile" />
    </label>
    {checking && <p className="crm-form-hint is-wide"><LoaderCircle className="crm-spin" size={14} /> Checking…</p>}
    {match && <div className="crm-duplicate is-wide" role="alert">
      <AlertTriangle size={18} />
      <div><strong>Already in the CRM: {match.name}</strong> <StageBadge stage={match.stage} />
        <p>{hidesPartner(role) ? "Handled by" : `${label(SOURCE_LABELS, match.source)}${match.source_detail ? ` · ${match.source_detail}` : ""} · handled by`} {match.owner_name ?? "nobody yet"}{match.closing_manager_name ? ` · closing manager ${match.closing_manager_name}` : ""}</p>
      </div>
      {onOpenExisting && <button type="button" className="crm-secondary-button" onClick={() => onOpenExisting(match.lead_id)}>Open</button>}
    </div>}
    {!match && <>
      <label>Client name<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="Full name" /></label>
      <label>Source<select value={source} onChange={event => setSource(event.target.value as LeadSource)}>{LEAD_SOURCES.map(item => <option key={item} value={item}>{SOURCE_LABELS[item]}</option>)}</select></label>
      <label>{source === "channel_partner" ? "Channel partner firm" : "Source detail"}<input required={source === "channel_partner"} maxLength={120} value={sourceDetail} onChange={event => setSourceDetail(event.target.value)} placeholder={source === "channel_partner" ? "CP firm name" : "Campaign, referred by…"} /></label>
      <fieldset className="crm-choice-row"><legend>Wants</legend>{UNIT_TYPES.map(type => <label key={type} className={`crm-choice${requirement.includes(type) ? " is-checked" : ""}`}>
        <input type="checkbox" checked={requirement.includes(type)} onChange={() => setRequirement(current => current.includes(type) ? current.filter(item => item !== type) : [...current, type])} />{type}
      </label>)}</fieldset>
      <label>Budget<input maxLength={60} value={budget} onChange={event => setBudget(event.target.value)} placeholder="e.g. 45–50 lakh" /></label>
      <label>Lives in<input maxLength={80} value={location} onChange={event => setLocation(event.target.value)} placeholder="Area" /></label>
      {canChooseOwner && <label>Handled by<select value={ownerId} onChange={event => setOwnerId(event.target.value)}><option value="">Nobody yet</option>{owners.map(member => <option key={member.id} value={member.id}>{member.username} · {member.role ? roleShortLabels[member.role] : ""}</option>)}</select></label>}
      <label className="is-wide">Notes<textarea rows={2} maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Optional" /></label>
    </>}
    {error && <p className="crm-form-error is-wide" role="alert">{error}</p>}
    {!match && <button className="crm-primary-button is-wide" disabled={busy || checking}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <UserPlus size={18} />} {submitLabel}</button>}
  </form>;
}
