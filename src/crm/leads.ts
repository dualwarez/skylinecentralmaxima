import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { hidesPhones, type CrmRole } from "./utils";

export type Lead = Tables<"crm_leads">;
export type LeadActivity = Tables<"crm_lead_activities">;
export type SiteVisit = Tables<"crm_site_visits">;
export type StaffMember = { id: string; username: string; role: CrmRole | null };
export type PhoneMatch = {
  lead_id: string; name: string; stage: string; source: string; source_detail: string | null;
  owner_name: string | null; closing_manager_name: string | null; created_at: string;
};

export const LEAD_STAGES = ["new", "contacted", "interested", "visit_scheduled", "visited", "negotiation", "blocked", "sold", "lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];
export const STAGE_LABELS: Record<LeadStage, string> = {
  new: "New", contacted: "Contacted", interested: "Interested", visit_scheduled: "Visit scheduled",
  visited: "Visited", negotiation: "Negotiation", blocked: "Blocked", sold: "Sold", lost: "Lost",
};
/** Stages where the client is still being worked. */
export const OPEN_STAGES: LeadStage[] = ["new", "contacted", "interested", "visit_scheduled", "visited", "negotiation", "blocked"];

export const LEAD_SOURCES = ["walk_in", "tele_calling", "channel_partner", "digital", "referral", "hoarding", "sourcing", "closing", "other"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];
export const SOURCE_LABELS: Record<LeadSource, string> = {
  walk_in: "Walk-in", tele_calling: "Tele-calling", channel_partner: "Channel partner", digital: "Digital / online",
  referral: "Referral", hoarding: "Hoarding / banner", sourcing: "Sourcing team", closing: "Closing team", other: "Other",
};

export const TEMPERATURES = ["hot", "warm", "cold"] as const;
export type Temperature = (typeof TEMPERATURES)[number];
export const TEMPERATURE_LABELS: Record<Temperature, string> = { hot: "Hot", warm: "Warm", cold: "Cold" };

export const CALL_OUTCOMES = ["connected", "not_reachable", "busy", "switched_off", "call_back", "wrong_number", "not_interested"] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];
export const OUTCOME_LABELS: Record<CallOutcome, string> = {
  connected: "Connected", not_reachable: "Not reachable", busy: "Busy", switched_off: "Switched off",
  call_back: "Asked to call back", wrong_number: "Wrong number", not_interested: "Not interested",
};
/** Outcomes where the client did not pick up: retry automatically. */
export const NO_ANSWER_OUTCOMES: CallOutcome[] = ["not_reachable", "busy", "switched_off"];

export const LOST_REASONS = ["Budget", "Location", "Bought elsewhere", "Possession timeline", "Not a genuine buyer", "Loan not approved", "Family decision", "Other"];

// Site Visit & Client Profiling Form ------------------------------------------
type Options<T extends string> = { value: T; label: string }[];
export const VISIT_THROUGH: Options<"DR" | "CP" | "CL" | "ST" | "CT"> = [
  { value: "DR", label: "Direct" }, { value: "CP", label: "Channel Partner" }, { value: "CL", label: "Telecaller" },
  { value: "ST", label: "Sourcing Team" }, { value: "CT", label: "Closing Team" },
];
export type VisitThrough = (typeof VISIT_THROUGH)[number]["value"];
/** Lead source that matches how the client came in. */
export const THROUGH_SOURCE: Record<VisitThrough, LeadSource> = { DR: "walk_in", CP: "channel_partner", CL: "tele_calling", ST: "sourcing", CT: "closing" };
export const VISIT_TYPES: Options<"first" | "revisit" | "family" | "booking"> = [
  { value: "first", label: "First visit" }, { value: "revisit", label: "Re-visit" }, { value: "family", label: "Family visit" }, { value: "booking", label: "Booking / token" },
];
export const HEARD_FROM: Options<string> = [
  { value: "hoarding", label: "Hoardings / site branding" }, { value: "digital", label: "Digital (FB / Insta / Google)" },
  { value: "portal", label: "Property portals" }, { value: "newspaper", label: "Newspaper / pamphlet" },
  { value: "reference", label: "Reference" }, { value: "other", label: "Other" },
];
export const SALUTATIONS: Options<"mr" | "ms" | "mrs" | "dr"> = [{ value: "mr", label: "Mr." }, { value: "ms", label: "Ms." }, { value: "mrs", label: "Mrs." }, { value: "dr", label: "Dr." }];
export const OCCUPATIONS: Options<string> = [
  { value: "salaried", label: "Salaried" }, { value: "business", label: "Business owner" }, { value: "professional", label: "Self-employed professional" },
  { value: "nri", label: "NRI" }, { value: "retired", label: "Retired" },
];
export const CONFIGURATIONS = ["1 RK", "1 BHK", "2 BHK", "Jodi 1+1", "Jodi 2+1", "Jodi 2+2", "Ground shop", "Office (1st / 2nd floor)"];
export const PARKING: Options<string> = [{ value: "none", label: "No parking" }, { value: "stack", label: "Stack car parking" }, { value: "podium", label: "Podium car parking" }];
export const PURPOSES: Options<string> = [{ value: "self_use", label: "Self-use" }, { value: "investment", label: "Investment" }, { value: "upgrade", label: "Upgrade" }];
export const FUNDING: Options<string> = [{ value: "home_loan", label: "Home loan" }, { value: "self", label: "Self-funded" }, { value: "both", label: "Both" }];
export const BUDGET_RANGES: Options<string> = [
  { value: "40_50", label: "₹40L – ₹50L" }, { value: "50_65", label: "₹50L – ₹65L" }, { value: "65_75", label: "₹65L – ₹75L" },
  { value: "75_100", label: "₹75L – ₹1 Cr" }, { value: "100_plus", label: "₹1 Cr+ (Jodi / commercial)" },
];
export const TIMELINES: Options<string> = [
  { value: "immediate", label: "Immediate (0–30 days)" }, { value: "1_3", label: "1–3 months" }, { value: "3_6", label: "3–6 months" }, { value: "exploring", label: "Just exploring" },
];
export function optionLabel(options: { value: string; label: string }[], value: string | null | undefined) {
  return options.find(option => option.value === value)?.label ?? null;
}

/** Visit codes look like CP1234: who brought the client, then 4 digits. */
export function normalizeVisitCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
export function isVisitCode(value: string) {
  return /^(CP|CL|CT|ST|DR)[0-9]{4}$/.test(value);
}

export const VISIT_STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled", checked_in: "With client", done: "Done", no_show: "No-show", cancelled: "Cancelled",
};

export const ACTIVITY_LABELS: Record<string, string> = {
  created: "Lead added", call: "Call", note: "Note", visit: "Site visit", stage: "Stage changed", assign: "Assigned",
};

export function label<T extends string>(labels: Record<T, string>, value: string | null | undefined) {
  return value && value in labels ? labels[value as T] : value ?? "—";
}

/** Keeps the last 10 digits, so "+91 98200 12345" and "098200 12345" match. */
export function normalizePhone(value: string) {
  return value.replace(/\D/g, "").slice(-10);
}

export function isValidPhone(value: string) {
  return /^[6-9][0-9]{9}$/.test(normalizePhone(value));
}

export function formatPhone(phone: string) {
  if (phone.includes("*")) return maskPhone(phone);
  return phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
}

/** Covers a number except its last 4 digits. */
export function maskPhone(phone: string) {
  return `•••••• ${phone.replace(/\D/g, "").slice(-4)}`;
}

/** Full number only for the lead's own people and managers. */
export function canSeePhone(lead: Pick<Lead, "owner_id" | "closing_manager_id" | "created_by">, userId: string | undefined, role: CrmRole | null) {
  if (hidesPhones(role)) return false;
  if (role === "admin" || role === "site_head" || role === "manager") return true;
  return !!userId && (lead.owner_id === userId || lead.closing_manager_id === userId || lead.created_by === userId);
}

export function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

export function endOfToday() {
  const date = startOfToday();
  date.setDate(date.getDate() + 1);
  return date;
}

export type FollowUpBucket = "overdue" | "today" | "upcoming" | "none";
export function followUpBucket(lead: Pick<Lead, "next_follow_up_at">): FollowUpBucket {
  if (!lead.next_follow_up_at) return "none";
  const due = new Date(lead.next_follow_up_at);
  if (due < startOfToday()) return "overdue";
  if (due < endOfToday()) return "today";
  return "upcoming";
}

/** Value for <input type="datetime-local"> in local time. */
export function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value: string) {
  return value ? new Date(value).toISOString() : null;
}

// One-at-a-time calling ---------------------------------------------------------
export const CALL_STATUSES = [
  { value: "hot", label: "Hot", hint: "Wants to visit or buy soon" },
  { value: "warm", label: "Warm", hint: "Interested, needs time" },
  { value: "cold", label: "Cold", hint: "Not looking right now" },
  { value: "follow_up", label: "Follow-up", hint: "Asked to call at a set time" },
  { value: "visit", label: "Site visit fixed", hint: "Date and time agreed" },
  { value: "not_answered", label: "Not answered", hint: "Rang, no reply" },
  { value: "busy", label: "Busy", hint: "Line busy or call cut" },
  { value: "switched_off", label: "Switched off", hint: "Or not reachable" },
  { value: "lost", label: "Lost", hint: "Does not want it" },
  { value: "invalid", label: "Invalid number", hint: "Wrong or not in use" },
] as const;
export type CallStatus = (typeof CALL_STATUSES)[number]["value"];
export type ActiveCall = { lead_id: string; started_at: string };

/** Moves a time into calling hours, 10 am to 7 pm. */
export function withinCallingHours(date: Date) {
  const next = new Date(date);
  if (next.getHours() >= 19) { next.setDate(next.getDate() + 1); next.setHours(10, 30, 0, 0); }
  else if (next.getHours() < 10) next.setHours(10, 30, 0, 0);
  return next;
}

/** When to call again. Null where the caller must choose (follow-up) or nothing follows (lost, invalid). */
export function nextCallTime(status: CallStatus, now = new Date()): Date | null {
  const minutes = { busy: 30, not_answered: 120, switched_off: 240 }[status as string];
  if (minutes) return withinCallingHours(new Date(now.getTime() + minutes * 60_000));
  const days = { hot: 1, warm: 3, cold: 15 }[status as string];
  if (!days) return null;
  const next = new Date(now);
  next.setDate(next.getDate() + days);
  next.setHours(11, 0, 0, 0);
  return next;
}

/** Why the feedback cannot be saved yet, or an empty string. */
export function callProblem(values: { status: CallStatus | ""; followUp: string; visitAt: string; reason: string }, now = new Date()) {
  if (!values.status) return "Choose how the call went.";
  if (values.status === "lost") return values.reason ? "" : "Choose why the client was lost.";
  if (values.status === "invalid") return "";
  if (values.status === "visit") return !values.visitAt ? "Choose the visit date and time." : new Date(values.visitAt) <= now ? "The visit time has already passed." : "";
  if (!values.followUp) return "Choose the follow-up date and time.";
  return new Date(values.followUp).getTime() < now.getTime() - 60_000 ? "The follow-up time has already passed." : "";
}

const HEAT: Record<string, number> = { hot: 0, warm: 1, cold: 2 };
/** Call order: promised follow-ups that are due (hot first), then never-called numbers, oldest first. */
export function callQueue(leads: Lead[], now = new Date()) {
  const open = leads.filter(lead => OPEN_STAGES.includes(lead.stage as LeadStage));
  const due = open.filter(lead => lead.last_contacted_at && lead.next_follow_up_at && new Date(lead.next_follow_up_at) <= now)
    .sort((a, b) => (HEAT[a.temperature ?? ""] ?? 3) - (HEAT[b.temperature ?? ""] ?? 3) || a.next_follow_up_at!.localeCompare(b.next_follow_up_at!));
  const fresh = open.filter(lead => !lead.last_contacted_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const later = open.filter(lead => lead.last_contacted_at && lead.next_follow_up_at && new Date(lead.next_follow_up_at) > now)
    .sort((a, b) => a.next_follow_up_at!.localeCompare(b.next_follow_up_at!));
  return { due, fresh, later, next: [...due, ...fresh] };
}

/** Clients this login has to call. Partner clients wait in a shared pool; whoever calls first keeps the follow-ups. */
export function callsOf(leads: Lead[], userId: string | undefined, role: CrmRole | null) {
  if (role === "sourcing_manager") return leads.filter(lead => lead.owner_id === userId || (!lead.owner_id && (lead.created_by === userId || lead.cp_id)));
  return leads.filter(lead => lead.owner_id === userId || (!lead.owner_id && lead.created_by === userId));
}

/** Who called each client, most recent call first, then clients nobody has called yet. */
export function callLog(leads: Lead[], activities: LeadActivity[]) {
  const calls = new Map<string, LeadActivity[]>();
  for (const item of activities) if (item.kind === "call") calls.set(item.lead_id, [...(calls.get(item.lead_id) ?? []), item]);
  return leads.map(lead => {
    const own = (calls.get(lead.id) ?? []).sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { lead, last: own[0] ?? null, count: own.length };
  }).sort((a, b) => (b.last?.created_at ?? b.lead.last_contacted_at ?? "").localeCompare(a.last?.created_at ?? a.lead.last_contacted_at ?? "") || b.lead.created_at.localeCompare(a.lead.created_at));
}

/** One client, with the number covered where this login may not see it. */
export async function loadLead(id: string): Promise<Lead | null> {
  const { data, error } = await supabase.rpc("crm_visible_leads").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Default next follow-up for a call outcome. */
export function suggestedFollowUp(outcome: CallOutcome, now = new Date()) {
  const next = new Date(now);
  if (NO_ANSWER_OUTCOMES.includes(outcome)) next.setHours(next.getHours() + 2);
  else { next.setDate(next.getDate() + 2); next.setHours(11, 0, 0, 0); }
  return next;
}

export function relativeDay(iso: string | null) {
  if (!iso) return "—";
  const date = new Date(iso);
  const days = Math.round((new Date(date).setHours(0, 0, 0, 0) - startOfToday().getTime()) / 86_400_000);
  const time = date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  if (days === -1) return `Yesterday ${time}`;
  return `${date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} ${time}`;
}

export function staffName(staff: StaffMember[], id: string | null | undefined) {
  if (!id) return "—";
  return staff.find(member => member.id === id)?.username ?? "Former staff";
}

export async function loadStaff(): Promise<StaffMember[]> {
  const { data, error } = await supabase.rpc("crm_staff_directory");
  if (error) throw error;
  // Shown by full name everywhere. A switched-off login keeps its name on old
  // records but has no role, so it is not offered for new work.
  return (data ?? []).map(row => ({ id: row.id, username: row.full_name || row.username, role: row.active === false ? null : (row.role as CrmRole | null) ?? null }));
}

export async function lookupPhone(phone: string): Promise<PhoneMatch | null> {
  const { data, error } = await supabase.rpc("crm_lookup_phone", { _phone: normalizePhone(phone) });
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function addActivity(activity: { lead_id: string; kind: string; outcome?: string | null; temperature?: string | null; notes?: string | null; stage_to?: string | null; next_follow_up_at?: string | null }, userId: string) {
  const { error } = await supabase.from("crm_lead_activities").insert({ ...activity, created_by: userId });
  if (error) throw error;
}

/** Moves a lead to a stage and records it in its history. */
export async function setLeadStage(lead: Lead, stage: LeadStage, userId: string, extra: Partial<Lead> = {}) {
  const { error } = await supabase.from("crm_leads").update({ ...extra, stage }).eq("id", lead.id);
  if (error) throw error;
  if (lead.stage !== stage) await addActivity({ lead_id: lead.id, kind: "stage", stage_to: stage }, userId);
}
