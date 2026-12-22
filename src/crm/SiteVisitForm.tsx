import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, KeyRound, LoaderCircle, Lock, MonitorSmartphone, ShieldCheck, Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { CrmRole } from "./utils";
import type { LeadData } from "./useLeadData";
import {
  BUDGET_RANGES, CONFIGURATIONS, FUNDING, HEARD_FROM, OCCUPATIONS, PARKING, PURPOSES, SALUTATIONS, THROUGH_SOURCE, TIMELINES, VISIT_THROUGH, VISIT_TYPES,
  addActivity, formatPhone, fromLocalInput, isValidPhone, isVisitCode, loadLead, normalizePhone, normalizeVisitCode, optionLabel, staffName, toLocalInput,
  type Lead, type LeadStage, type SiteVisit, type StaffMember, type VisitThrough,
} from "./leads";

export type SiteVisitFormMode = "staff" | "client";

type Props = {
  data: LeadData;
  role: CrmRole | null;
  userId: string;
  initialMode: SiteVisitFormMode;
  initialLeadId?: string | undefined;
  initialVisitId?: string | undefined;
  onClose: () => void;
  onMessage: (message: string) => void;
};

type Values = {
  code: string; visitType: string; through: VisitThrough; heardFrom: string[]; heardOther: string;
  salutation: string; name: string; phone: string; whatsapp: string; email: string; location: string;
  occupation: string; company: string; designation: string;
  configurations: string[]; parking: string; purpose: string; funding: string; budgetRange: string; timeline: string; notes: string;
  cpId: string; cpFirm: string; cpExecutive: string; cpMobile: string; cpRera: string;
  temperature: string; followUp: string; sourcingManagerId: string; closingManagerId: string; feedback: string;
  consent: boolean;
};
type Key = keyof Values;

const EMPTY: Values = {
  code: "", visitType: "first", through: "DR", heardFrom: [], heardOther: "",
  salutation: "", name: "", phone: "", whatsapp: "", email: "", location: "", occupation: "", company: "", designation: "",
  configurations: [], parking: "", purpose: "", funding: "", budgetRange: "", timeline: "", notes: "",
  cpId: "", cpFirm: "", cpExecutive: "", cpMobile: "", cpRera: "",
  temperature: "", followUp: "", sourcingManagerId: "", closingManagerId: "", feedback: "", consent: false,
};

const BEFORE_VISIT: LeadStage[] = ["new", "contacted", "interested", "visit_scheduled", "lost"];
const SOURCE_THROUGH: Record<string, VisitThrough> = { channel_partner: "CP", tele_calling: "CL", sourcing: "ST", closing: "CT" };
const CONSENT_TEXT = "I confirm that the details provided above are accurate and authorize the Central Maxima developer desk and its authorized mandate representatives to contact me via Phone Call, WhatsApp, SMS, or Email regarding this project, pricing updates, and site visit follow-ups. I understand I may opt out at any time.";

/** What we already know about a client, in form fields. Empty values are left out. */
function knownValues(lead: Lead, visit: SiteVisit | null, visits: SiteVisit[], staff: StaffMember[]): Partial<Values> {
  const earlier = visits.some(item => item.lead_id === lead.id && item.id !== visit?.id && (item.status === "done" || item.status === "checked_in"));
  const ownerIsSourcing = staff.find(member => member.id === lead.owner_id)?.role === "sourcing_manager";
  const all: Partial<Values> = {
    code: visit?.visit_code ?? "",
    visitType: visit?.visit_type ?? (earlier ? "revisit" : "first"),
    through: (visit?.visited_through as VisitThrough | null) ?? SOURCE_THROUGH[lead.source] ?? "DR",
    heardFrom: lead.heard_from, heardOther: lead.heard_other ?? "",
    salutation: lead.salutation ?? "", name: lead.name, phone: lead.phone, whatsapp: lead.whatsapp ?? "", email: lead.email ?? "", location: lead.location ?? "",
    occupation: lead.occupation ?? "", company: lead.company ?? "", designation: lead.designation ?? "",
    configurations: lead.requirement, parking: lead.parking ?? "", purpose: lead.purpose ?? "", funding: lead.funding ?? "",
    budgetRange: lead.budget_range ?? "", timeline: lead.timeline ?? "", notes: lead.notes ?? "",
    cpId: visit?.cp_id ?? (lead.cp_id && lead.cp_tag_until && (lead.cp_tag_until === "infinity" || new Date(lead.cp_tag_until) > new Date()) ? lead.cp_id : ""),
    cpFirm: lead.cp_firm ?? (lead.source === "channel_partner" ? lead.source_detail ?? "" : ""), cpExecutive: lead.cp_executive ?? "", cpMobile: lead.cp_mobile ?? "", cpRera: lead.cp_rera ?? "",
    temperature: lead.temperature ?? "", followUp: lead.next_follow_up_at ? toLocalInput(new Date(lead.next_follow_up_at)) : "",
    sourcingManagerId: lead.sourcing_manager_id ?? (ownerIsSourcing ? lead.owner_id ?? "" : ""),
    closingManagerId: visit?.closing_manager_id ?? lead.closing_manager_id ?? "", feedback: visit?.feedback ?? "",
    consent: !!visit?.consent_at,
  };
  return Object.fromEntries(Object.entries(all).filter(([, value]) => Array.isArray(value) ? value.length > 0 : value !== "" && value !== false)) as Partial<Values>;
}

function errorText(cause: unknown) {
  if (cause instanceof Error) return cause.message;
  if (typeof cause === "object" && cause && "message" in cause) return String((cause as { message: unknown }).message);
  return "Could not save. Please try again.";
}

/** Site Visit & Client Profiling Form, for the reception PC and for a client tablet. */
export function SiteVisitForm({ data, role, userId, initialMode, initialLeadId, initialVisitId, onClose, onMessage }: Props) {
  const [mode, setMode] = useState<SiteVisitFormMode>(initialMode);
  const [values, setValues] = useState<Values>(EMPTY);
  const [lead, setLead] = useState<Lead | null>(null);
  const [visit, setVisit] = useState<SiteVisit | null>(null);
  const [prefilled, setPrefilled] = useState<Set<Key>>(new Set());
  const [codeState, setCodeState] = useState<"idle" | "loading" | "found" | "missing">("idle");
  // gate: enter a code or start without one; form: the form itself; done: client thank-you.
  const [stage, setStage] = useState<"gate" | "form" | "done">(initialLeadId || initialVisitId ? "form" : "gate");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const lookedUpCode = useRef("");
  const [partners, setPartners] = useState<{ id: string; firm_name: string; contact_name: string; mobile: string; rera_no: string | null }[]>([]);
  useEffect(() => {
    void supabase.from("crm_channel_partners").select("id, firm_name, contact_name, mobile, rera_no").eq("status", "active").order("firm_name").limit(2000)
      .then(({ data: rows }) => setPartners(rows ?? []));
  }, []);
  const shellRef = useRef<HTMLDivElement>(null);
  // A new step or mode starts at the top of the screen.
  useEffect(() => { shellRef.current?.scrollTo({ top: 0, behavior: "smooth" }); }, [mode, stage]);
  const jumpTo = (id: string) => shellRef.current?.querySelector(`#svf-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const isClient = mode === "client";
  const canOffice = role === "admin" || role === "site_head" || role === "manager" || role === "receptionist";

  /** Loads a client (and visit) into the form, keeping anything already typed. */
  function applyRecord(nextLead: Lead, nextVisit: SiteVisit | null) {
    const known = knownValues(nextLead, nextVisit, data.visits, data.staff);
    setLead(nextLead);
    setVisit(nextVisit);
    setValues(current => {
      const merged = { ...current };
      for (const [key, value] of Object.entries(known) as [Key, Values[Key]][]) {
        const now = current[key];
        const untouched = Array.isArray(now) ? now.length === 0 : now === "" || now === false || now === EMPTY[key];
        if (untouched) (merged as Record<Key, unknown>)[key] = value;
      }
      return merged;
    });
    setPrefilled(new Set(Object.keys(known) as Key[]));
  }

  // Opened from a visit or a client on the Reception screen.
  useEffect(() => {
    const startVisit = initialVisitId ? data.visits.find(item => item.id === initialVisitId) ?? null : null;
    const startLead = data.leads.find(item => item.id === (startVisit?.lead_id ?? initialLeadId)) ?? null;
    if (startLead) {
      const today = startVisit ?? data.visits.find(item => item.lead_id === startLead.id && item.status === "scheduled" && new Date(item.scheduled_at).toDateString() === new Date().toDateString()) ?? null;
      applyRecord(startLead, today);
      if (today?.visit_code) { lookedUpCode.current = today.visit_code; setCodeState("found"); }
    }
    // Runs once when the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Visit code: fill the form from the booked visit.
  useEffect(() => {
    const code = values.code;
    if (!isVisitCode(code) || code === lookedUpCode.current) { if (code.length < 6 && codeState !== "idle" && !lead) setCodeState("idle"); return; }
    lookedUpCode.current = code;
    setCodeState("loading");
    void (async () => {
      const { data: found } = await supabase.from("crm_site_visits").select("*").eq("visit_code", code).maybeSingle();
      if (!found) { setCodeState("missing"); return; }
      const foundLead = data.leads.find(item => item.id === found.lead_id)
        ?? await loadLead(found.lead_id);
      if (!foundLead) { setCodeState("missing"); return; }
      applyRecord(foundLead, found);
      setCodeState("found");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.code]);

  // Mobile number of a client already in the CRM: fill from their record.
  const phoneDigits = normalizePhone(values.phone);
  const phoneMatch = !lead && phoneDigits.length === 10 ? data.leads.find(item => item.phone === phoneDigits || item.alt_phone === phoneDigits) ?? null : null;
  useEffect(() => {
    if (!phoneMatch) return;
    const today = data.visits.find(item => item.lead_id === phoneMatch.id && item.status === "scheduled" && new Date(item.scheduled_at).toDateString() === new Date().toDateString()) ?? null;
    applyRecord(phoneMatch, today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneMatch?.id]);

  const set = <K extends Key>(key: K, value: Values[K]) => { setValues(current => ({ ...current, [key]: value })); setError(""); };
  const toggle = (key: "heardFrom" | "configurations", value: string) => set(key, values[key].includes(value) ? values[key].filter(item => item !== value) : [...values[key], value]);

  const managers = useMemo(() => data.staff.filter(member => member.role === "closing_manager" || member.role === "sales" || member.role === "site_head"), [data.staff]);
  const sourcing = useMemo(() => data.staff.filter(member => member.role === "sourcing_manager"), [data.staff]);
  const busyManagers = useMemo(() => new Set(data.visits.filter(item => item.status === "checked_in" && item.id !== visit?.id).map(item => item.closing_manager_id)), [data.visits, visit?.id]);

  const sections = [
    { id: "visit", title: "Visit & sourcing", done: !!values.visitType && !!values.through },
    { id: "client", title: "Client profile", done: !!values.name.trim() && isValidPhone(values.phone) },
    { id: "needs", title: "Requirement & budget", done: values.configurations.length > 0 && !!values.budgetRange },
    ...(values.through === "CP" ? [{ id: "cp", title: "Channel partner", done: !!values.cpFirm.trim() }] : []),
    ...(canOffice ? [{ id: "office", title: "Sales desk", done: !!values.temperature && !!values.closingManagerId }] : []),
    { id: "consent", title: "Consent", done: values.consent },
  ];

  function problems(scope: "all" | "about" | "home") {
    if (scope !== "home") {
      if (!values.name.trim()) return "Please enter the client's full name.";
      if (!isValidPhone(values.phone)) return "Please enter a valid 10-digit mobile number.";
      if (values.whatsapp && !isValidPhone(values.whatsapp)) return "The WhatsApp number does not look right.";
      if (values.through === "CP" && !values.cpFirm.trim()) return "Please enter the channel partner's firm name.";
      if (values.cpMobile && !isValidPhone(values.cpMobile)) return "The channel partner's mobile number does not look right.";
    }
    if (scope === "all" && !values.consent) return "The client's consent is needed before saving.";
    return "";
  }

  async function save() {
    const problem = problems("all");
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    try {
      const now = new Date().toISOString();
      const phone = normalizePhone(values.phone);
      const office = canOffice && !isClient;
      const profile = {
        salutation: values.salutation || null, name: values.name.trim(), whatsapp: values.whatsapp ? normalizePhone(values.whatsapp) : null,
        email: values.email.trim() || null, location: values.location.trim() || null, occupation: values.occupation || null,
        company: values.company.trim() || null, designation: values.designation.trim() || null,
        requirement: values.configurations, parking: values.parking || null, purpose: values.purpose || null, funding: values.funding || null,
        budget_range: values.budgetRange || null, budget: optionLabel(BUDGET_RANGES, values.budgetRange) ?? lead?.budget ?? null, timeline: values.timeline || null,
        heard_from: values.through === "DR" ? values.heardFrom : [], heard_other: values.through === "DR" && values.heardFrom.includes("other") ? values.heardOther.trim() || null : null,
        cp_firm: values.cpFirm.trim() || null, cp_executive: values.cpExecutive.trim() || null, cp_mobile: values.cpMobile ? normalizePhone(values.cpMobile) : null, cp_rera: values.cpRera.trim() || null,
        notes: values.notes.trim() || null, consent_at: lead?.consent_at ?? now,
        ...(office ? {
          temperature: values.temperature || null, next_follow_up_at: fromLocalInput(values.followUp),
          sourcing_manager_id: values.sourcingManagerId || null, closing_manager_id: values.closingManagerId || lead?.closing_manager_id || null,
        } : {}),
      };

      let saved: Lead;
      if (lead) {
        const stage: LeadStage = BEFORE_VISIT.includes(lead.stage as LeadStage) ? "visited" : (lead.stage as LeadStage);
        const { data: row, error: leadError } = await supabase.from("crm_leads").update({ ...profile, stage, ...(stage === "visited" ? { lost_reason: null } : {}) }).eq("id", lead.id).select("id").single();
        if (leadError) throw leadError;
        saved = await loadLead(row.id) ?? lead;
        if (stage !== lead.stage) await addActivity({ lead_id: lead.id, kind: "stage", stage_to: stage }, userId);
      } else {
        const source = THROUGH_SOURCE[values.through];
        const { data: row, error: leadError } = await supabase.from("crm_leads").insert({
          ...profile, phone, source, source_detail: values.through === "CP" ? values.cpFirm.trim() || null : null, stage: "visited", created_by: userId,
          owner_id: values.through === "ST" && values.sourcingManagerId ? values.sourcingManagerId : null,
        }).select("id").single();
        if (leadError) throw leadError.code === "23505" ? new Error("This mobile number is already in the CRM. Clear it and type it again to load that client.") : leadError;
        const created = await loadLead(row.id);
        if (!created) throw new Error("The client was saved. Refresh the page to continue.");
        saved = created;
        await addActivity({ lead_id: saved.id, kind: "created", notes: "Registered at reception with the site visit form" }, userId);
      }

      const visitFields = {
        visited_through: values.through, visit_type: values.visitType || null, cp_id: values.through === "CP" ? values.cpId || null : null, consent_at: visit?.consent_at ?? now, profile_done_at: now,
        ...(office ? { closing_manager_id: values.closingManagerId || null, feedback: values.feedback.trim() || null } : {}),
      };
      let savedVisit: SiteVisit;
      if (visit) {
        const { data: row, error: visitError } = await supabase.from("crm_site_visits").update({
          ...visitFields, status: visit.status === "scheduled" || visit.status === "no_show" ? "checked_in" : visit.status, checked_in_at: visit.checked_in_at ?? now,
        }).eq("id", visit.id).select("*").single();
        if (visitError) throw visitError;
        savedVisit = row;
      } else {
        const { data: row, error: visitError } = await supabase.from("crm_site_visits").insert({
          ...visitFields, lead_id: saved.id, scheduled_at: now, status: "checked_in", checked_in_at: now, created_by: userId,
        }).select("*").single();
        if (visitError) throw visitError;
        savedVisit = row;
      }
      if (!visit || !visit.profile_done_at) {
        const cm = savedVisit.closing_manager_id ? `, with ${staffName(data.staff, savedVisit.closing_manager_id)}` : "";
        await addActivity({ lead_id: saved.id, kind: "visit", notes: `Arrived at site (visit ${savedVisit.visit_code ?? ""})${cm}. Site visit form filled.` }, userId);
      }
      if (office && values.feedback.trim() && values.feedback.trim() !== (visit?.feedback ?? "")) {
        await addActivity({ lead_id: saved.id, kind: "note", notes: `Visit feedback: ${values.feedback.trim()}`, temperature: values.temperature || null }, userId);
      }

      setLead(saved);
      setVisit(savedVisit);
      lookedUpCode.current = savedVisit.visit_code ?? "";
      setValues(current => ({ ...current, code: savedVisit.visit_code ?? current.code }));
      await data.reload();
      if (isClient) { setSavedCode(savedVisit.visit_code); setStage("done"); }
      else { onMessage(`${saved.name}'s site visit form is saved. Visit code ${savedVisit.visit_code}.`); onClose(); }
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }


  // Pieces -----------------------------------------------------------------
  const filled = (key: Key) => prefilled.has(key) && (Array.isArray(values[key]) ? (values[key] as string[]).length > 0 : !!values[key]);
  const field = (key: Key, text: string, input: ReactNode, wide = false) => <label className={`svf-field${wide ? " is-wide" : ""}${filled(key) ? " is-prefilled" : ""}`}>
    <span>{text}{filled(key) && <i title="Filled from the visit code or earlier record"><Sparkles size={11} /></i>}</span>{input}
  </label>;
  const chips = (key: Key, options: { value: string; label: string }[], multiple = false) => <div className={`svf-chips${filled(key) ? " is-prefilled" : ""}`} role={multiple ? "group" : "radiogroup"}>
    {options.map(option => {
      const on = multiple ? (values[key] as string[]).includes(option.value) : values[key] === option.value;
      return <button type="button" key={option.value} className={on ? "is-on" : ""} aria-pressed={on}
        onClick={() => multiple ? toggle(key as "heardFrom" | "configurations", option.value) : set(key, (on && key !== "through" && key !== "visitType" ? "" : option.value) as Values[typeof key])}>
        <span className="svf-tick">{on && <Check size={12} strokeWidth={3} />}</span>{option.label}
      </button>;
    })}
  </div>;
  const group = (key: Key, text: string, body: ReactNode) => <div className={`svf-group${filled(key) ? " is-prefilled" : ""}`}><p className="svf-group-label">{text}{filled(key) && <i><Sparkles size={11} /></i>}</p>{body}</div>;
  const text = (key: Key, props: Record<string, unknown> = {}) => <input value={values[key] as string} onChange={event => set(key, event.target.value as Values[typeof key])} {...props} />;

  const codeBox = <div className={`svf-code is-${codeState}`}>
    <div className="svf-code-copy">
      <p className="svf-kicker"><KeyRound size={14} /> VISIT CODE</p>
      <h3>{codeState === "found" ? `Welcome${lead ? `, ${optionLabel(SALUTATIONS, lead.salutation) ?? ""} ${lead.name}`.replace(/\s+/g, " ") : ""}` : "Have a visit code?"}</h3>
      <p>{codeState === "found" ? `Details from the booking are filled in and marked with a spark. Please check them.`
        : codeState === "missing" ? "No booked visit has this code. Please check it, or start without a code."
        : "Type the 6-character code shared at booking, like CP1234."}</p>
    </div>
    <label className="svf-code-cells" aria-label="Visit code">
      <input value={values.code} disabled={!!visit?.visit_code && codeState === "found"} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={6}
        onChange={event => set("code", normalizeVisitCode(event.target.value))} />
      {Array.from({ length: 6 }, (_, index) => <span key={index} className={`${index < 2 ? "is-letter" : ""}${index === values.code.length ? " is-caret" : ""}`}>{values.code[index] ?? ""}</span>)}
      {codeState === "loading" && <LoaderCircle className="crm-spin svf-code-state" size={20} />}
      {codeState === "found" && <BadgeCheck className="svf-code-state is-ok" size={22} />}
    </label>
  </div>;

  const visitSection = <>
    {group("visitType", "Visit type", chips("visitType", VISIT_TYPES))}
    {group("through", "Visited through", chips("through", VISIT_THROUGH.map(option => ({ value: option.value, label: `${option.label} (${option.value})` }))))}
    {values.through === "DR" && group("heardFrom", "How did you hear about us?", <>{chips("heardFrom", HEARD_FROM, true)}
      {values.heardFrom.includes("other") && <div className="svf-grid">{field("heardOther", "Please tell us where", text("heardOther", { maxLength: 120, placeholder: "e.g. Friend at office" }), true)}</div>}</>)}
  </>;

  const clientSection = <div className="svf-grid">
    {field("salutation", "Title", <select value={values.salutation} onChange={event => set("salutation", event.target.value)}><option value="">—</option>{SALUTATIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>)}
    {field("name", "Full name", text("name", { maxLength: 100, placeholder: "As on ID", autoComplete: "off" }))}
    {field("phone", "Mobile number", <input inputMode="tel" maxLength={16} value={lead ? formatPhone(lead.phone) : values.phone} readOnly={!!lead} onChange={event => set("phone", event.target.value)} placeholder="10-digit mobile" />)}
    {field("whatsapp", "WhatsApp number", <div className="svf-inline">
      <input inputMode="tel" maxLength={16} value={values.whatsapp} onChange={event => set("whatsapp", event.target.value)} placeholder="If different" />
      <button type="button" className="svf-mini" onClick={() => set("whatsapp", normalizePhone(lead?.phone ?? values.phone))}>Same as mobile</button>
    </div>)}
    {field("email", "Email address", text("email", { type: "email", maxLength: 120, placeholder: "name@example.com" }))}
    {field("location", "Current locality / city", text("location", { maxLength: 80, placeholder: "e.g. Dombivli East" }))}
    <div className="svf-field is-wide">{group("occupation", "Occupation", chips("occupation", OCCUPATIONS))}</div>
    {field("company", "Company / business", text("company", { maxLength: 120 }))}
    {field("designation", "Designation / industry", text("designation", { maxLength: 120 }))}
  </div>;

  const needsSection = <>
    {group("configurations", "Configuration", chips("configurations", CONFIGURATIONS.map(item => ({ value: item, label: item })), true))}
    {group("parking", "Parking preference", chips("parking", PARKING))}
    <div className="svf-pair">
      {group("purpose", "Purpose of purchase", chips("purpose", PURPOSES))}
      {group("funding", "Funding source", chips("funding", FUNDING))}
    </div>
    {group("budgetRange", "Budget range", chips("budgetRange", BUDGET_RANGES))}
    {group("timeline", "Buying timeline", chips("timeline", TIMELINES))}
    <div className="svf-grid">{field("notes", "Preferences / notes", <textarea rows={3} maxLength={1000} value={values.notes} onChange={event => set("notes", event.target.value)} placeholder="Floor, view, vastu, anything that matters" />, true)}</div>
  </>;

  const taggedTo = lead?.cp_id && lead.cp_tag_until && (lead.cp_tag_until === "infinity" || new Date(lead.cp_tag_until) > new Date()) ? partners.find(item => item.id === lead.cp_id) : undefined;
  const cpSection = <div className="svf-grid">
    {partners.length > 0 && <div className={`svf-field is-wide${filled("cpId") ? " is-prefilled" : ""}`}>
      <span>Registered partner</span>
      <select aria-label="Registered partner" value={values.cpId} onChange={event => {
        const picked = partners.find(item => item.id === event.target.value);
        setValues(current => ({ ...current, cpId: picked?.id ?? "", ...(picked ? { cpFirm: picked.firm_name, cpExecutive: current.cpExecutive || picked.contact_name, cpMobile: picked.mobile, cpRera: picked.rera_no ?? current.cpRera } : {}) }));
      }}>
        <option value="">Not in our list</option>
        {partners.map(item => <option key={item.id} value={item.id}>{item.firm_name} · {item.contact_name}</option>)}
      </select>
      {taggedTo && values.cpId && values.cpId !== taggedTo.id ? <small className="svf-warn">This client is tagged to {taggedTo.firm_name}{lead?.cp_tag_until && lead.cp_tag_until !== "infinity" ? ` until ${new Date(lead.cp_tag_until).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}. Saving moves the client to {partners.find(item => item.id === values.cpId)?.firm_name}; the change is kept in the history.</small>
        : values.cpId ? <small>The client is tagged to this partner for 45 days from today.</small>
          : <small>Pick the partner so the client is tagged to them and their brokerage is tracked.</small>}
    </div>}
    {field("cpFirm", "CP firm name", text("cpFirm", { maxLength: 120 }))}
    {field("cpExecutive", "CP executive name", text("cpExecutive", { maxLength: 80 }))}
    {field("cpMobile", "CP mobile number", text("cpMobile", { inputMode: "tel", maxLength: 16 }))}
    {field("cpRera", "MahaRERA reg. no.", text("cpRera", { maxLength: 40, placeholder: "A5xxxxxxxxx" }))}
  </div>;

  const officeSection = <>
    {group("temperature", "Lead temperature", chips("temperature", [{ value: "hot", label: "Hot" }, { value: "warm", label: "Warm" }, { value: "cold", label: "Cold" }]))}
    <div className="svf-grid">
      {field("closingManagerId", "Closing manager (attended by)", <select value={values.closingManagerId} onChange={event => set("closingManagerId", event.target.value)}>
        <option value="">Choose…</option>
        {managers.map(member => <option key={member.id} value={member.id}>{member.username}{busyManagers.has(member.id) ? " · with a client" : " · free"}</option>)}
      </select>)}
      {field("sourcingManagerId", "Sourcing manager", <select value={values.sourcingManagerId} onChange={event => set("sourcingManagerId", event.target.value)}>
        <option value="">None</option>
        {sourcing.map(member => <option key={member.id} value={member.id}>{member.username}</option>)}
      </select>)}
      {field("followUp", "Next follow-up", <input type="datetime-local" value={values.followUp} onChange={event => set("followUp", event.target.value)} />)}
      {field("feedback", "Client feedback / key objections", <textarea rows={3} maxLength={1000} value={values.feedback} onChange={event => set("feedback", event.target.value)} placeholder="Can be filled after the visit" />, true)}
    </div>
  </>;

  const consentSection = <div className={`svf-consent${values.consent ? " is-on" : ""}`}>
    <p><ShieldCheck size={18} /> <strong>Communication & data privacy consent</strong></p>
    <p>{CONSENT_TEXT}</p>
    <button type="button" className="svf-agree" aria-pressed={values.consent} onClick={() => set("consent", !values.consent)}>
      <span className="svf-tick">{values.consent && <Check size={14} strokeWidth={3} />}</span>{isClient ? "I agree" : "Client agrees"}
    </button>
  </div>;

  const header = <header className="svf-top">
    <div>
      <p className="svf-kicker is-gold">CENTRAL MAXIMA · KALYANPHATA, SHIL, THANE · RERA APPROVED</p>
      <h2>Site Visit <em>&amp;</em> Client Profile</h2>
    </div>
    <div className="svf-top-actions">
      {isClient
        ? <button type="button" className="svf-staff-switch" onClick={() => setMode("staff")}><Lock size={14} /> Reception</button>
        : <button type="button" className="svf-staff-switch" onClick={() => setMode("client")}><MonitorSmartphone size={15} /> Client tablet mode</button>}
      {!isClient && <button type="button" className="svf-close" onClick={onClose} aria-label="Close form"><X size={20} /></button>}
    </div>
  </header>;

  const number = (index: number) => String(index + 1).padStart(2, "0");
  const prefilledCount = [...prefilled].filter(key => key !== "code").length;
  const sectionBody = (id: string) => <>
    {id === "visit" && visitSection}
    {id === "client" && clientSection}
    {id === "needs" && needsSection}
    {id === "cp" && cpSection}
    {id === "office" && officeSection}
    {id === "consent" && consentSection}
  </>;

  // First screen: a visit code, or start without one ----------------------
  if (stage === "gate") {
    return <div ref={shellRef} className={`svf-shell${isClient ? " is-client" : ""}`} role="dialog" aria-modal="true" aria-label="Site visit form">
      {header}
      <main className="svf-client">
        <section className="svf-card svf-welcome">
          <p className="svf-kicker">{isClient ? "WELCOME TO CENTRAL MAXIMA" : "NEW SITE VISIT"}</p>
          <h3 className="svf-display">{isClient ? <>We're glad you're <em>here.</em></> : <>Who's <em>visiting?</em></>}</h3>
          <p className="svf-lede">{isClient ? "If our team shared a visit code with you, enter it below and your details will be ready. No code? That's fine too." : "Enter the visit code from the booking to fill the form, or start without one for a walk-in."}</p>
          {codeBox}
          <div className="svf-gate-actions">
            <button type="button" className="svf-primary" disabled={codeState !== "found"} onClick={() => setStage("form")}><KeyRound size={18} /> Continue with code</button>
            <span className="svf-or">or</span>
            <button type="button" className="svf-ghost is-strong" onClick={() => { setValues(current => ({ ...current, code: "" })); setStage("form"); }}>Start without code <ArrowRight size={17} /></button>
          </div>
        </section>
      </main>
    </div>;
  }

  // Client tablet mode: one scrolling page, no office part ----------------
  if (isClient) {
    const clientSections = sections.filter(section => section.id !== "office");
    return <div ref={shellRef} className="svf-shell is-client" role="dialog" aria-modal="true" aria-label="Site visit form">
      {header}
      <main className="svf-client">
        {stage === "done" ? <section className="svf-card svf-thanks">
          <span className="svf-seal"><Check size={34} /></span>
          <h3 className="svf-display">Thank you, <em>{values.name.split(" ")[0]}.</em></h3>
          <p className="svf-lede">Your visit is registered{savedCode ? <> under code <b className="svf-code-chip">{savedCode}</b></> : null}. Our team will be with you in a moment.</p>
          <p className="svf-handback">Please hand the tablet back to reception.</p>
          {canOffice && <button type="button" className="svf-ghost" onClick={() => { setMode("staff"); setStage("form"); }}><Lock size={14} /> Reception: complete the sales desk part</button>}
        </section> : <>
          {codeState === "found" && <p className="svf-welcome-strip"><BadgeCheck size={18} /> Welcome{lead ? `, ${lead.name}` : ""}. Your details from the booking are filled in. Please check them.</p>}
          {clientSections.map((section, index) => <section key={section.id} className="svf-card">
            <div className="svf-card-head"><span className="svf-num">{number(index)}</span><h3 className="svf-card-title">{section.title}</h3></div>
            {sectionBody(section.id)}
          </section>)}
          {error && <p className="svf-error" role="alert">{error}</p>}
          <nav className="svf-client-nav">
            <button type="button" className="svf-ghost" onClick={() => { setError(""); setStage("gate"); }}><ArrowLeft size={16} /> Back</button>
            <button type="button" className="svf-primary" disabled={busy || !values.consent} onClick={() => void save()}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <Check size={18} />} Submit</button>
          </nav>
        </>}
      </main>
    </div>;
  }

  // Reception (full form) --------------------------------------------------
  return <div ref={shellRef} className="svf-shell" role="dialog" aria-modal="true" aria-label="Site visit form">
    {header}
    <div className="svf-body">
      <main className="svf-main">
        {sections.map((section, index) => <section key={section.id} id={`svf-${section.id}`} className="svf-card">
          <div className="svf-card-head"><span className="svf-num">{number(index)}</span><h3 className="svf-card-title">{section.title}</h3>
            {section.id === "office" && <span className="svf-office-tag"><Lock size={12} /> Office use only</span>}
            {section.id === "cp" && <span className="svf-office-tag">Tagging & protection</span>}</div>
          {sectionBody(section.id)}
        </section>)}
      </main>
      <aside className="svf-rail">
        <div className="svf-rail-card">
          <p className="svf-kicker">THIS VISIT</p>
          <h4>{values.name.trim() || "New visitor"}</h4>
          <p className="svf-rail-meta">{lead ? "Registered client" : "Not in the CRM yet"}{values.code && isVisitCode(values.code) ? <> · <b className="svf-code-chip">{values.code}</b></> : null}</p>
          {!visit?.visit_code && <button type="button" className="svf-link" onClick={() => setStage("gate")}><KeyRound size={13} /> Enter a visit code</button>}
          {prefilledCount > 0 && <p className="svf-rail-note"><Sparkles size={13} /> {prefilledCount} details filled from {codeState === "found" ? "the visit code" : "their record"}</p>}
          <ol className="svf-progress">{sections.map((section, index) => <li key={section.id} className={section.done ? "is-done" : ""}>
            <button type="button" onClick={() => jumpTo(section.id)}><span>{section.done ? <Check size={12} strokeWidth={3} /> : number(index)}</span>{section.title}</button></li>)}</ol>
          {error && <p className="svf-error" role="alert">{error}</p>}
          <button type="button" className="svf-primary is-block" disabled={busy} onClick={() => void save()}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <Check size={18} />} {visit?.profile_done_at ? "Save changes" : "Save & check in"}</button>
          <p className="svf-rail-foot">Saving checks the client in and assigns the closing manager. Time out is recorded when Reception marks the visit over.</p>
        </div>
      </aside>
    </div>
  </div>;
}
