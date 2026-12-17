import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import type { CrmRole } from "./utils";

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

export const LEAD_SOURCES = ["walk_in", "tele_calling", "channel_partner", "digital", "referral", "hoarding", "other"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];
export const SOURCE_LABELS: Record<LeadSource, string> = {
  walk_in: "Walk-in", tele_calling: "Tele-calling", channel_partner: "Channel partner", digital: "Digital / online",
  referral: "Referral", hoarding: "Hoarding / banner", other: "Other",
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
  return phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
}

export function maskPhone(phone: string) {
  return phone.length === 10 ? `${phone.slice(0, 2)}xxxxxx${phone.slice(8)}` : "xxxxxxxxxx";
}

/** Full number only for the lead's own people and managers. */
export function canSeePhone(lead: Pick<Lead, "owner_id" | "closing_manager_id" | "created_by">, userId: string | undefined, role: CrmRole | null) {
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
  return (data ?? []).map(row => ({ id: row.id, username: row.username, role: (row.role as CrmRole | null) ?? null }));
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
